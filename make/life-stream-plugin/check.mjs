#!/usr/bin/env node
// Checks a plug-in for Life Stream, with the same rules and the same codes as the app itself. Needs Node 18, and nothing else.
//
//   node check.mjs plugin.json           what's wrong with it, and what it asks for
//   node check.mjs plugin.json --json    the same as JSON
//   node check.mjs plugin.json --link    a link that holds the whole plug-in, for a message or a QR code
import { readFileSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'
import { pathToFileURL } from 'node:url'

const Limit = { bytes: 262144, hosts: 5, sources: 10, values: 80, tiles: 8, pages: 8, blocks: 30, settings: 12, alerts: 5, lines: 3, rows: 50, tileRows: 5, boxes: 366, days: 400, datedDays: 3660, images: 10, addresses: 5, imageBytes: 65536, imageSide: 1024 }
const colors = ['teal', 'blue', 'indigo', 'purple', 'pink', 'red', 'orange', 'yellow', 'green', 'brown', 'gray']
const sizes = ['half', 'strip', 'square', 'tall', 'wide', 'large']
const forms = ['whole', 'percent', 'day', 'date', 'weekday', 'month', 'time', 'distance', 'temperature', 'duration', 'speed', 'energy', 'days']
const steps = ['count', 'sum', 'average', 'median', 'min', 'max', 'first', 'last', 'add', 'subtract', 'multiply', 'divide', 'round', 'change', 'usual', 'group', 'filter', 'sort', 'band', 'join', 'series', 'together', 'visited', 'within', 'ahead', 'same', 'checked']
const matching = ['visits', 'countries']
const daily = ['distance', 'active', 'places', 'temperature', 'steps', 'sleep', 'workouts', 'daylight', 'hrv', 'restingHeart', 'water', 'mindfulness', 'readiness', 'sleepScore', 'stress', 'energy', 'restored', 'warmth', 'feeling']
const dated = ['workoutDetails', 'nights', 'stepsByHour', 'scoreParts', 'tags', 'journeys', 'exactVisits', 'trips', 'weather', 'logs', 'measures', 'titles', 'journal', 'meetings', 'meetingPeople', 'stressTimes']
const records = ['medications', 'conditions', 'labs', 'allergies', 'immunizations', 'procedures', 'vitals', 'clinicalNotes', 'coverage']
const listed = ['media', 'calendar', 'notes', 'agenda', 'forecast', ...records]
const fields = [...matching, ...daily, ...dated, ...listed]

const isText = x => typeof x === 'string', isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x), isWhole = x => Number.isInteger(x)
const object = x => isObject(x) ? x : {}
/** Services often write numbers as text, so that counts too. */
const number = x => typeof x === 'number' ? x : typeof x === 'boolean' ? +x : isText(x) && x.trim() !== '' && Number.isFinite(+x) ? +x : undefined
const and = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1)
const byName = o => Object.entries(o).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)

const isID = s => s.length <= 100 && /^[a-z0-9]+(?:[.\-][a-z0-9]+)+$/.test(s)
const isName = s => /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(s)
/** A name on the internet: no number, nothing at home, and nothing that only one device knows. */
function isServer(s) {
  if (s.length > 253 || !/^[a-z0-9](?:[a-z0-9\-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9\-]*[a-z0-9])?)+$/.test(s)) return false
  const last = s.split('.').at(-1)
  return /[a-z]/.test(last) && !['local', 'localhost', 'internal', 'home', 'lan', 'test', 'invalid', 'onion'].includes(last) && !s.endsWith('.home.arpa')
}
function duration(s) {
  const m = /^(.+)([mhd])$/.exec(s ?? ''), n = m && +m[1]
  return n > 0 ? n * { m: 60, h: 3600, d: 86400 }[m[2]] : undefined
}
function looksSecret(s, name) {
  if (['key', 'apikey', 'api_key', 'api-key', 'token', 'access_token', 'secret', 'client_secret', 'password', 'appid', 'app_id'].includes(name.toLowerCase()) && s && !s.includes('{')) return true
  if (s.toLowerCase().startsWith('bearer ') || s.includes('BEGIN PRIVATE KEY')) return true
  return s.split(/[^\p{L}\p{N}_-]+/u).some(w => { const digits = (w.match(/\p{N}/gu) ?? []).length; return w.length >= 24 && digits > 0 && /\p{L}/u.test(w) && digits / w.length > 0.12 && new Set(w).size >= 10 })
}

/** Names, [2] and [*]. Nothing when it can't be read. */
function path(text) {
  if (!isText(text)) return
  let rest = text; const r = []
  if (rest[0] === '$') { rest = rest.slice(1); if (rest[0] === '.') rest = rest.slice(1) }
  const dot = () => { if (rest[0] !== '.') return true; rest = rest.slice(1); return rest !== '' && rest[0] !== '[' }
  while (rest) {
    if (rest[0] === '[') {
      const end = rest.indexOf(']'); if (end < 0) return
      const inner = rest.slice(1, end)
      if (inner === '*') r.push('*'); else if (/^\+?\d+$/.test(inner)) r.push(+inner); else return
      rest = rest.slice(end + 1); if (!dot()) return
    } else {
      const name = /^[^.[]*/.exec(rest)[0]
      if (!name || !/^[\p{L}\p{N}_\-:@ ]+$/u.test(name)) return
      r.push({ name }); rest = rest.slice(name.length); if (!dot()) return
    }
  }
  return r.length <= 20 ? r : undefined
}
const head = p => p?.[0]?.name
/** What's at a path in something. With [*] it's always a list. */
const pick = (x, p) => p.includes('*') ? [] : p.reduce((v, s) => (typeof s === 'number' ? Array.isArray(v) ? v[s] : undefined : isObject(v) && Object.hasOwn(v, s.name) ? v[s.name] : undefined) ?? undefined, x)
/** What a check is kept under. Nothing when there's nothing that could tell this thing from others. */
function key(x, by) {
  if (!isObject(x)) return
  const v = pick(x, by)
  return isText(v) ? v && v.length <= 200 ? v : undefined : typeof v === 'number' ? String(v) : undefined
}
/** The parts in braces of a text. Nothing when a brace isn't closed or can't be read. */
function text(s) {
  if (!isText(s)) return
  const parts = []; let rest = s, open
  while ((open = rest.indexOf('{')) >= 0) {
    const close = rest.indexOf('}', open); if (close < 0) return
    const inner = rest.slice(open + 1, close), bar = inner.indexOf('|'), written = bar < 0 ? inner : inner.slice(0, bar), form = bar < 0 ? undefined : inner.slice(bar + 1), p = path(written)
    if (!p?.length || (form !== undefined && !forms.includes(form))) return
    parts.push({ path: p, form, written }); rest = rest.slice(close + 1)
  }
  return parts
}
/** What a part of a request sends: “date”, “area” or “settings.…”. */
function sent(p, span) {
  if (p.form !== undefined || p.path.some(s => !s.name)) return
  const n = p.path.map(s => s.name)
  if (n[0] === 'area') return n.length === 2 && ['latitude', 'longitude'].includes(n[1]) ? 'area' : undefined
  if (n[0] === 'settings') return n.length === 2 ? `settings.${n[1]}` : undefined
  if (['slashes', 'compact'].includes(n.at(-1)) && n.length > 1) n.pop()
  const w = n.join('.')
  return (span === 'month' ? ['month', 'month.first', 'month.last'] : ['day', 'day.next', 'day.before', 'day.weekAgo', 'day.monthAgo', 'day.quarterAgo', 'day.yearAgo']).includes(w) ? 'date' : undefined
}
/** The width and height of a PNG or JPEG. Nothing when the file isn't whole. */
function imageSize(b, kind) {
  if (kind === 'png') {
    if (b.toString('latin1', 0, 8) !== '\x89PNG\r\n\x1a\n') return
    for (let i = 8, size, hasPixels; i + 12 <= b.length;) {
      const end = i + 8 + b.readUInt32BE(i), name = b.toString('latin1', i + 4, i + 8)
      if (end + 4 > b.length || b.readUInt32BE(end) !== sumOf(b.subarray(i + 4, end))) return
      if (!size) { if (name !== 'IHDR' || end !== i + 21 || !b.readUInt32BE(i + 8) || !b.readUInt32BE(i + 12)) return; size = [b.readUInt32BE(i + 8), b.readUInt32BE(i + 12)] }
      if (name === 'IDAT') hasPixels = true
      if (name === 'IEND') return hasPixels ? size : undefined
      i = end + 4
    }
    return
  }
  if (b[0] !== 0xff || b[1] !== 0xd8) return
  for (let i = 2, size; i + 4 <= b.length && b[i] === 0xff;) {
    const mark = b[i + 1]
    if (mark === 0xff) { i++; continue }
    if (mark === 0xda) return b.indexOf('ffd9', i, 'hex') >= 0 ? size : undefined
    const n = b.readUInt16BE(i + 2)
    if (n < 2 || i + 2 + n > b.length) return
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) {
      if (n < 7 || !b.readUInt16BE(i + 7) || !b.readUInt16BE(i + 5)) return
      size = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]
    }
    i += 2 + n
  }
}
const sums = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0 })
const sumOf = b => { let c = 0xffffffff; for (const x of b) c = sums[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0 }

const allTexts = x => isText(x) ? [x] : Array.isArray(x) ? x.flatMap(allTexts) : isObject(x) ? Object.values(x).flatMap(allTexts) : []
const isDay = s => { if (!isText(s) || !/^\d{4}-\d\d-\d\d$/.test(s)) return false; const d = new Date(s + 'T00:00Z'); return !isNaN(d) && d.toISOString().startsWith(s) }

/** @returns {{ problems: { code: string, at: string, text: string, isWarning?: true }[], plugin?: object }} */
export function check(file) {
  const problems = [], bad = (code, at, text) => { problems.push({ code, at, text }) }, note = (code, at, text) => { problems.push({ code, at, text, isWarning: true }) }
  const isFine = () => !problems.some(p => !p.isWarning), done = plugin => ({ problems, plugin: isFine() ? plugin : undefined })
  if (Buffer.byteLength(file) > Limit.bytes) { bad('too-big', '', 'The file is larger than 256 KB.'); return done() }
  let o
  try { o = JSON.parse(file) } catch { /* told below */ }
  if (!isObject(o)) { bad('not-json', '', 'This isn’t a JSON object.'); return done() }
  if (!isWhole(o.format) || o.format < 1) { bad('format', 'format', 'Say which format this is: "format": 1.'); return done() }
  if (o.format > 1) { bad('format-newer', 'format', 'This plug-in needs a newer version of Life Stream.'); return done() }

  const known = (o, at, names) => { for (const k of Object.keys(o).sort()) if (!names.includes(k)) note('unknown', at ? `${at}.${k}` : k, 'The app doesn’t know this, and ignores it.') }
  const words = (o, k, at, most) => {
    at = at ? `${at}.${k}` : k; const t = isText(o[k]) ? o[k].trim() : ''
    if (!t) bad('words', at, 'This is missing.'); else if ([...t].length > most) bad('words', at, `Use ${most} characters at most.`)
    return t
  }
  const address = (s, at) => {
    if (s === undefined) return
    let u; try { u = new URL(s) } catch { /* told below */ }
    if (!isText(s) || u?.protocol !== 'https:' || !isServer(u.hostname) || u.username) { bad('address', at, 'Use a whole address that starts with https://.'); return }
    return u
  }
  const servers = (l, at) => {
    if (l === undefined) return []
    const all = Array.isArray(l) ? l.filter(isText) : []
    if (!Array.isArray(l) || all.length !== l.length) bad('host', at, 'This has to be a list of names, such as api.example.com.')
    if (all.length > Limit.hosts) bad('too-many', at, `There can be ${Limit.hosts} servers at most.`)
    for (const h of all) if (!isServer(h)) bad('host', at, `${h} isn’t the full name of a server on the internet, such as api.example.com.`)
    return all
  }
  const asks = (l, at, what, isOne) => {
    const r = []
    ;(Array.isArray(l) ? l : []).forEach((x, i) => {
      if (!isText(x?.field) || !isOne(x.field)) return bad('ask-field', `${at}[${i}].field`, what)
      if (r.includes(x.field)) bad('twice', `${at}[${i}]`, 'This is here twice.')
      words(x, 'why', `${at}[${i}]`, 140); r.push(x.field)
    })
    return r
  }
  const filled = (s, at) => { if (s === undefined) return; const t = text(s); if (!t) bad('text', at, `A brace isn’t closed, or what’s in it can’t be read. Ways to write a value are ${and(forms)}.`); return t }
  const pathAt = (s, at) => { const p = path(s); if (!p) bad('path', at, 'Use a path such as $.results[*].name.'); return p }
  const names = 'Use letters, digits and _, starting with a letter.'

  known(o, '', ['format', 'id', 'version', 'name', 'summary', 'symbol', 'icon', 'images', 'color', 'author', 'credit', 'age', 'needs', 'settings', 'signIn', 'sources', 'values', 'lists', 'tiles', 'pages', 'alerts', 'adds', 'sample', '$schema'])
  if (!isText(o.id) || !isID(o.id)) bad('id', 'id', 'Use small letters, digits, dots and dashes, such as com.example.tides.')
  if (!isWhole(o.version) || o.version < 1) bad('version', 'version', 'Use a whole number from 1. Each new version needs a higher one.')
  words(o, 'name', '', 30); words(o, 'summary', '', 160)
  if (!isText(o.symbol) || !/^[\p{L}\p{N}.]+$/u.test(o.symbol)) bad('symbol', 'symbol', 'Use the name of an SF Symbol, such as “leaf”.')
  if (o.icon !== undefined && !(isText(o.icon) && isName(o.icon))) bad('name', 'icon', 'Name one of your images.')
  if (!colors.includes(o.color)) bad('color', 'color', `Use one of ${and(colors)}.`)
  if (isObject(o.author)) { known(o.author, 'author', ['name', 'site', 'privacy']); words(o.author, 'name', 'author', 40); address(o.author.site, 'author.site'); address(o.author.privacy, 'author.privacy') } else bad('author', 'author', 'Say who made it: "author": { "name": … }.')
  if (isObject(o.credit)) { known(o.credit, 'credit', ['text', 'link']); words(o.credit, 'text', 'credit', 80); address(o.credit.link, 'credit.link') }
  if (o.age !== undefined && ![4, 9, 13, 16, 18].includes(o.age)) bad('age', 'age', 'Use 4, 9, 13, 16 or 18.')

  const needs = object(o.needs)
  known(needs, 'needs', ['internet', 'opens', 'sends', 'shows'])
  const hosts = servers(needs.internet, 'needs.internet'), opens = servers(needs.opens, 'needs.opens')
  const sends = asks(needs.sends, 'needs.sends', 'Only the date, a rough area and the plug-in’s own settings can be sent: "date", "area" or "settings.…".', f => f === 'date' || f === 'area' || (f.startsWith('settings.') && isName(f.slice(9))))
  const shows = asks(needs.shows, 'needs.shows', `This isn’t something a plug-in can see. There’s ${and(fields)}.`, f => fields.includes(f))

  // Images inside the file.
  const images = {}
  if (o.images !== undefined && !isObject(o.images)) bad('images', 'images', 'This has to be an object with a name for each image.')
  if (Object.keys(object(o.images)).length > Limit.images) bad('too-many', 'images', `There can be ${Limit.images} images at most.`)
  for (const [k, j] of byName(object(o.images))) {
    const at = `images.${k}`, m = object(j), kinds = ['png', 'jpeg'].filter(t => m[t] !== undefined), kind = kinds[0]
    if (!isName(k)) bad('name', at, names)
    known(m, at, ['png', 'jpeg', 'about'])
    if (kinds.length !== 1 || !isText(m[kind])) { bad('image-data', at, 'Give it either "png" or "jpeg", with the file in base64.'); continue }
    if (m.about === undefined) note('image-about', at, 'Say in "about" what the image shows, for people who can’t see it.'); else words(m, 'about', at, 160)
    const data = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(m[kind]) ? Buffer.from(m[kind], 'base64') : Buffer.alloc(0), size = imageSize(data, kind)
    if (!size) bad('image-data', `${at}.${kind}`, `This isn’t a whole ${kind.toUpperCase()} in base64. Let a program put the file in, and leave out anything in front of it, such as data:.`)
    else if (data.length > Limit.imageBytes || Math.max(...size) > Limit.imageSide) bad('image-size', `${at}.${kind}`, `An image can have 64 KB and ${Limit.imageSide} pixels on each side at most.`)
    else images[k] = size
  }
  const isImage = n => Object.hasOwn(images, n)

  // Settings.
  const settings = []
  if (o.settings !== undefined && !Array.isArray(o.settings)) bad('settings', 'settings', 'This has to be a list.')
  ;(Array.isArray(o.settings) ? o.settings : []).forEach((s, i, all) => {
    const at = `settings[${i}]`; s = object(s)
    if (i === 0 && all.length > Limit.settings) bad('too-many', 'settings', `There can be ${Limit.settings} settings at most.`)
    known(s, at, ['id', 'type', 'label', 'note', 'options', 'start'])
    if (!isText(s.id) || !isName(s.id)) bad('name', `${at}.id`, names)
    if (settings.includes(s.id)) bad('twice', `${at}.id`, 'Two settings have the same id.')
    settings.push(s.id); words(s, 'label', at, 60)
    const start = (isRight, what) => { if (s.start !== undefined && !isRight) bad('setting-start', `${at}.start`, `This has to be ${what}.`) }
    if (s.type === 'text') start(isText(s.start), 'text')
    else if (s.type === 'number') start(number(s.start) !== undefined, 'a number')
    else if (s.type === 'flag') start(typeof s.start === 'boolean', 'true or false')
    else if (s.type === 'choice') {
      const options = Array.isArray(s.options) ? s.options.filter(isText) : []
      if (options.length < 2 || options.length > 250) bad('setting-options', `${at}.options`, 'Give at least two choices, as text.')
      start(options.includes(s.start), 'one of the options')
    } else bad('setting-type', `${at}.type`, 'Use text, number, flag or choice.')
  })

  // The sign-in.
  if (o.signIn !== undefined) {
    const s = object(o.signIn)
    for (const k of ['secret', 'clientSecret', 'client_secret', 'password']) if (s[k] !== undefined) bad('key-inside', `signIn.${k}`, 'Everyone could read this here. Use "ownClient" or "type": "password", so that people enter their own.')
    const own = { key: ['label', 'header', 'query', 'prefix', 'page'], password: ['user', 'label', 'page'], oauth: ['authorize', 'token', 'client', 'ownClient', 'secretIn', 'scopes', 'page'] }
    if (isText(s.type) && Object.hasOwn(own, s.type)) known(s, 'signIn', ['type', 'to', ...own[s.type]])
    if (!hosts.includes(s.to)) bad('sign-in-host', 'signIn.to', 'This has to be one of the servers in needs.internet. No other gets the sign-in.')
    if (s.type === 'key') {
      if (isText(s.header) === isText(s.query)) bad('sign-in', 'signIn', 'Say where the key goes: either in a "header" or in the "query".')
      if (isText(s.header) && (!/^[\p{L}\p{N}-]*$/u.test(s.header) || ['cookie', 'host', 'content-length'].includes(s.header.toLowerCase()))) bad('sign-in', 'signIn.header', 'This can’t be used as a header.')
      address(s.page, 'signIn.page')
    } else if (s.type === 'oauth') {
      const a = address(s.authorize, 'signIn.authorize'), t = address(s.token, 'signIn.token'), isOwn = s.ownClient === true
      address(s.page, 'signIn.page')
      if (!a || !t || !(isOwn || isText(s.client) && s.client)) bad('sign-in', 'signIn', 'OAuth needs "authorize", "token", and either "client" or "ownClient": true.')
      else {
        if (isOwn && s.client !== undefined) bad('sign-in', 'signIn.client', 'With "ownClient", people enter their own. Leave this out.')
        if (s.secretIn !== undefined && !(isOwn && ['body', 'header'].includes(s.secretIn))) bad('sign-in', 'signIn.secretIn', 'Use body or header, and only with "ownClient".')
        if (t.hostname !== s.to && !hosts.includes(t.hostname)) bad('sign-in-host', 'signIn.token', 'This server has to be in needs.internet, too.')
      }
    } else if (s.type === 'password') {
      for (const k of ['user', 'label']) if (s[k] !== undefined) words(s, k, 'signIn', 40)
      address(s.page, 'signIn.page')
    } else bad('sign-in', 'signIn.type', 'Use key, password or oauth.')
  }

  // Sources.
  const sources = {}
  if (o.sources !== undefined && !isObject(o.sources)) bad('sources', 'sources', 'This has to be an object with a name for each source.')
  if (Object.keys(object(o.sources)).length > Limit.sources) bad('too-many', 'sources', `There can be ${Limit.sources} sources at most.`)
  for (const [name, j] of byName(object(o.sources))) {
    const at = `sources.${name}`, s = object(j)
    known(s, at, ['for', 'back', 'url', 'query', 'body', 'method', 'every'])
    if (!isName(name) || name === 'diary') bad('name', at, names)
    const isSpan = ['now', 'day', 'month'].includes(s.for), span = isSpan ? s.for : 'now', most = { now: 0, day: 90, month: 24 }[span]
    if (!isSpan) bad('source-for', `${at}.for`, 'Use now, day or month.')
    if (s.back !== undefined && !(isWhole(s.back) && s.back >= 0 && s.back <= most)) bad('source-back', `${at}.back`, span === 'now' ? 'A source for now can’t go back.' : `Use a whole number up to ${most}.`)
    // The server has to be there word for word, so nothing filled in can change it.
    const written = isText(s.url) ? s.url : '', server = /^https:\/\/([^/?]*)/.exec(written)?.[1]
    let u; try { u = new URL(written.replace(/\{[^}]*\}/g, 'x')) } catch { /* told below */ }
    let parts = text(written) ?? []
    if (u && server && u.hostname === server) {
      if (!hosts.includes(server)) bad('host-missing', `${at}.url`, `${server} isn’t in needs.internet.`)
      if (written.includes('?') || written.includes('#')) bad('source-url', `${at}.url`, 'Put what comes after the ? in "query".')
    } else bad('source-url', `${at}.url`, 'Use a whole address that starts with https:// and the name of a server.')
    for (const [k, v] of byName(object(s.query))) {
      const w = isText(v) ? v : number(v) === undefined ? undefined : String(number(v)), t = text(w)
      if (!t) { bad('source-query', `${at}.query.${k}`, 'This has to be text.'); continue }
      if (looksSecret(w, k)) bad('key-inside', `${at}.query.${k}`, 'This looks like a key. Everyone could read it here. Use "signIn", so that people use their own.')
      parts = parts.concat(t)
    }
    const method = isText(s.method) ? s.method : s.body === undefined ? 'GET' : 'POST'
    if (!['GET', 'POST'].includes(method) || (method === 'GET') !== (s.body === undefined)) bad('source-method', `${at}.method`, 'Use GET, or POST with a "body".')
    for (const b of allTexts(s.body)) {
      if (looksSecret(b, '')) bad('key-inside', `${at}.body`, 'This looks like a key. Everyone could read it here. Use "signIn", so that people use their own.')
      const t = text(b); if (t) parts = parts.concat(t); else bad('text', `${at}.body`, 'A brace isn’t closed, or what’s in it can’t be read.')
    }
    const every = s.every === undefined ? 86400 : duration(isText(s.every) ? s.every : '')
    if (!(every >= 900 && every <= 604800)) bad('source-every', `${at}.every`, 'Use a time from 15m to 7d, such as 1h.')
    sources[name] = { span, server, parts }
  }

  // Values. Each remembers which others it's made from, and what in the diary.
  const lists = object(o.lists), values = {}
  const operand = (x, at, v) => {
    if (x === undefined) return bad('step-field', at, 'This is missing.')
    if (!isText(x)) { if (number(x) === undefined) bad('step-field', at, 'Use the name of a value, or a number.'); return }
    const p = path(x)
    if (!p || !head(p)) return bad('step-field', at, 'Use the name of a value, or a number.')
    if (head(p) === 'settings') v.settings.push(p[1]?.name ?? ''); else if (head(p) !== 'day') v.needs.push(head(p))
  }
  /** What's in the words of a condition decides what's left just as much as a number does. */
  const inWords = (x, v) => { for (const t of (Array.isArray(x) ? x : [x]).filter(isText)) for (const p of text(t)) if (head(p.path) === 'settings') v.settings.push(p.path[1]?.name ?? ''); else if (head(p.path) !== 'day') v.needs.push(head(p.path)) }
  const isFill = x => isText(x) ? text(x) !== undefined : x === null || typeof x !== 'object'
  const step = (s, at, v) => {
    if (!steps.includes(s.do)) return bad('step', `${at}.do`, `There’s ${and(steps)}.`)
    const whole = (k, a, b) => { if (!(isWhole(s[k]) && s[k] >= a && s[k] <= b)) bad('step-field', `${at}.${k}`, `Use a whole number from ${a} to ${b}.`) }
    const amount = (k, a, b) => { const n = number(s[k]); if (!(n >= a && n <= b)) bad('step-field', `${at}.${k}`, `Use a number from ${a} to ${b}.`) }
    const list = (k, code, isRight, what) => { const l = isText(s[k]) ? lists[s[k]] : undefined; if (!Array.isArray(l)) bad('list-missing', `${at}.${k}`, 'There’s no list with this name.'); else if (!l.length || !l.every(isRight)) bad(code, `lists.${s[k]}`, what) }
    let own = ['do', 'of']
    if (!['visited', 'within'].includes(s.do)) operand(s.of, `${at}.of`, v)
    switch (s.do) {
      case 'add': case 'subtract': case 'multiply': case 'divide': own.push('with'); operand(s.with, `${at}.with`, v); break
      case 'round': own.push('digits'); if (s.digits !== undefined) whole('digits', 0, 6); break
      case 'sum': case 'average': case 'median': case 'min': case 'max': case 'change': case 'usual': own.push('by'); if (s.by !== undefined) pathAt(s.by, `${at}.by`); break
      case 'series': own.push('by', 'time'); pathAt(s.by, `${at}.by`); if (s.time !== undefined) pathAt(s.time, `${at}.time`); break
      case 'group': own.push('by', 'part', 'down', 'each'); pathAt(s.by, `${at}.by`); if (s.each !== undefined) pathAt(s.each, `${at}.each`); if (s.part !== undefined && !['day', 'month', 'year'].includes(s.part)) bad('step-field', `${at}.part`, 'Use day, month or year.'); break
      case 'sort': own.push('by', 'down'); pathAt(s.by, `${at}.by`); break
      case 'join': own.push('by', 'with'); if (s.by !== undefined) pathAt(s.by, `${at}.by`); break
      case 'band':
        own.push('bands')
        if (!Array.isArray(s.bands) || !s.bands.length || !s.bands.every(b => Array.isArray(b) && b.length === 2 && isText(b[1]) && (b[0] === null || number(b[0]) !== undefined))) bad('step-field', `${at}.bands`, 'Each is a pair: the highest number it has, and a word. The last can have null.')
        break
      case 'filter':
        own.push('where')
        if (!isObject(s.where) || !Object.keys(s.where).length) { bad('step-field', `${at}.where`, 'Say what to keep, such as { "score": { "over": 5 } }.'); break }
        for (const [k, w] of byName(s.where)) {
          if (!path(k)) { bad('path', `${at}.where.${k}`, 'This path can’t be read.'); continue }
          const one = isObject(w) && Object.keys(w).length === 1 ? Object.entries(w)[0] : undefined, all = x => Array.isArray(x) ? x : [x]
          if (one && ['over', 'under'].includes(one[0])) operand(one[1], `${at}.where.${k}`, v)
          else if (one?.[0] === 'not' && all(one[1]).every(isFill) || one?.[0] === 'has' && isText(one[1]) && isFill(one[1])) inWords(one[1], v)
          else if (!isObject(w) && all(w).every(isFill)) inWords(w, v)
          else bad('step-field', `${at}.where.${k}`, 'Use something to compare with, a list of such things, or { "not": … }, { "over": … }, { "under": … } or { "has": … }.')
        }
        break
      case 'together':
        own.push('with', 'place', 'within', 'time', 'lasts', 'least', 'ask'); v.diary.push('visits')
        if (s.with !== 'visits') bad('step-field', `${at}.with`, 'This can only be "visits".')
        if (!Array.isArray(s.place) || s.place.filter(path).length !== 2) bad('step-field', `${at}.place`, 'Give two paths: to the latitude and to the longitude.')
        amount('within', 25, 50000); pathAt(s.time, `${at}.time`); amount('lasts', 1, 1440); amount('least', 0, 1440)
        if (s.ask !== undefined && s.ask !== 'photos') bad('step-field', `${at}.ask`, 'This can only be "photos".')
        break
      case 'visited':
        v.diary.push('visits')
        list('of', 'list-borders', e => isText(e?.name) && Array.isArray(e.borders) && e.borders.some(b => Array.isArray(b) && b.length >= 3 && b.every(c => Array.isArray(c) && c.length === 2 && Math.abs(number(c[0])) <= 90 && Math.abs(number(c[1])) <= 180)), 'Each needs a "name" and "borders": a list of shapes, each a list of [latitude, longitude].')
        break
      case 'within': own = ['do', 'in', 'last']; v.diary.push('countries'); whole('last', 1, 800); list('in', 'list-countries', c => isText(c) && c.length === 2, 'Use the two letters of each country, such as FR.'); break
      case 'ahead': own.push('window', 'limit'); whole('window', 1, 400); amount('limit', 1, 400); break
      case 'same':
        own.push('with', 'by', 'and')
        if (listed.includes(s.with)) v.diary.push(s.with); else bad('diary-field', `${at}.with`, 'Use a list from the diary, such as medications.')
        pathAt(s.by, `${at}.by`); if (s.and !== undefined) pathAt(s.and, `${at}.and`)
        break
      case 'checked': own.push('by'); v.by = pathAt(s.by, `${at}.by`)
    }
    known(s, at, own)
  }
  if (!Object.keys(object(o.values)).length) bad('values', 'values', 'A plug-in needs at least one value to show.')
  if (Object.keys(object(o.values)).length > Limit.values) bad('too-many', 'values', `There can be ${Limit.values} values at most.`)
  for (const [name, j] of byName(object(o.values))) {
    const at = `values.${name}`, s = object(j), v = { needs: [], diary: [], settings: [], do: s.do, of: path(s.of), hasSetting: [s.of, s.with].some(x => head(path(x)) === 'settings') }
    if (!isName(name) || ['settings', 'day', 'item', 'diary'].includes(name)) bad('name', at, `${names} The names settings, day, item and diary are taken.`)
    if (isText(s.from)) {
      known(s, at, ['from', 'at', 'times', 'days', 'all', 'each'])
      const from = sources[s.from]
      if (!from) { bad('source-missing', `${at}.from`, `There’s no source called ${s.from}.`); continue }
      if (!pathAt(s.at, `${at}.at`)) continue
      if (s.times !== undefined) pathAt(s.times, `${at}.times`)
      const hasDays = isWhole(s.days) && s.days >= 1 && s.days <= 91 && from.span === 'day'
      if (s.days !== undefined && !hasDays) bad('value-days', `${at}.days`, 'Use up to 91, with a source that’s for each day.')
      if (s.each !== undefined && (!['average', 'max', 'min', 'sum', 'count'].includes(s.each) || !hasDays)) bad('value-each', `${at}.each`, 'Use average, max, min, sum or count, along with "days".')
    } else if (isText(s.diary)) {
      known(s, at, ['diary', 'days'])
      if (!fields.includes(s.diary)) { bad('diary-field', `${at}.diary`, `This isn’t something a plug-in can see. There’s ${and(fields)}.`); continue }
      const most = dated.includes(s.diary) ? Limit.datedDays : Limit.days
      if (s.days !== undefined && !(isWhole(s.days) && s.days >= 1 && s.days <= most)) bad('value-days', `${at}.days`, `Use a whole number up to ${most}.`)
      v.diary.push(s.diary)
    } else if (s.do !== undefined) step(s, at, v)
    else bad('value', at, 'Say where it comes from: "from", "diary" or "do".')
    values[name] = v
  }

  /** The address of a link with values in it. The server has to be there word for word, as in a request. */
  const linkTo = (s, at) => {
    const t = filled(s, at); if (!t) return
    const h = s.startsWith('https://') ? /^[^/?#]*/.exec(s.slice(8))[0] : ''
    let u; try { u = new URL(s.replace(/\{[^}]*\}/g, 'x')) } catch { /* told below */ }
    if (!isServer(h) || u?.hostname !== h) return bad('address', at, 'Use a whole address that starts with https:// and the name of a server. Only what comes after that can have parts in braces.')
    if (![...hosts, ...opens].includes(h)) bad('link-host', at, `${h} has to be in needs.opens.`)
    for (const p of t) {
      if (p.form !== undefined) bad('link-part', at, `{${p.written}} can only be in an address as it is, without a way to write it.`)
      if (head(p.path) === 'settings') bad('link-part', at, `{${p.written}} can’t be in an address, because someone filled it in.`)
    }
    return t
  }

  /** Where a link goes: an address as it is, or one with values in it. Gives its parts. */
  const goal = (s, at) => {
    if (isText(s) && s.includes('{')) return linkTo(s, at)
    const u = address(s, at); if (!u) return
    if (![...hosts, ...opens].includes(u.hostname)) bad('link-host', at, `${u.hostname} has to be in needs.opens.`)
    return []
  }
  /** In something from "checked": whether it's checked off, and since when. */
  const isCheck = p => ['checked', 'checkedOn'].includes(head(p))

  // What's shown. Whether the values are there is told at the end, once everything was read.
  const later = []
  const blocks = (l, at, size, when) => {
    if (!Array.isArray(l) || !l.length) return bad('blocks', at, 'This has to be a list with at least one block.')
    if (l.length > Limit.blocks) bad('too-many', at, `There can be ${Limit.blocks} blocks at most.`)
    l.forEach((b, i) => block(object(b), `${at}[${i}]`, size, when, at))
  }
  const block = (b, at, size, when, place) => {
    let own = ['title', 'color', 'if', 'unless']
    const isSmall = size === 'half' || size === 'strip', room = what => bad('block-size', at, `${what} doesn’t fit in this size.`), use = { names: [], texts: [], picture: undefined, link: undefined }
    const said = (k, at2) => { const t = filled(b[k], at2 ?? `${at}.${k}`); if (t) use.texts.push(t) }
    const form = () => { if (b.as !== undefined && !forms.includes(b.as)) bad('form', `${at}.as`, `Use ${and(forms)}.`) }
    const shown = (x, at2) => {
      if (!isText(x)) { if (number(x) === undefined) bad('text', at2, 'This has to be the name of a value, a number or text.'); return }
      const p = !x.includes('{') && !x.includes(' ') ? path(x) : undefined
      if (p?.length) use.names.push(head(p)); else { const t = filled(x, at2); if (t) use.texts.push(t) }
    }
    const named = (k, what) => { const h = isText(b[k]) && head(path(b[k])); if (h && isName(h)) { use.names.push(h); return true } bad('block-of', `${at}.${k}`, what); return false }
    if (b.figure !== undefined) { own.push('figure', 'as', 'unit', 'label'); form(); shown(b.figure, at); said('unit'); said('label') }
    else if (b.progress !== undefined) { own.push('progress', 'of'); shown(b.progress, at); shown(b.of ?? 1, `${at}.of`) }
    else if (b.ring !== undefined) { own.push('ring', 'of', 'label'); if (isSmall) room('A ring'); shown(b.ring, at); shown(b.of ?? 1, `${at}.of`); said('label') }
    else if (b.chart !== undefined) {
      own.push('chart', 'of', 'as')
      if (!['line', 'bars', 'range', 'strip'].includes(b.chart)) return bad('block-chart', `${at}.chart`, 'Use line, bars, range and strip.')
      if (size === 'half') room('A chart')
      if (!named('of', 'Name the value it shows.')) return
      form()
    } else if (b.each !== undefined) {
      own.push('each', 'newest', 'limit', 'left', 'right', 'under'); if (isSmall) room('A list')
      if (!named('each', 'Name the list it shows.')) return
      const most = size ? Limit.tileRows : Limit.rows
      if (b.limit !== undefined && !(isWhole(b.limit) && b.limit >= 1 && b.limit <= most)) bad('block-limit', `${at}.limit`, `Use a whole number up to ${most}.`)
      if (b.left === undefined) return bad('block-left', `${at}.left`, 'Say what each row starts with.')
      for (const k of ['left', 'right', 'under']) filled(b[k], `${at}.${k}`)
    } else if (b.checklist !== undefined) {
      own.push('checklist', 'limit', 'left', 'right', 'under', 'to', 'sections', 'folds'); if (size) bad('block-checklist', at, 'Checklists only go on pages. A tile opens its page.')
      if (!isText(b.checklist) || !isName(b.checklist)) return bad('block-of', `${at}.checklist`, 'Name the value it shows, made with "checked".')
      if (b.limit !== undefined && !(isWhole(b.limit) && b.limit >= 1 && b.limit <= Limit.boxes)) bad('block-limit', `${at}.limit`, `Use a whole number up to ${Limit.boxes}.`)
      if (b.left === undefined) return bad('block-left', `${at}.left`, 'Say what each row starts with.')
      for (const k of ['left', 'right', 'under']) filled(b[k], `${at}.${k}`)
      if (b.to !== undefined) {
        const all = Array.isArray(b.to) ? b.to : [b.to]
        if (!all.length || all.length > Limit.addresses || !all.every(t => isText(t) && t)) bad('block-link', `${at}.to`, `Use an address, or a list of up to ${Limit.addresses}. A row takes the first one that it has every part of.`)
        use.rows = all.flatMap((t, i) => isText(t) && t ? goal(t, Array.isArray(b.to) ? `${at}.to[${i}]` : `${at}.to`) ?? [] : [])
        for (const p of use.rows) if (isCheck(p.path)) bad('link-part', `${at}.to`, `{${p.written}} can’t be in an address. It would tell the website what’s checked off.`)
      }
      if (b.sections !== undefined) {
        const s = object(b.sections), by = isText(s.by) ? path(s.by) : undefined
        known(s, `${at}.sections`, ['by', 'title', 'under'])
        if (by?.length && s.title !== undefined) { filled(s.title, `${at}.sections.title`); filled(s.under, `${at}.sections.under`); use.by = by }
        else bad('block-sections', `${at}.sections`, 'Give it "by", the path to what entries of a section have in common, and a "title", such as { "by": "week", "title": "{dates}" }.')
      }
      if (b.folds === true && !(isText(b.title) && b.title)) bad('block-folds', `${at}.folds`, 'Give it a "title", because that’s all there is of it while it’s closed.')
      use.checklist = b.checklist
    } else if (b.rows !== undefined) {
      own.push('rows'); if (isSmall) room('Rows')
      const pairs = Array.isArray(b.rows) ? b.rows.filter(r => Array.isArray(r) && r.length === 2 && r.every(text)) : []
      if (!pairs.length || pairs.length !== b.rows.length || pairs.length > (size ? Limit.tileRows : 20)) bad('block-rows', `${at}.rows`, 'Each row is a pair of texts, such as ["Average", "{mean}"].')
      pairs.flat().forEach(t => use.texts.push(text(t)))
    } else if (b.picture !== undefined) {
      own.push('picture', 'about'); if (isSmall) room('A picture')
      if (!named('picture', 'Name the value that has the picture’s address.')) return
      said('about'); use.picture = b.picture
      if (b.about === undefined) note('picture-about', at, 'Say in "about" what the picture shows, for people who can’t see it.')
    } else if (b.image !== undefined) {
      own.push('image'); if (size === 'half') room('An image')
      const h = isText(b.image) ? head(path(b.image)) : undefined
      if (!h || !isName(h)) return bad('block-of', `${at}.image`, 'Name one of your images, or the value that has its name.')
      use.image = b.image
    } else if (b.link !== undefined) {
      own.push('link', 'to'); if (size) bad('block-link', at, 'Links only go on pages. A tile opens its page.')
      said('link'); use.link = true
      const h = isText(b.to) ? head(path(b.to)) : undefined
      if (h && (isName(b.to) || Object.hasOwn(lists, h) || Object.hasOwn(object(o.values), h))) { use.names.push(h); use.link = b.to }
      else if (b.to === undefined || b.to === '') bad('block-link', `${at}.to`, 'Say where it goes.')
      else { use.to = goal(b.to, `${at}.to`); if (use.to) use.texts.push(use.to) }
    } else if (b.text !== undefined) { own.push('text', 'quiet'); said('text') }
    else return note('block', at, 'This version doesn’t know this block, so it’s left out. There’s figure, progress, ring, text, chart, each, rows, checklist, picture, image and link.')
    known(b, at, own)
    later.push({ b, use, size, when, place })
  }
  if (!Array.isArray(o.tiles) || !o.tiles.length) bad('tiles', 'tiles', 'A plug-in needs at least one tile.')
  const tiles = Array.isArray(o.tiles) ? o.tiles.map(object) : []
  if (tiles.length > Limit.tiles) bad('too-many', 'tiles', `There can be ${Limit.tiles} tiles at most.`)
  if (Object.keys(object(o.pages)).length > Limit.pages) bad('too-many', 'pages', `There can be ${Limit.pages} pages at most.`)
  for (const [k, v] of byName(object(o.pages))) { if (!isName(k)) bad('name', `pages.${k}`, names); blocks(v, `pages.${k}`) }
  tiles.forEach((t, i) => {
    const at = `tiles[${i}]`
    known(t, at, ['id', 'name', 'places', 'if', 'opens', 'sizes'])
    if (!isText(t.id) || !isName(t.id)) bad('name', `${at}.id`, names)
    if (tiles.slice(0, i).some(x => x.id === t.id)) bad('twice', `${at}.id`, 'Two tiles have the same id.')
    const places = Array.isArray(t.places) ? t.places.filter(isText) : ['today']
    if (!places.length || !places.every(p => ['today', 'day'].includes(p))) bad('tile-places', `${at}.places`, 'Use today, day or both.')
    let count = 0
    for (const [k, v] of byName(object(t.sizes))) { if (!sizes.includes(k)) { bad('tile-size', `${at}.sizes.${k}`, `Use ${and(sizes)}.`); continue } count++; blocks(v, `${at}.sizes.${k}`, k, t.if) }
    if (!count) bad('tile-size', `${at}.sizes`, 'Design at least one size.')
  })
  const alerts = Array.isArray(o.alerts) ? o.alerts.map(object) : [], lines = Array.isArray(o.adds) ? o.adds.map(object) : []
  if (alerts.length > Limit.alerts) bad('too-many', 'alerts', `There can be ${Limit.alerts} alerts at most.`)
  alerts.forEach((a, i) => {
    const at = `alerts[${i}]`
    known(a, at, ['when', 'under', 'over', 'title', 'text'])
    if (!isText(a.when)) return bad('alert-when', `${at}.when`, 'Name the value it’s about.')
    const t = filled(a.title, `${at}.title`), w = filled(a.text, `${at}.text`)
    if (!t || !w) bad('alert-text', at, 'It needs a "title" and a "text".')
  })
  if (lines.length > Limit.lines) bad('too-many', 'adds', `There can be ${Limit.lines} at most.`)
  lines.forEach((l, i) => {
    const at = `adds[${i}]`
    known(l, at, ['to', 'each', 'text'])
    if (l.to !== 'visit') bad('adds-to', `${at}.to`, 'A line can only go to a "visit".')
    if (!isText(l.each) || !filled(l.text, `${at}.text`)) bad('adds', at, 'It needs "each" and "text".')
  })
  const sample = o.sample
  if (!isObject(sample)) bad('sample-missing', 'sample', 'Add made-up data for each source, so that a preview needs no account.')
  else { known(sample, 'sample', ['day', 'settings', 'answers', 'diary', 'checked']); if (!isDay(sample.day)) bad('sample-day', 'sample.day', 'Say which day it is in the sample, such as 2026-07-12.')
    for (const [n, v] of byName(object(sample.checked))) if (!isObject(v) || !Object.values(v).every(isDay)) bad('sample-entry', `sample.checked.${n}`, 'Give each one that’s checked off its day, such as { "w01": "2026-07-12" }.')
  }
  if (!isFine()) return done()

  // Whether it all fits together.
  const isValue = n => Object.hasOwn(values, n), has = n => isValue(n) || Array.isArray(Object.hasOwn(lists, n) ? lists[n] : undefined), isSetting = s => settings.includes(s)
  const isThere = s => s.startsWith('settings.') ? isSetting(s.slice(9)) : has(head(path(s)) ?? '')
  const parts = (t, at) => { for (const p of t ?? []) { const h = head(p.path) ?? ''; if (h === 'settings') { if (!isThere(p.written)) bad('setting-missing', at, `There’s no setting ${p.written}.`) } else if (h !== 'day' && !has(h)) bad('value-missing', at, `There’s no value or list called ${h}.`) } }
  /** Everything a value is made from, and itself. */
  const reach = name => { const seen = new Set(), open = [name]; while (open.length) { const n = open.pop(); if (seen.has(n) || !isValue(n)) continue; seen.add(n); open.push(...values[n].needs) } return [...seen].map(n => values[n]) }
  const basis = name => new Set(reach(name).flatMap(v => v.diary)), goesByChecks = name => reach(name).some(v => v.do === 'checked'), hasSetting = name => reach(name).some(v => v.hasSetting)
  /** The value a checklist gets its boxes from. Filtering and sorting leave the entries as they are. */
  const boxes = name => { const seen = new Set(); for (let n = name; !seen.has(n) && isValue(n); n = head(values[n].of)) { seen.add(n); if (values[n].do === 'checked') return n; if (!['filter', 'sort', 'first', 'last'].includes(values[n].do) || values[n].of?.length !== 1) return } }

  // An image that nothing shows only makes the file larger.
  if (o.icon !== undefined) { if (!isImage(o.icon)) bad('image-missing', 'icon', `There’s no image called ${o.icon}.`); else if (images[o.icon][0] !== images[o.icon][1]) note('icon-shape', 'icon', 'It isn’t square, so its longer sides are cut off.') }
  const drawn = later.map(l => l.use.image).filter(isText)
  if (drawn.every(isImage)) for (const n of Object.keys(images).sort()) if (n !== o.icon && !drawn.includes(n)) note('unused', `images.${n}`, `${n} is never shown.`)

  const askedToSignIn = [o.signIn?.to, o.signIn?.type === 'oauth' ? new URL(o.signIn.token).hostname : undefined], wasSent = new Set()
  for (const [n, s] of byName(sources)) {
    let hasDate = false
    for (const p of s.parts) {
      const what = sent(p, s.span)
      if (!what) { bad('sends-other', `sources.${n}`, `{${p.written}} can’t be sent. ${s.span === 'month' ? 'A source for each month can send {month.first} and {month.last}' : 'There’s {day} and {day.next}'}, {area.latitude}, {area.longitude} and {settings.…}.`); continue }
      if (what.startsWith('settings.') && !isSetting(what.slice(9))) bad('setting-missing', `sources.${n}`, `There’s no setting called ${what.slice(9)}.`)
      if (!sends.includes(what)) bad('sends-undeclared', `sources.${n}`, `It sends ${what}. Say so in needs.sends, with a reason.`)
      wasSent.add(what); if (what === 'date') hasDate = true
    }
    if (s.span !== 'now' && !hasDate) note('source-same', `sources.${n}`, `It’s for each ${s.span}, but no date is in the request.`)
  }
  for (const s of sends) if (!wasSent.has(s)) note('unused', 'needs.sends', `${s} is never sent.`)
  for (const h of hosts) if (!Object.values(sources).some(s => s.server === h) && !askedToSignIn.includes(h) && !later.some(l => l.use.picture)) note('unused', 'needs.internet', `${h} is never asked.`)

  const used = new Set()
  for (const [n, v] of byName(values)) {
    v.diary.forEach(f => used.add(f))
    for (const x of v.needs) if (!has(x)) bad('value-missing', `values.${n}`, `There’s no value or list called ${x}.`)
    if (v.do === 'checked' && v.of?.length === 1 && !isValue(head(v.of)) && has(head(v.of))) {
      // A check would be lost, or be on several at once.
      const all = lists[head(v.of)], keys = all.map(e => key(e, v.by)).filter(k => k !== undefined)
      if (!keys.length || keys.length !== all.length || new Set(keys).size !== keys.length) bad('list-keys', `lists.${head(v.of)}`, 'Each needs something of its own at the path in "by", as text or a number. A check is kept under that.')
    }
    for (const s of v.settings) if (!isSetting(s)) bad('setting-missing', `values.${n}`, 'There’s no setting with this name.')
    const seen = new Set(), open = [...v.needs]; while (open.length) { const x = open.pop(); if (x === n) { bad('circle', `values.${n}`, 'It’s made from itself.'); break } if (!seen.has(x) && isValue(x)) { seen.add(x); open.push(...values[x].needs) } }
  }
  for (const f of [...used].sort()) if (!shows.includes(f)) bad('shows-undeclared', 'needs.shows', `It uses ${f}. Say so here, with a reason.`)
  for (const f of [...shows].sort()) if (!used.has(f)) note('unused', 'needs.shows', `${f} is never used.`)

  const checklist = (use, conditions, place) => {
    const of = use.checklist, base = boxes(of)
    if (!has(of)) return bad('value-missing', place, `There’s no value called ${of}.`)
    if (!base) return bad('block-checklist', place, `${of} has no boxes. Use a value made with "checked", or what filter, sort, first or last leave of one.`)
    // What's in the file itself can be looked at now.
    const from = head(values[base].of), own = !isValue(from) && has(from) ? lists[from] : undefined
    if (use.by && own && !own.every(e => key(e, use.by) !== undefined)) bad('block-sections', place, 'Each entry needs something at the path in "by", as text or a number.')
    if (!use.rows) return
    const inside = [...new Map(use.rows.map(p => [JSON.stringify(p.path), p.path])).values()].sort((a, b) => (head(a) ?? '') < (head(b) ?? '') ? -1 : 1)
    // What every entry has of its own never comes from the value with the same name.
    const named = [...new Set(inside.filter(x => !own?.every(e => pick(e, x) !== undefined)).map(head).filter(n => n && has(n)))].sort()
    for (const x of inside) if (head(x) !== 'day' && !named.includes(head(x)) && own && !own.some(e => pick(e, x) !== undefined)) bad('value-missing', place, `Neither an entry nor a value has ${head(x)}.`)
    if ([of, ...conditions.map(n => head(path(n)) ?? ''), ...named].some(n => basis(n).size)) bad('link-diary', place, 'Nothing from the diary may decide where a link goes.')
    for (const n of [...new Set([...named, base])].sort()) if (hasSetting(n)) bad('link-part', place, `${n} has a setting in it, and what someone filled in can’t be in an address.`)
    for (const n of named) if (goesByChecks(n)) bad('link-part', place, `${n} depends on what’s checked off, and the website would see that in the address.`)
  }
  for (const { b, use, size, when, place } of later) {
    const conditions = [b.if, b.unless].filter(isText)
    for (const n of conditions) if (!isThere(n)) bad('value-missing', place, `There’s no value or list called ${n}.`)
    if (isText(b.color) && !colors.includes(b.color) && !isValue(b.color)) bad('color', place, `${b.color} is neither a color nor a value.`)
    for (const n of use.names) if (n !== 'settings' && !(use.picture ? isValue(n) : has(n))) bad('value-missing', place, `There’s no value or list called ${n}.`)
    if (use.checklist) checklist(use, conditions, place)
    for (const t of use.texts) parts(t, place)
    const fromDiary = n => basis(head(path(n)) ?? '').size > 0
    // One picture for few steps and another for many would tell its server which it was. A check would do the same, and a picture loads without anyone asking for it.
    if (use.image && !isImage(use.image) && !isThere(use.image)) bad('image-missing', place, `There’s no image called ${use.image}, and no value either.`)
    if (use.picture && [use.picture, ...conditions, ...tiles.map(t => size && t.if).filter(isText)].some(n => fromDiary(n) || goesByChecks(head(path(n)) ?? ''))) bad('picture-diary', place, 'Nothing from the diary and nothing that’s checked off may decide which picture is loaded.')
    const inside = [...new Set((use.to ?? []).map(p => head(p.path) ?? ''))].sort()
    if (use.link && ([use.link, ...conditions].filter(isText).some(fromDiary) || inside.some(n => basis(n).size))) bad('link-diary', place, 'Nothing from the diary may decide where a link goes.')
    for (const n of inside) if (hasSetting(n)) bad('link-part', place, `${n} has a setting in it, and what someone filled in can’t be in an address.`)
  }
  tiles.forEach((t, i) => {
    if (!isText(t.opens)) note('tile-opens', `tiles[${i}]`, 'Name the page it opens. Without one, it only opens what the app itself says about the plug-in.'); else if (!Object.hasOwn(object(o.pages), t.opens)) bad('page-missing', `tiles[${i}].opens`, `There’s no page called ${t.opens}.`)
    if (isText(t.if) && !isThere(t.if)) bad('value-missing', `tiles[${i}].if`, `There’s no value called ${t.if}.`)
  })
  alerts.forEach((a, i) => {
    if (!has(head(path(a.when)) ?? '')) bad('value-missing', `alerts[${i}].when`, `There’s no value called ${a.when}.`)
    const all = [...text(a.title), ...text(a.text)]; parts(text(a.title), `alerts[${i}].title`); parts(text(a.text), `alerts[${i}].text`)
    if (all.some(p => [...basis(head(p.path) ?? '')].some(f => records.includes(f)))) bad('alert-records', `alerts[${i}]`, 'The words of an alert can’t have anything from health records in them.')
  })
  lines.forEach((l, i) => {
    if (!has(l.each)) bad('value-missing', `adds[${i}].each`, `There’s no value called ${l.each}.`)
    else if (!basis(l.each).has('visits')) bad('adds-visit', `adds[${i}].each`, 'This has to come from "together", so that the app knows which visit it’s about.')
  })
  for (const n of Object.keys(values).sort()) if (values[n].do === 'checked' && !isObject(object(sample.checked)[n])) bad('sample-missing', `sample.checked.${n}`, 'Say what’s checked off in the sample, such as { "w01": "2026-07-12" }.')
  for (const n of Object.keys(object(sample.checked)).sort()) if (values[n]?.do !== 'checked') note('unused', `sample.checked.${n}`, `${n} isn’t a value made with "checked".`)
  for (const n of Object.keys(sources).sort()) if (!Object.keys(object(object(sample.answers)[n])).length) bad('sample-missing', `sample.answers.${n}`, 'Add a made-up answer for this source.')
  for (const f of [...used].sort()) if (object(sample.diary)[f] === undefined || object(sample.diary)[f] === null) bad('sample-missing', `sample.diary.${f}`, 'Add made-up data for this.')
    else if (dated.includes(f) && !(Array.isArray(sample.diary[f]) && sample.diary[f].every(e => isDay((isText(e?.day) ? e.day : isText(e?.start) ? e.start : '').slice(0, 10))))) bad('sample-entry', `sample.diary.${f}`, 'Use a list, and give each thing in it a "day", such as 2026-07-12.')
  return done(o)
}

/** A link that holds the whole plug-in. What comes after the # never reaches a web server. */
export const link = file => 'https://mylifestream.app/add#d=' + deflateRawSync(Buffer.from(JSON.stringify(JSON.parse(file))), { level: 9 }).toString('base64url')

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const name = process.argv.slice(2).find(a => !a.startsWith('--')), wants = f => process.argv.includes(f)
  if (!name) { console.error('Use: node check.mjs plugin.json [--json | --link]'); process.exit(2) }
  const file = readFileSync(name, 'utf8'), { problems, plugin } = check(file)
  if (wants('--json')) console.log(JSON.stringify({ isFine: !!plugin, problems }, null, 2))
  else {
    for (const p of problems) console.log(`${p.isWarning ? 'Note ' : 'Wrong'}  ${p.code}  at ${p.at || 'the start'}: ${p.text}`)
    if (plugin) {
      const why = l => (l ?? []).map(a => `  ${a.field}: ${a.why}`).join('\n') || '  nothing'
      if (wants('--link')) {
        const l = link(file)
        console.log(l); console.error(`${l.length} characters. ${l.length <= 2331 ? 'It fits in a QR code that a phone can read from a screen.' : 'That’s too much for a QR code. Send the link or the file.'}`)
      } else console.log(`${plugin.name} is fine.\nIt sees:\n${why(plugin.needs?.shows)}\nIt sends, to ${plugin.needs?.internet?.join(', ') || 'nobody'}:\n${why(plugin.needs?.sends)}${plugin.signIn ? `\nPeople sign in with ${{ key: 'a key', password: 'a user name and a password' }[plugin.signIn.type] ?? (plugin.signIn.ownClient ? 'OAuth, after registering an app of their own that returns to lifestream://plugin' : 'OAuth')}.` : ''}${Object.values(plugin.values).some(v => v?.do === 'checked') ? '\nIt remembers what’s checked off, on the device only.' : ''}`)
    }
  }
  process.exit(plugin ? 0 : 1)
}

// Shows what's in a link before anyone opens it. It all comes from after the # and never leaves this page.
const $ = id => document.getElementById(id), show = (id, isOn = true) => { $(id).hidden = !isOn }
const say = (id, t) => { $(id).textContent = t }
function rows(id, all, none) {
  const l = $(id); l.replaceChildren()
  for (const [a, b] of all.length ? all : [[none, '']]) { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; l.append(t, d) }
}
const names = { date: 'The date', area: 'Roughly where you are, to about 10 kilometers' }
async function read() {
  const f = new URLSearchParams(location.hash.slice(1).replaceAll('+', '%2B')), d = f.get('d'), u = f.get('u')
  for (const x of ['nothing', 'inside', 'elsewhere']) show(x, false)
  try {
    if (d) {
      const packed = Uint8Array.from(atob(d.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))
      const file = await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob()
      if (file.size > 262144) throw Error()
      const p = JSON.parse(await file.text())
      say('title', String(p.name)); say('summary', String(p.summary)); say('author', String(p.author?.name ?? 'someone'))
      rows('sees', (p.needs?.shows ?? []).map(a => [String(a.field), String(a.why)]), 'Nothing from your diary')
      rows('sends', (p.needs?.sends ?? []).map(a => [names[a.field] ?? 'Your setting “' + String(a.field).replace('settings.', '') + '”', String(a.why)]), 'Nothing')
      say('hosts', (p.needs?.internet ?? []).join(', ') || 'nobody')
      $('open').href = 'lifestream://add#d=' + d
      $('save').href = URL.createObjectURL(new Blob([file], { type: 'application/octet-stream' })); $('save').download = String(p.name).replace(/[^\p{L}\p{N} -]/gu, '') + '.lifestreamplugin'
      show('inside')
    } else if (u && f.get('h')) {
      const host = new URL(u); if (host.protocol !== 'https:') throw Error()
      say('title', 'A plug-in from ' + host.hostname); say('summary', 'Life Stream gets the file from there, and checks that it’s the one this link was made for.')
      $('get').href = 'lifestream://add' + location.hash; show('elsewhere')
    } else show('nothing')
  } catch { say('title', 'This link doesn’t work'); say('summary', 'Something in it is missing. Ask for it again.') }
}
addEventListener('hashchange', read); read()

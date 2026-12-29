// Draws the river that runs down the start page, and lets the orange dot float along it with the time of day. Everything there is to read is on the page without this.
import { river, soften, current, water } from '/river.js'
const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg'
const paper = ['#0a5b70', '#159db9', '#7dd2e0', '#f07a45'], between = ['#5fc3d6', '#3fb5cb', '#54bfd3', '#f07a45'], still = matchMedia('(prefers-reduced-motion: reduce)'), dark = matchMedia('(prefers-color-scheme: dark)')
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t

/** Fills an SVG with the four currents. */
function pour(svg, points, w, h, paint = i => water[i], q = 1) {
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.style.height = h + 'px'
  let g = svg.querySelector('g'); if (!g) { g = document.createElementNS(NS, 'g'); for (let i = 0; i < 4; i++) g.append(document.createElementNS(NS, 'path')); svg.append(g) }
  ;[...g.children].forEach((p, i) => {
    // One after the other, like when the app opens.
    const k = Math.min(1, Math.max(0, q * 1.36 - (3 - i) * .12)), n = Math.round(points.length * k)
    p.setAttribute('d', current(n < points.length ? points.slice(0, n) : points, i, k < 1)); p.setAttribute('fill', paint(i))
  })
}

let way = [], stops = [], hero = null, front = null, size = {}
function lay() {
  const top = document.querySelector('.hero'), stream = $('stream'), W = document.documentElement.clientWidth, H = top.offsetHeight, S = stream.offsetHeight, isSmall = W <= 860
  size = { W, H, S }
  const box = $('phone').getBoundingClientRect(), o = top.getBoundingClientRect(), P = { l: box.left - o.left, r: box.right - o.left, t: box.top - o.top, b: box.bottom - o.top }
  P.w = P.r - P.l; P.h = P.b - P.t; P.x = (P.l + P.r) / 2
  const lane = isSmall ? 40 : W / 2, wide = isSmall ? 17 : Math.min(46, Math.max(26, W * .029)), thin = isSmall ? 4.4 : 11, room = wide * 2 + (isSmall ? 6 : 26)

  // From the top corner behind the phone, around it, and across its foot, so that it stands in the water.
  const swing = isSmall ? Math.min(P.l + 6, 60) : 120, end = H + (isSmall ? 150 : 270)
  const course = [[W + room * 1.6, P.t - P.h * (isSmall ? .06 : .1)], [P.r - P.w * .1, P.t + P.h * .13], [P.l + P.w * .18, P.t + P.h * .36], [P.l - swing, P.t + P.h * .6], [P.l + P.w * .16, P.t + P.h * .83], [P.r - P.w * .2, P.t + P.h * .9], [isSmall ? Math.min(P.r + 60, W - 44) : Math.min(P.r + 74, W - 70), P.b + (isSmall ? 26 : 50)], [isSmall ? P.x + 40 : (P.r + lane) / 2 + 20, P.b + (isSmall ? 82 : 150)], [lane + (isSmall ? 0 : 8), end + (isSmall ? 6 : 30)], [lane, end + (isSmall ? 150 : 230)]]
  const all = soften(river(course, (u, whole) => ({ swing: 0, length: 1000, width: mix(wide, thin, smooth(whole * .6, whole * .9, u)) })))
  hero = all
  const turn = all.findIndex(p => p.y > P.t + P.h * .58)
  front = { from: turn }
  // The phone's shadow lies on the water behind it, and leaves the water in front little by little.
  const y = P.t + P.h * .59
  $('front').style.maskImage = `linear-gradient(#0000 ${y}px, #000 ${y + P.h * .07}px)`

  // Down the page. On a wide screen it winds between the words and the pictures, on a phone it's a rail beside them, like the app's timeline.
  const start = all.at(-1), y0 = start.y - H - 4
  // At the end of the night it widens and leaves to the right.
  const leave = isSmall ? 190 : 330
  const down = river([[lane, y0], [lane, S - leave - 60], [lane, S - leave], [lane + (W - lane) * .3, S - leave * .5], [W + 160, S - leave * .3]], (u, whole) => { const l = whole - (W - lane) - 260, k = smooth(0, isSmall ? 160 : 420, u) * (1 - smooth(l - 200, l, u)); return { swing: (isSmall ? 24 : 54) * k, length: isSmall ? 200 : 590, width: mix(thin, isSmall ? 11 : 26, smooth(l, whole, u)) } }, isSmall ? 3 : 5)
  way = down
  // The palest water would be lost on a pale page, so there it's darker, from where it leaves the dark top until the sun is down.
  const dusk = document.querySelector('.sunset'), night = dusk.offsetTop + dusk.offsetHeight * .55
  const shades = shade($('river'), 'w', S, [[0, 1], [night - 120, 1], [night + 120, 0]])
  hero.shades = ['behind', 'front'].map(id => shade($(id), id, H + 300, [[H - 6, 0], [H + 40, .5], [H + 90, 1]]))
  pour($('river'), down, W, S, i => shades[i])
  drawHero(1)

  // The dots in the timeline sit on the water.
  stops = [...document.querySelectorAll('.hour')].map(s => {
    const dot = s.querySelector('.pebble'), y = s.offsetTop + (isSmall ? dot.offsetTop + dot.offsetHeight / 2 : s.offsetHeight * .5), x = at(y).x
    dot.style.left = x - s.offsetLeft + 'px'
    return { y, minute: +s.dataset.at }
  })

  // At the end it's a wide river again.
  const m = document.querySelector('.mouth'), mh = m.offsetHeight, mw = isSmall ? 20 : 44
  pour($('mouth'), river([[-mw * 4, mh * .74], [W * .3, mh * .8], [W * .7, mh * .78], [W + mw * 4, mh * .84]], u => ({ swing: 26, length: isSmall ? 420 : 900, width: mw })), W, mh)
  drift()
}
/** The colors of the water down a drawing: [height, 0 for the ones on a dark page, 1 for those on a pale one, .5 for the way from one to the other]. */
function shade(svg, id, h, stops) {
  if (dark.matches) return water
  let d = svg.querySelector('defs'); if (!d) { d = document.createElementNS(NS, 'defs'); svg.prepend(d) }
  d.innerHTML = water.map((c, i) => `<linearGradient id="${id}-${i}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="${h}">${stops.map(([y, isPale]) => `<stop offset="${y / h}" stop-color="${isPale === .5 ? between[i] : isPale ? paper[i] : c}"/>`).join('')}</linearGradient>`).join('')
  return water.map((_, i) => `url(#${id}-${i})`)
}
function drawHero(q) {
  const { W, H } = size, h = H + 300, n = hero.length
  pour($('behind'), hero, W, h, i => hero.shades[0][i], q)
  // The part in front of the phone begins where it's beside it, so nobody sees where.
  const f = hero.slice(front.from), k = Math.max(0, (q * n - front.from) / (n - front.from))
  pour($('front'), f, W, h, i => hero.shades[1][i], q === 1 ? 1 : k)
}
/** Where the water is at a height of the page. */
function at(y) { let a = 0, b = way.length - 1; while (a < b) { const m = (a + b) >> 1; if (way[m].y < y) a = m + 1; else b = m } return way[a] }

let last = ''
function drift() {
  const s = $('stream').getBoundingClientRect(), y = innerHeight * .56 - s.top, now = $('now'), a = stops[0], z = stops.at(-1)
  now.hidden = still.matches || y < way[0].y + 40 || at(y).x > size.W - 130
  if (now.hidden) return
  now.style.transform = `translate(${at(y).x.toFixed(1)}px,${y.toFixed(1)}px)`
  // Between two parts of the page, the time goes by evenly.
  const i = Math.max(0, stops.findLastIndex(p => p.y <= y)), p = stops[i], n = stops[i + 1]
  let m = y < a.y ? mix(a.minute - 80, a.minute, (y - way[0].y) / (a.y - way[0].y)) : n ? mix(p.minute, n.minute, (y - p.y) / (n.y - p.y)) : Math.min(1439, z.minute + (y - z.y) / 90)
  m = Math.round(m / 5) * 5; if (m > 1439) m = 1435
  const t = `${Math.floor(m / 60 + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`
  if (t !== last) $('clock').textContent = last = t
}

lay()
if (!still.matches && scrollY < 80) {
  const began = performance.now(), run = t => { if (!document.hidden) { const q = Math.min(1, (t - began) / 1900); drawHero(1 - (1 - q) ** 2.4); if (q === 1) return drawHero(1) } requestAnimationFrame(run) }
  drawHero(0); requestAnimationFrame(run)
}
let isDue = false
addEventListener('scroll', () => { if (!isDue) { isDue = true; requestAnimationFrame(() => { isDue = false; drift() }) } }, { passive: true })
let w = 0
new ResizeObserver(() => { const n = document.documentElement.clientWidth + '/' + document.documentElement.scrollHeight; if (n !== w) { w = n; lay() } }).observe(document.body)
dark.addEventListener('change', lay); still.addEventListener('change', drift)

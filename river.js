// The river from the app's icon, for the website. The curve is the one in LifeStream/Design/Meander.swift: along the water, its direction
// swings from side to side like a sine. The build draws headers with it, and the browser draws the stream that runs down the start page.

/** The four currents, from the inner bank to the outer one. The last is the orange one. */
export const water = ['#d8f4f7', '#6ccbdb', '#2ba9c4', '#f07a45']

/** Points along a line through `through` that winds around it: [{ x, y, angle, width }]. `at(u)` says how far it swings (degrees), how long a bend is and how wide a current. */
export function river(through, at, step = 6) {
  const way = spline(through), whole = way.at(-1).u, out = []
  let u = 0, v = 0, turn = Math.PI / 2, i = 0
  while (u < whole) {
    const now = at(u, whole), swing = now.swing * Math.PI / 180, a = swing * Math.cos(turn)
    while (i < way.length - 2 && way[i + 1].u < u) i++
    const p = way[i], q = way[i + 1], k = (u - p.u) / (q.u - p.u || 1), h = p.angle + near(q.angle - p.angle) * k
    out.push({ x: p.x + (q.x - p.x) * k - Math.sin(h) * v, y: p.y + (q.y - p.y) * k + Math.cos(h) * v, width: now.width })
    // Down the middle, and beside it.
    u += Math.max(Math.cos(a), .12) * step; v += Math.sin(a) * step; turn += step / now.length * 2 * Math.PI
    // It never strays from the line for good, and where it stops winding it comes back to it.
    v *= now.swing ? 1 - step / now.length / 1.5 : .985
  }
  return ease(turned(out))
}
/** Where it bends sharply it gets narrower, so that the inner bank never folds over itself. */
function ease(p) {
  const n = p.length, lim = p.map((q, i) => { const a = p[Math.max(0, i - 3)], b = p[Math.min(n - 1, i + 3)], turn = Math.abs(near(b.angle - a.angle)); return turn < 1e-3 ? q.width : Math.min(q.width, Math.hypot(b.x - a.x, b.y - a.y) / turn * .4) })
  const low = lim.map((_, i) => { let m = Infinity; for (let j = Math.max(0, i - 14); j <= Math.min(n - 1, i + 14); j++) m = Math.min(m, lim[j]); return m })
  return p.map((q, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - 14); j <= Math.min(n - 1, i + 14); j++) { s += low[j]; c++ } return { ...q, width: s / c } })
}
/** The same river without the corners that the few points it goes through leave in it. Both ends stay where they are. */
export function soften(p, reach = 14) {
  for (let k = 0; k < 2; k++) p = p.map((q, i) => { const r = Math.min(i, p.length - 1 - i, reach); let x = 0, y = 0, w = 0; for (let j = i - r; j <= i + r; j++) { x += p[j].x; y += p[j].y; w += p[j].width } const n = 2 * r + 1; return { x: x / n, y: y / n, width: w / n } })
  return turned(p)
}
function turned(p) { for (let j = 0; j < p.length; j++) { const a = p[Math.max(0, j - 1)], b = p[Math.min(p.length - 1, j + 1)]; p[j].angle = Math.atan2(b.y - a.y, b.x - a.x) } return p }
const near = a => Math.atan2(Math.sin(a), Math.cos(a))

/** A smooth line through a few points, in small steps, each with how far along it is and where it's heading. */
function spline(p) {
  const all = []
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]], n = Math.max(8, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 8))
    // Centripetal, so that it never makes a loop of its own.
    const t = (m, n) => Math.max(Math.hypot(n[0] - m[0], n[1] - m[1]) ** .5, 1e-3), t1 = t(a, b), t2 = t(b, c), t3 = t(c, d)
    const slope = j => {
      const m1 = i ? (b[j] - a[j]) / t1 - (c[j] - a[j]) / (t1 + t2) + (c[j] - b[j]) / t2 : (c[j] - b[j]) / t2
      const m2 = i < p.length - 2 ? (c[j] - b[j]) / t2 - (d[j] - b[j]) / (t2 + t3) + (d[j] - c[j]) / t3 : (c[j] - b[j]) / t2
      return [m1 * t2, m2 * t2]
    }
    const [mx, my] = [slope(0), slope(1)]
    for (let k = i ? 1 : 0; k <= n; k++) {
      const s = k / n, s2 = s * s, s3 = s2 * s, f = (q, r, m) => (2 * s3 - 3 * s2 + 1) * q + (s3 - 2 * s2 + s) * m[0] + (3 * s2 - 2 * s3) * r + (s3 - s2) * m[1]
      all.push({ x: f(b[0], c[0], mx), y: f(b[1], c[1], my) })
    }
  }
  let u = 0
  return all.map((q, i) => { const o = all[i - 1] ?? q, n = all[i + 1] ?? q; u += Math.hypot(q.x - o.x, q.y - o.y); return { ...q, u, angle: Math.atan2(n.y - o.y, n.x - o.x) } })
}

/** The outline of one current. With `isOpen`, its front end is round. */
export function current(points, i, isOpen = false) {
  if (points.length < 2) return ''
  const beside = (p, d) => `${(p.x - Math.sin(p.angle) * d).toFixed(1)} ${(p.y + Math.cos(p.angle) * d).toFixed(1)}`
  // Each reaches a little under the next one, so nothing shows between them.
  const a = p => (i - 2) * p.width, b = p => (i - 1) * p.width + (i < 3 ? .7 : 0), end = points.at(-1), r = (end.width / 2).toFixed(1)
  return 'M' + points.map(p => beside(p, a(p))).join('L') + (isOpen ? `A${r} ${r} 0 0 1 ${beside(end, b(end))}` : 'L' + beside(end, b(end))) + 'L' + points.slice(0, -1).reverse().map(p => beside(p, b(p))).join('L') + 'Z'
}

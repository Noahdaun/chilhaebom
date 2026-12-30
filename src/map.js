// 캔버스 지도: 흰 밑그림 위에 다녀온 곳을 크레용으로 칠한다
import { select } from 'd3-selection'
import { zoom as d3zoom, zoomIdentity } from 'd3-zoom'
import 'd3-transition'
import { geo, loadRegions, hit } from './geo.js'
import { W, project, unproject, countVisits, routePoints, arc, onArc, liveTrips, cityKey } from './logic.js'

const INK = '#2a2f5b', SEA = '#c9ebf7'
export const CRAYONS = ['#ff6f61', '#ffa23a', '#ffd23c', '#a2d64c', '#3fc380', '#9a86f4', '#ff8dbb', '#cf8f5e']   // 바다와 헷갈리는 파랑은 뺀다
export const ROUTES = ['#e0342b', '#1f6fd6', '#0f8f5f', '#8a3fd1', '#d9660a', '#c81f7a', '#0b8a99', '#5a4632']
const FONT = '"IBM Plex Sans KR", "Malgun Gothic", sans-serif'
const TOP = project(0, 80)[1], BOTTOM = project(0, -58)[1]
const DETAIL = 5
const calm = matchMedia('(prefers-reduced-motion: reduce)')

/* 크레용 질감: 방문 횟수가 많을수록 촘촘하고 진하다 */
const tiles = new Map()
function crayon(ctx, color, level, k) {
  const id = color + level
  if (!tiles.has(id)) {
    const S = 192, c = document.createElement('canvas'); c.width = c.height = S
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S)
    g.globalAlpha = [0, .34, .62, .9][level]; g.fillStyle = color; g.fillRect(0, 0, S, S)
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
    g.lineCap = 'round'
    if (level === 3) { g.globalCompositeOperation = 'multiply' }
    const n = [0, 40, 56, 60][level]
    for (let i = 0; i < n; i++) {
      const y = i / n * S * 2 - S + (rnd() - .5) * 5, w = 2 + rnd() * 3
      g.strokeStyle = color; g.globalAlpha = [0, .5, .6, .3][level] * (.6 + rnd() * .4); g.lineWidth = w
      for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S], [S, S], [-S, -S], [S, -S], [-S, S]]) {
        g.beginPath(); g.moveTo(ox, oy + y + S); g.quadraticCurveTo(ox + S / 2, oy + y + S / 2 + 4, ox + S, oy + y); g.stroke()
      }
    }
    tiles.set(id, ctx.createPattern(c, 'repeat'))
  }
  const p = tiles.get(id); p.setTransform(new DOMMatrix([.5 / k, 0, 0, .5 / k, 0, 0])); return p
}
const level = n => Math.min(3, n)

export function createMap(canvas, on) {
  const ctx = canvas.getContext('2d')
  let w = 1, h = 1, dpr = 1, t = zoomIdentity, queued = false
  let trips = [], visits = countVisits([]), routes = [], cities = []
  let focus = { a3: null, a1: null }, tripId = null, picking = null, pin = null
  let inset = { right: 0, bottom: 0 }, shown = [], anim = new Map()

  const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw() }) } }

  const zoom = d3zoom()
    .constrain(tr => {
      const top = tr.invertY(0), bot = tr.invertY(h - inset.bottom)
      const hi = TOP, lo = BOTTOM
      if (bot - top >= lo - hi) return tr.translate(0, (top + bot) / 2 - (hi + lo) / 2)
      return tr.translate(0, top < hi ? top - hi : bot > lo ? bot - lo : 0)
    })
    .clickDistance(6)
    .on('zoom', e => {
      t = e.transform
      if (e.sourceEvent && t.k < DETAIL * .6 && focus.a3) { focus = { a3: null, a1: null }; on.focus(focus) }
      redraw()
    })
  const sel = select(canvas).call(zoom).on('dblclick.zoom', null)

  function resize() {
    const first = w === 1
    const cx = t.invertX(w / 2), cy = t.invertY(h / 2)
    w = canvas.clientWidth; h = canvas.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2)
    canvas.width = w * dpr; canvas.height = h * dpr
    const min = Math.max(w / W, .34)
    zoom.scaleExtent([min, 700]).extent([[0, 0], [w, h]])
    if (first) home(false)
    else sel.call(zoom.transform, zoomIdentity.translate(w / 2, h / 2).scale(Math.max(min, t.k)).translate(-cx, -cy))
    redraw()
  }

  function go(box, max = 700, animate = true) {
    const pw = w - inset.right, ph = h - inset.bottom, top = 90
    const bw = Math.max(box[1][0] - box[0][0], .01), bh = Math.max(box[1][1] - box[0][1], .01)
    const k = Math.min(max, Math.max(zoom.scaleExtent()[0], Math.min(pw * .82 / bw, Math.max(80, ph - top - 40) / bh)))
    let x = (box[0][0] + box[1][0]) / 2; const y = (box[0][1] + box[1][1]) / 2
    x += Math.round((t.invertX(pw / 2) - x) / W) * W          // 지금 보는 곳에서 가까운 쪽으로 이동
    const to = zoomIdentity.translate(pw / 2, top / 2 + ph / 2).scale(k).translate(-x, -y)
    if (animate && !calm.matches) sel.transition().duration(750).call(zoom.transform, to)
    else sel.call(zoom.transform, to)
  }
  function home(animate = true) {
    const k = Math.max(w / W, Math.min(h / (BOTTOM - TOP), w / W * 2.6)), [x, y] = project(w < 700 ? 122 : 150, 22)
    const to = zoomIdentity.translate((w - inset.right) / 2, h / 2).scale(k).translate(-x, -y)
    if (animate && !calm.matches) sel.transition().duration(700).call(zoom.transform, to); else sel.call(zoom.transform, to)
  }

  /* 화면에 보이는 세계 사본(좌우로 이어짐) */
  const copies = () => { const a = Math.floor(t.invertX(0) / W), b = Math.floor(t.invertX(w) / W), r = []; for (let n = a; n <= b; n++) r.push(n); return r }
  const visible = (b, n) => t.applyX(b[1][0] + n * W) > 0 && t.applyX(b[0][0] + n * W) < w && t.applyY(b[1][1]) > 0 && t.applyY(b[0][1]) < h
  const detailed = c => t.k > DETAIL && ((c.main[1][0] - c.main[0][0]) * t.k > 130 || (c.main[1][1] - c.main[0][1]) * t.k > 130 || focus.a3 === c.id)

  function paint(s, color, n) {
    const a = anim.get(s.id)
    if (a) {
      const p = Math.min(1, (performance.now() - a.t0) / 1100)
      if (p >= 1) anim.delete(s.id)
      else {
        ctx.fillStyle = '#fff'; ctx.fill(s.path)
        if (p > 0) {
          const far = Math.hypot(Math.max(a.x - s.box[0][0], s.box[1][0] - a.x), Math.max(a.y - s.box[0][1], s.box[1][1] - a.y))
          ctx.save(); ctx.clip(s.path); ctx.beginPath(); ctx.arc(a.x, a.y, far * (1 - (1 - p) ** 3), 0, 7); ctx.fillStyle = crayon(ctx, color, n, t.k); ctx.fill(); ctx.restore()
        }
        redraw(); return
      }
    }
    ctx.fillStyle = crayon(ctx, color, n, t.k); ctx.fill(s.path)
  }

  function draw() {
    if (!geo.borders) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = SEA; ctx.fillRect(0, 0, canvas.width, canvas.height); return }
    const k = t.k, list = copies()
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = SEA; ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    const labels = []

    for (const n of list) {
      ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (t.x + n * W * k), dpr * t.y)
      ctx.strokeStyle = '#a9dcee'; ctx.lineWidth = 7 / k; ctx.stroke(geo.borders)      // 해안가 물결 띠
      const deep = []
      for (const c of geo.countries) {
        if (!visible(c.box, n)) continue
        const v = visits.country.get(c.id), color = CRAYONS[c.color]
        const r = detailed(c) && geo.regions.get(c.id)
        if (detailed(c) && !r) loadRegions(c.id).then(redraw, () => {})
        if (r) deep.push([c, r, v, color])
        else if (v) paint(c, color, level(v))
        else { ctx.fillStyle = '#fff'; ctx.fill(c.path) }
        if ((c.main[1][0] - c.main[0][0]) * k > 34) labels.push({ s: c, n, kind: 'country', on: !!v, size: r ? 0 : (c.main[1][0] - c.main[0][0]) })
      }
      ctx.strokeStyle = INK; ctx.lineWidth = (k < 3 ? .9 : 1.6) / k; ctx.stroke(geo.borders)
      for (const [c, r, v, color] of deep) {
        ctx.fillStyle = '#fff'; ctx.fill(c.path)
        for (const s of r.list) {
          if (!visible(s.box, n)) continue
          const rv = visits.region.get(s.id)
          if (rv) paint(s, color, level(rv))
          else { ctx.fillStyle = '#fff'; ctx.fill(s.path); if (v) { ctx.globalAlpha = .13; ctx.fillStyle = color; ctx.fill(s.path); ctx.globalAlpha = 1 } }
          labels.push({ s, n, kind: 'region', on: !!rv, size: s.main[1][0] - s.main[0][0] })
        }
        ctx.strokeStyle = INK; ctx.lineWidth = 1 / k; ctx.stroke(r.borders)
        if (focus.a1) { const s = r.list.find(x => x.id === focus.a1); if (s) { ctx.lineWidth = 3 / k; ctx.stroke(s.path) } }
      }
    }
    drawRoutes(list); drawLabels(list, labels)
  }

  function drawRoutes(list) {
    const k = t.k
    for (const n of [list[0] - 1, ...list, list.at(-1) + 1]) {
      ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (t.x + n * W * k), dpr * t.y)
      for (const r of [...routes].sort((a, b) => (a.id === tripId) - (b.id === tripId))) {
        const dim = tripId && r.id !== tripId
        ctx.globalAlpha = dim ? .18 : 1
        for (const [width, color] of [[r.id === tripId ? 7.5 : 5.5, '#fff'], [r.id === tripId ? 4 : 2.6, r.color]]) {
          ctx.beginPath()
          for (const [a, c, b] of r.segs) { ctx.moveTo(...a); ctx.quadraticCurveTo(...c, ...b) }
          ctx.strokeStyle = color; ctx.lineWidth = width / k; ctx.stroke()
        }
        for (const [a, c, b] of r.segs) {       // 진행 방향 화살표
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) * k < 46) continue
          const p = onArc(a, c, b, .53), q = onArc(a, c, b, .5), g = Math.atan2(p[1] - q[1], p[0] - q[0]), z = 7 / k
          ctx.beginPath(); ctx.moveTo(p[0] + Math.cos(g) * z, p[1] + Math.sin(g) * z)
          ctx.lineTo(p[0] + Math.cos(g + 2.4) * z, p[1] + Math.sin(g + 2.4) * z); ctx.lineTo(p[0] + Math.cos(g - 2.4) * z, p[1] + Math.sin(g - 2.4) * z); ctx.closePath()
          ctx.fillStyle = r.color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 / k; ctx.stroke(); ctx.fill()
        }
        ctx.globalAlpha = 1
      }
    }
  }

  function drawLabels(list, areas) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const taken = [], k = t.k; shown = []
    const fits = r => r[2] > 0 && r[0] < w && r[3] > 0 && r[1] < h && !taken.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])
    const write = (text, x, y, size, weight, align, color = INK) => {
      ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'
      const tw = ctx.measureText(text).width, l = align === 'center' ? x - tw / 2 : x, r = [l - 3, y - size * .65, l + tw + 3, y + size * .65]
      if (!fits(r)) return false
      taken.push(r); ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 4; ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y); return tw
    }
    const dot = (x, y, r, fill, line) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.stroke() }

    // 1) 선택한 여행의 순서 번호  2) 다녀온 도시  3) 나라·시도 이름  4) 주변 도시
    const act = routes.find(r => r.id === tripId), mine = []
    for (const n of list) {
      if (act) {
        const at = new Map()
        act.stops.forEach((s, i) => { const key = cityKey(s); at.has(key) ? at.get(key).no.push(i + 1) : at.set(key, { s, no: [i + 1] }) })
        for (const { s, no } of at.values()) { const [px, py] = project(s.lon, s.lat); mine.push({ c: s, x: t.applyX(px + n * W), y: t.applyY(py), no: no.join('·') }) }
      }
      for (const c of cities) if (!act || !act.stops.some(s => cityKey(s) === cityKey(c))) mine.push({ c, x: t.applyX(c.x + n * W), y: t.applyY(c.y), dim: !!act })
    }
    const onScreen = mine.filter(m => m.x > -20 && m.x < w + 20 && m.y > -20 && m.y < h + 20)
    for (const m of onScreen) {
      ctx.globalAlpha = m.dim ? .35 : 1
      if (m.no) {
        ctx.font = `700 12px ${FONT}`; const half = Math.max(11, ctx.measureText(m.no).width / 2 + 7)
        ctx.beginPath(); ctx.roundRect(m.x - half, m.y - 11, half * 2, 22, 11); ctx.fillStyle = act.color; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke()
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(m.no, m.x, m.y + .5); m.r = half
      } else { m.r = k < 3 ? 3.2 : 5; dot(m.x, m.y, m.r, '#fff', INK) }
      ctx.globalAlpha = 1
      taken.push([m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r]); shown.push(m)
    }
    if (k > 2.2 || act) for (const m of onScreen) if (!m.dim) write(m.c.name, m.x + m.r + 5, m.y, 13, 700, 'left')

    areas.sort((a, b) => b.on - a.on || b.size - a.size)
    for (const a of areas) {
      if (!a.size) continue
      const x = t.applyX(a.s.center[0] + a.n * W), y = t.applyY(a.s.center[1])
      const size = a.kind === 'country' ? Math.min(17, 11 + k * .5) : 12.5
      ctx.font = `600 ${size}px ${FONT}`
      if (ctx.measureText(a.s.name).width > a.size * k * 1.15) continue
      write(a.s.name, x, y, size, a.on ? 700 : 500, 'center', a.on ? INK : '#6d739c')
    }
    if (k > 16 && geo.cityXY) {
      let room = act ? 18 : Math.min(60, w / 16)
      const xy = geo.cityXY, minPop = k > 150 ? 0 : k > 60 ? 3000 : k > 30 ? 60000 : 250000
      for (const n of list) {
        const x0 = t.invertX(0) - n * W, x1 = t.invertX(w) - n * W, y0 = t.invertY(0), y1 = t.invertY(h)
        for (let i = 0; i < geo.cities.length && room > 0; i++) {
          const px = xy[i * 2], py = xy[i * 2 + 1]
          if (px < x0 || px > x1 || py < y0 || py > y1) continue
          const c = geo.cities[i]; if (c.pop < minPop) break
          if (visits.city.has(cityKey(c))) continue
          const x = t.applyX(px + n * W), y = t.applyY(py)
          if (!write(c.name, x + 7, y, 12, 500, 'left', '#4b5180')) continue
          dot(x, y, 2.5, '#fff', '#6d739c'); shown.push({ c, x, y, r: 3, free: true }); room--
        }
      }
    }
    if (pin) for (const n of list) { const [px, py] = project(pin.lon, pin.lat); dot(t.applyX(px + n * W), t.applyY(py), 8, '#ff6f61', INK) }
  }

  canvas.addEventListener('click', e => {
    if (e.defaultPrevented) return
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top
    const wx = t.invertX(x), wy = t.invertY(y), ux = ((wx % W) + W) % W
    if (picking) { const [lon, lat] = unproject(ux, wy); picking({ lon, lat }); return }
    const near = shown.filter(m => !m.dim).map(m => [Math.hypot(m.x - x, m.y - y) - m.r, m]).filter(q => q[0] < (q[1].free ? 9 : 12)).sort((a, c) => a[0] - c[0])[0]
    if (near && t.k > 2.2) return on.city(near[1].c)
    let best = 9, trip = null
    for (const r of routes) for (const [a, c, d] of r.segs) for (let i = 0; i <= 60; i++) {
      const p = onArc(a, c, d, i / 60), dx = p[0] - wx, off = dx - Math.round(dx / W) * W, q = Math.hypot(off, p[1] - wy) * t.k
      if (q < best) { best = q; trip = r.id }
    }
    if (trip) return on.trip(trip)
    if (near) return on.city(near[1].c)
    const c = hit(geo.countries, ux, wy) || hit([...geo.regions.values()].flatMap(r => r.list), ux, wy)
    if (!c) return
    const a3 = c.a3 || c.id, reg = geo.regions.get(a3)
    if (focus.a3 === a3 && reg && t.k > DETAIL) { const s = hit(reg.list, ux, wy); if (s) return setFocus({ a3, a1: s.id }) }
    setFocus({ a3, a1: null })
  })

  function setFocus(f, move = true) {
    focus = f; on.focus(f)
    if (move) {
      if (!f.a3) home()
      else if (f.a1 && geo.regionById.has(f.a1)) go(geo.regionById.get(f.a1).main)
      else go(geo.byId.get(f.a3).main)
    }
    if (f.a3) loadRegions(f.a3).then(() => { on.focus(focus); redraw() }, () => {})
    redraw()
  }

  new ResizeObserver(resize).observe(canvas); resize()
  document.fonts?.ready.then(redraw)

  return {
    redraw, home, setFocus,
    setTrips(next, painted) {
      const before = visits
      trips = liveTrips(next); visits = countVisits(trips)
      const seen = new Map()
      for (const tr of trips) for (const s of tr.stops) if (!seen.has(cityKey(s))) { const [x, y] = project(s.lon, s.lat); seen.set(cityKey(s), { ...s, x, y }) }
      cities = [...seen.values()]
      const same = new Map()
      routes = trips.map(tr => {
        const p = routePoints(tr.stops)
        const segs = p.slice(1).map((b, i) => {      // 같은 길을 다시 가면 조금 더 휘게 그려 겹치지 않게
          const key = [cityKey(tr.stops[i]), cityKey(tr.stops[i + 1])].join('>'), m = same.get(key) || 0; same.set(key, m + 1)
          return [p[i], arc(p[i], b, .16 + m * .07), b]
        })
        return { id: tr.id, color: ROUTES[tr.color % ROUTES.length], segs, stops: tr.stops }
      })
      if (painted && !calm.matches) for (const s of painted.stops) {
        const [x, y] = project(s.lon, s.lat)
        for (const [id, kind] of [[s.a3, 'country'], [s.a1, 'region']]) if (id && visits[kind].get(id) !== before[kind].get(id)) anim.set(id, { x, y, t0: performance.now() + 700 })
      }
      redraw()
    },
    showTrip(id, move = true) {
      tripId = id; const r = routes.find(r => r.id === id)
      if (r && move) {
        const p = routePoints(r.stops), xs = p.map(q => q[0]), ys = p.map(q => q[1])
        go([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], 45)
      }
      redraw()
    },
    showCity(s) { const [x, y] = project(s.lon, s.lat); go([[x, y], [x, y]], Math.max(60, Math.min(t.k, 200))) },
    setInset(i) { inset = { right: 0, bottom: 0, ...i } },
    pick(fn) { picking = fn; canvas.classList.toggle('picking', !!fn) },
    setPin(p) { pin = p; redraw() },
    zoomBy(f) { sel.transition().duration(calm.matches ? 0 : 250).call(zoom.scaleBy, f, [(w - inset.right) / 2, (h - inset.bottom) / 2]) },
    visits: () => visits,
  }
}

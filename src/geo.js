// 지도 데이터 불러오기와 "여기가 어디인지" 찾기
import { feature, mesh } from 'topojson-client'
import { geoPath, geoMercator, geoArea, geoContains } from 'd3-geo'
import { project, W, LON0 } from './logic.js'

const projection = geoMercator().rotate([-(LON0 + 180), 0]).scale(W / (2 * Math.PI)).translate([W / 2, W / 2]).precision(0)
const path = geoPath(projection)
const url = p => new URL(`data/${p}`, document.baseURI).href
const load = async p => { const r = await fetch(url(p)); if (!r.ok) throw new Error('지도 데이터를 불러오지 못했어요'); return r.json() }

// 멀리 떨어진 영토 때문에 화면이 너무 넓어지는 나라는 본토 기준으로 확대
const FOCUS = { USA: [-125, 24, -66, 50], FRA: [-5, 41.3, 9.6, 51.2], RUS: [27, 42, 180, 74], ATA: [-29, -80, 329, -62], NZL: [166, -47.5, 179, -34] }

function shape(f) {
  const d = path(f); if (!d) return null
  const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates
  const parts = polys.map(coordinates => { const p = { type: 'Polygon', coordinates }; return { p, a: geoArea(p) } }).sort((a, b) => b.a - a.a)
  const big = parts.filter(x => x.a >= parts[0].a * 0.15)
  const main = path.bounds({ type: 'MultiPolygon', coordinates: big.map(x => x.p.coordinates) })
  return { ...f.properties, f, path: new Path2D(d), box: path.bounds(f), main, center: path.centroid(parts[0].p) }
}

// 원본이 날짜변경선(±180도)에서 잘려 생긴 세로선은 그리지 않는다
function lines(t, o) {
  const cut = p => Math.abs(p[0]) > 179.98, out = []
  for (const l of mesh(t, o).coordinates) {
    let run = [l[0]]
    for (let i = 1; i < l.length; i++) { if (cut(l[i]) && cut(l[i - 1])) { if (run.length > 1) out.push(run); run = [] } run.push(l[i]) }
    if (run.length > 1) out.push(run)
  }
  return new Path2D(path({ type: 'MultiLineString', coordinates: out }) || '')
}

export const geo = { countries: [], byId: new Map(), borders: null, regions: new Map(), regionById: new Map(), cities: [], cityXY: null }

export async function loadCountries() {
  const t = await load('countries.json')
  geo.countries = feature(t, t.objects.c).features.map(shape).filter(Boolean)
  for (const c of geo.countries) {
    const b = FOCUS[c.id]
    if (b) { const p = project(b[0], b[3]), q = project(b[2], b[1]); c.main = [p, q] }
    geo.byId.set(c.id, c)
  }
  geo.borders = lines(t, t.objects.c)
}

const pending = new Map()
export function loadRegions(a3) {
  if (!geo.byId.has(a3)) return Promise.resolve(null)
  if (!pending.has(a3)) pending.set(a3, load(`admin1/${a3}.json`).then(t => {
    const list = feature(t, t.objects.r).features.map(shape).filter(Boolean)
    const r = { list, borders: lines(t, t.objects.r) }
    list.forEach(x => { x.a3 = a3; geo.regionById.set(x.id, x) })
    geo.regions.set(a3, r); return r
  }).catch(e => { setTimeout(() => pending.delete(a3), 5000); throw e }))   // 실패하면 잠시 뒤 다시 시도
  return pending.get(a3)
}

let cityLoad
export const loadCities = () => cityLoad ||= load('cities.json').then(({ a3, a1, c }) => {
  geo.cities = c.map(([ko, en, lon, lat, pop, i, j, alias]) => ({ name: ko || en, ko, en, lon, lat, pop, a3: a3[i], a1: a1[j] || null,
    key: (ko + '|' + alias + '|' + en + '|' + plain(en)).toLowerCase() }))
  geo.cityXY = new Float32Array(c.length * 2)
  geo.cities.forEach((x, i) => geo.cityXY.set(project(x.lon, x.lat), i * 2))
}).catch(e => { cityLoad = null; throw e })

const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export function searchCities(q, max = 12) {
  q = q.trim().toLowerCase(); if (!q) return []
  const starts = [], has = []
  for (const c of geo.cities) {              // 인구순으로 정렬돼 있음
    const i = c.key.indexOf(q); if (i < 0) continue
    if (i === 0 || c.key[i - 1] === '|') starts.push(c); else has.push(c)
    if (starts.length >= 60) break
  }
  const exact = c => c.name.toLowerCase() === q || c.en.toLowerCase() === q
  return [...starts.filter(exact), ...starts.filter(c => !exact(c)), ...has].slice(0, max)
}
// 일본어 등 한글 이름이 없는 곳을 위해 나라 이름으로도 찾는다
export const searchCountryCities = (q, max = 8) => {
  q = q.trim(); const c = q.length > 1 && geo.countries.find(c => c.name === q || c.en.toLowerCase() === q.toLowerCase())
  return c ? geo.cities.filter(x => x.a3 === c.id).slice(0, max) : []
}

const probe = document.createElement('canvas').getContext('2d')
export const hit = (list, x, y) => list.find(c => x >= c.box[0][0] && x <= c.box[1][0] && y >= c.box[0][1] && y <= c.box[1][1] && probe.isPointInPath(c.path, x, y))

export async function locate(lon, lat) {
  const [x, y] = project(lon, lat)
  let c = hit(geo.countries, x, y)
  if (!c && geo.cities.length) {             // 해안을 살짝 벗어나 눌렀다면 가까운 도시의 나라로
    let best = 1.2, near = null
    for (const t of geo.cities) { const d = Math.hypot((t.lon - lon) * Math.cos(lat * Math.PI / 180), t.lat - lat); if (d < best) { best = d; near = t } }
    if (near) return { a3: near.a3, a1: near.a1 }
  }
  if (!c) return { a3: null, a1: null }
  const r = await loadRegions(c.id)
  const f = r.list.find(x => geoContains(x.f, [lon, lat]))
  return { a3: c.id, a1: f?.id || null }
}
export const placeName = s => [geo.regionById.get(s.a1)?.name, geo.byId.get(s.a3)?.name].filter(Boolean).join(', ')

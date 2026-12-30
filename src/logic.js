// 화면과 무관한 계산들 (tests/logic.test.js에서 검사)
export const W = 1024            // 세계 지도 한 바퀴의 너비(기준 좌표)
const R = W / (2 * Math.PI)
export const LON0 = -30          // 지도의 왼쪽 끝. 대서양에서 잘라 태평양이 가운데 오게 한다
const mod = (n, m) => ((n % m) + m) % m

export const project = (lon, lat) => {
  const phi = Math.max(-85, Math.min(85, lat)) * Math.PI / 180
  return [mod(lon - LON0, 360) / 360 * W, W / 2 - R * Math.log(Math.tan(Math.PI / 4 + phi / 2))]
}
export const unproject = (x, y) => [
  mod(mod(x, W) / W * 360 + LON0 + 180, 360) - 180,
  (2 * Math.atan(Math.exp((W / 2 - y) / R)) - Math.PI / 2) * 180 / Math.PI,
]

export const liveTrips = trips => trips.filter(t => !t.deleted)

export const cityKey = s => s.custom ? `x:${s.name}:${s.lon.toFixed(2)}:${s.lat.toFixed(2)}` : `${s.lon},${s.lat}`

// 나라·시도·도시별 방문 횟수. 한 여행에서 여러 번 들러도 한 번으로 센다
export function countVisits(trips) {
  const out = { country: new Map(), region: new Map(), city: new Map() }
  for (const t of liveTrips(trips)) {
    const seen = { country: new Set(), region: new Set(), city: new Set() }
    for (const s of t.stops) {
      if (s.a3) seen.country.add(s.a3)
      if (s.a1) seen.region.add(s.a1)
      seen.city.add(cityKey(s))
    }
    for (const k in seen) for (const id of seen[k]) out[k].set(id, (out[k].get(id) || 0) + 1)
  }
  return out
}

// 도시를 잇는 선. 날짜변경선을 넘을 때는 가까운 쪽으로 돌아간다 (x가 0..W를 벗어날 수 있음)
export function routePoints(stops) {
  let prev = null
  return stops.map(s => {
    let [x, y] = project(s.lon, s.lat)
    if (prev != null) x += Math.round((prev - x) / W) * W
    prev = x
    return [x, y]
  })
}
export function arc([x1, y1], [x2, y2], bend = 0.16) {
  const dx = x2 - x1, dy = y2 - y1, s = dx >= 0 ? 1 : -1
  return [(x1 + x2) / 2 + dy * bend * s, (y1 + y2) / 2 - dx * bend * s]
}
export const onArc = (a, c, b, t) => [0, 1].map(i => (1 - t) ** 2 * a[i] + 2 * (1 - t) * t * c[i] + t * t * b[i])

// 두 기기의 기록 합치기: 여행마다 나중에 고친 쪽이 남는다
export function mergeTrips(mine, theirs) {
  const map = new Map(mine.map(t => [t.id, t]))
  for (const t of theirs) { const m = map.get(t.id); if (!m || t.updatedAt > m.updatedAt) map.set(t.id, t) }
  return [...map.values()]
}

const d = s => { const [y, m, dd] = s.split('-').map(Number); return { y, m, d: dd } }
export function formatDates(start, end) {
  if (!start) return '날짜 없음'
  const a = d(start), full = x => `${x.y}년 ${x.m}월 ${x.d}일`
  if (!end || end === start) return full(a)
  const b = d(end)
  if (a.y !== b.y) return `${full(a)} ~ ${full(b)}`
  return `${full(a)} ~ ${a.m === b.m ? '' : b.m + '월 '}${b.d}일`
}
export const byDateDesc = (a, b) => (b.start || '').localeCompare(a.start || '') || b.updatedAt - a.updatedAt
export const peopleOf = trips => [...new Set(liveTrips(trips).flatMap(t => t.people))].sort((a, b) => a.localeCompare(b, 'ko'))
export const defaultTitle = stops => [...new Set(stops.map(s => s.name))].slice(0, 2).join(', ') + ' 여행'

export function newId() {
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128
  const s = [...b].map(x => x.toString(16).padStart(2, '0')).join('')
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`
}

import test from 'node:test'
import assert from 'node:assert/strict'
import { project, unproject, countVisits, routePoints, mergeTrips, formatDates, W } from '../src/logic.js'

const seoul = { name: '서울', a3: 'KOR', a1: 'K1', lon: 127, lat: 37.57 }, ny = { name: '뉴욕', a3: 'USA', a1: 'NY', lon: -74, lat: 40.7 }
const paris = { name: '파리', a3: 'FRA', a1: 'P', lon: 2.35, lat: 48.85 }

test('좌표를 바꿨다 되돌리면 같다', () => {
  for (const p of [[127, 37.5], [-74, 40.7], [-29.9, 10], [179.9, -45], [-179.9, 60]]) {
    const q = unproject(...project(...p)); assert.ok(Math.abs(q[0] - p[0]) < 1e-6 && Math.abs(q[1] - p[1]) < 1e-6)
  }
})
test('한 여행에서 두 번 들러도 한 번, 삭제한 여행은 빼고 센다', () => {
  const v = countVisits([{ stops: [seoul, ny, seoul] }, { stops: [seoul] }, { deleted: true, stops: [paris] }])
  assert.equal(v.country.get('KOR'), 2); assert.equal(v.city.size, 2); assert.equal(v.country.has('FRA'), false)
})
test('경로는 항상 가까운 쪽으로 간다', () => {
  const [a, b] = routePoints([seoul, ny]); assert.ok(b[0] > a[0] && b[0] - a[0] < W / 2)
  const [c, e] = routePoints([paris, ny]); assert.ok(e[0] < c[0] && c[0] - e[0] < W / 2)
})
test('합칠 때 나중에 고친 쪽이 남는다', () => {
  const r = mergeTrips([{ id: 'a', updatedAt: 5 }, { id: 'b', updatedAt: 1 }], [{ id: 'a', updatedAt: 3 }, { id: 'b', updatedAt: 2, deleted: true }, { id: 'c', updatedAt: 1 }])
  assert.deepEqual(r.map(t => t.id + t.updatedAt), ['a5', 'b2', 'c1'])
})
test('날짜 표시', () => {
  assert.equal(formatDates('2026-04-03', '2026-04-08'), '2026년 4월 3일 ~ 8일')
  assert.equal(formatDates('2026-12-30', '2027-01-02'), '2026년 12월 30일 ~ 2027년 1월 2일')
  assert.equal(formatDates('', ''), '날짜 없음')
})

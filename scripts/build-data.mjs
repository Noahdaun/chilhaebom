// data-raw/의 원본(Natural Earth, GeoNames)을 앱용 파일로 줄인다. 실행: npm run data
import fs from 'node:fs'
import { topology } from 'topojson-server'
import { presimplify, simplify, quantile } from 'topojson-simplify'
import { feature, neighbors, mergeArcs, quantize } from 'topojson-client'
import { KO, EXTRA } from './city-names.mjs'
import { geoContains, geoArea, geoBounds } from 'd3-geo'

const read = n => JSON.parse(fs.readFileSync(`data-raw/${n}.geojson`, 'utf8')).features
const OUT = 'public/data'
fs.rmSync(`${OUT}/admin1`, { recursive: true, force: true })
fs.mkdirSync(`${OUT}/admin1`, { recursive: true })

const NAME = {
  CHN: '중국', TWN: '대만', KOR: '대한민국', PRK: '북한', USA: '미국', HKG: '홍콩', MAC: '마카오',
  COD: '콩고민주공화국', COG: '콩고공화국', MKD: '북마케도니아', PSX: '팔레스타인', CZE: '체코',
  FSM: '미크로네시아', ATF: '프랑스령 남방 및 남극', NLD: '네덜란드', DNK: '덴마크', IRL: '아일랜드', AUS: '호주', TUR: '튀르키예', VAT: '바티칸',
}
const COLORS = 8   // src/map.js의 CRAYONS 개수
const r3 = n => Math.round(n * 1000) / 1000

/* 나라 */
const rawCountries = read('countries')
const countries = rawCountries.map(f => {
  const p = f.properties
  return { type: 'Feature', geometry: f.geometry, properties: {
    id: p.ADM0_A3, name: NAME[p.ADM0_A3] || p.NAME_KO || p.NAME, en: p.NAME, cont: p.CONTINENT,
    iso2: p.ISO_A2_EH } }
})
let topo = topology({ c: { type: 'FeatureCollection', features: countries } }, 1e5)
// 이웃한 나라끼리 다른 색이 되도록 배정
const gs = topo.objects.c.geometries, nb = neighbors(gs)
const use = new Array(COLORS).fill(0)
gs.map((g, i) => i).sort((a, b) => nb[b].length - nb[a].length).forEach(i => {
  const taken = new Set(nb[i].map(j => gs[j].properties.color))
  const free = [...use.keys()].filter(c => !taken.has(c)).sort((a, b) => use[a] - use[b])
  gs[i].properties.color = free[0] ?? 0; use[free[0] ?? 0]++
})
fs.writeFileSync(`${OUT}/countries.json`, JSON.stringify(topo))
// 같은 코드를 쓰는 속령(예: 호주령 섬)보다 큰 본토가 우선
const byIso = new Map([...countries].sort((a, b) => geoArea(a) - geoArea(b)).map(f => [f.properties.iso2, f.properties.id]))

/* 시·도: 너무 잘게 나뉜 나라는 광역 단위로 묶는다 */
const groupKey = { FRA: p => p.region, ITA: p => p.region, ESP: p => p.region, GBR: p => p.geonunit }
const GROUP_KO = {
  'Auvergne-Rhône-Alpes': '오베르뉴론알프', 'Bourgogne-Franche-Comté': '부르고뉴프랑슈콩테', Bretagne: '브르타뉴',
  'Centre-Val de Loire': '상트르발드루아르', Corse: '코르시카', 'Grand Est': '그랑테스트', 'Hauts-de-France': '오드프랑스',
  'Île-de-France': '일드프랑스', Normandie: '노르망디', 'Nouvelle-Aquitaine': '누벨아키텐', Occitanie: '옥시타니',
  'Pays de la Loire': '페이드라루아르', "Provence-Alpes-Côte-d'Azur": '프로방스알프코트다쥐르',
  'Guyane française': '프랑스령 기아나', Guadeloupe: '과들루프', Martinique: '마르티니크', Mayotte: '마요트', 'La Réunion': '레위니옹', Réunion: '레위니옹',
  Abruzzo: '아브루초', Apulia: '풀리아', Basilicata: '바실리카타', Calabria: '칼라브리아', Campania: '캄파니아',
  'Emilia-Romagna': '에밀리아로마냐', 'Friuli-Venezia Giulia': '프리울리베네치아줄리아', Lazio: '라치오', Liguria: '리구리아',
  Lombardia: '롬바르디아', Marche: '마르케', Molise: '몰리세', Piemonte: '피에몬테', Sardegna: '사르데냐', Sicily: '시칠리아',
  Toscana: '토스카나', 'Trentino-Alto Adige': '트렌티노알토아디제', Umbria: '움브리아', "Valle d'Aosta": '발레다오스타', Veneto: '베네토',
  Andalucía: '안달루시아', Aragón: '아라곤', Asturias: '아스투리아스', 'Canary Is.': '카나리아 제도', Cantabria: '칸타브리아',
  'Castilla-La Mancha': '카스티야라만차', 'Castilla y León': '카스티야이레온', Cataluña: '카탈루냐', Ceuta: '세우타',
  Extremadura: '에스트레마두라', 'Foral de Navarra': '나바라', Galicia: '갈리시아', 'Islas Baleares': '발레아레스 제도',
  'La Rioja': '라리오하', Madrid: '마드리드', Melilla: '멜리야', Murcia: '무르시아', 'País Vasco': '바스크', Valenciana: '발렌시아',
  England: '잉글랜드', Scotland: '스코틀랜드', Wales: '웨일스', 'Northern Ireland': '북아일랜드',
}
const ids = new Set(countries.map(f => f.properties.id))
const groups = new Map()
for (const f of read('admin1')) {
  const a3 = f.properties.adm0_a3
  if (!ids.has(a3)) continue
  if (!groups.has(a3)) groups.set(a3, [])
  groups.get(a3).push(f)
}
const regions = {}   // a3 -> feature[]
let total = 0, biggest = []
for (const [a3, fs_] of groups) {
  const key = groupKey[a3]
  const feats = fs_.map(f => ({ type: 'Feature', geometry: f.geometry, properties: {
    id: f.properties.adm1_code, name: f.properties.name_ko || f.properties.name || '이름 없는 지역', g: key?.(f.properties) } }))
  let t = presimplify(topology({ r: { type: 'FeatureCollection', features: feats } }, 1e6))
  // 큰 나라는 더 많이, 작은 나라는 거의 그대로
  t = simplify(t, Math.min(1.5e-4, quantile(t, 0.5)))
  if (key) {
    const m = new Map()
    for (const g of t.objects.r.geometries) { const k = g.properties.g || g.properties.name; m.has(k) ? m.get(k).push(g) : m.set(k, [g]) }
    t.objects.r.geometries = [...m].map(([k, list]) => {
      if (!GROUP_KO[k]) console.warn('번역 없음', a3, k)
      return { ...mergeArcs(t, list), properties: { id: `${a3}:${k}`, name: GROUP_KO[k] || k } }
    })
  } else t.objects.r.geometries.forEach(g => delete g.properties.g)
  t = quantize(t, JSON.stringify(t).length > 4e5 ? 3e4 : 2e5)   // 작은 섬이 뭉개지지 않게
  regions[a3] = feature(t, t.objects.r).features.filter(f => f.geometry)
  const s = JSON.stringify(t); total += s.length; biggest.push([a3, s.length])
  fs.writeFileSync(`${OUT}/admin1/${a3}.json`, s)
}
biggest.sort((a, b) => b[1] - a[1])

/* 도시 */
const index = Object.entries(regions).flatMap(([a3, l]) => l.map(f => ({ a3, f, b: geoBounds(f) })))
const inB = (b, x, y) => y >= b[0][1] - .3 && y <= b[1][1] + .3 && (b[0][0] <= b[1][0] ? x >= b[0][0] - .3 && x <= b[1][0] + .3 : x >= b[0][0] || x <= b[1][0])
const perA3 = Map.groupBy(index, e => e.a3)
const dist = (f, x, y) => { let m = 1e9; const w = c => typeof c[0] === 'number' ? (m = Math.min(m, (c[0] - x) ** 2 + (c[1] - y) ** 2)) : c.forEach(w); w(f.geometry.coordinates); return m }
const locate = (a3, x, y) => {
  const near = (perA3.get(a3) || (a3 ? [] : index)).filter(e => inB(e.b, x, y))
  const hit = near.find(e => geoContains(e.f, [x, y])); if (hit) return hit
  return near.map(e => [dist(e.f, x, y), e]).sort((a, b) => a[0] - b[0])[0]?.[1]   // 해안 도시는 가장 가까운 곳으로
}
const a1List = [], a1Idx = new Map(), a3List = [], a3Idx = new Map()
const idx = (l, m, v) => { if (!m.has(v)) { m.set(v, l.length); l.push(v) } return m.get(v) }
const cities = [], used = new Set(), x_ = c => +c[5]
for (const line of fs.readFileSync('data-raw/geonames/cities5000.txt', 'utf8').split('\n')) {
  const c = line.split('\t'); if (c.length < 15 || ['PPLX', 'PPLH', 'PPLQ', 'PPLW'].includes(c[7])) continue
  const y = +c[4], x = +c[5]
  let a3 = byIso.get(c[8]); const e = locate(a3, x, y); a3 = a3 || e?.a3; if (!a3) continue
  let ko = c[3].split(',').filter(s => /^[가-힣][가-힣 ]*$/.test(s))
  ko = ko.map(s => s.replace(/ (시|주|구)$/, ''))
  if (a3 === 'KOR') ko = ko.map(s => s.length > 2 ? s.replace(/(특별자치시|특별시|광역시|시)$/, '') : s)
  ko = [...new Set(ko)].sort((a, b) => a.length - b.length)
  const fix = KO[c[1] + '|' + a3]
  if (fix && !used.has(c[1] + '|' + a3)) { used.add(c[1] + '|' + a3); ko = [fix, ...ko.filter(s => s !== fix)] }
  if (EXTRA.some(x => x[4] === a3 && (x[2] - x_(c)) ** 2 + (x[3] - y) ** 2 < 1e-3 && ko.some(k => x[0].startsWith(k)))) continue
  cities.push([ko[0] || '', c[1], r3(x), r3(y), +c[14], idx(a3List, a3Idx, a3), e ? idx(a1List, a1Idx, e.f.properties.id) : -1, ko.slice(1, 4).join('|')])
}
for (const [ko, en, x, y, a3] of EXTRA) cities.push([ko, en, x, y, 4000, idx(a3List, a3Idx, a3), idx(a1List, a1Idx, locate(a3, x, y)?.f.properties.id), ''])
console.log('보완 목록 중 못 찾은 도시', Object.keys(KO).filter(k => !used.has(k)).join(', '))
cities.sort((a, b) => b[4] - a[4])
fs.writeFileSync(`${OUT}/cities.json`, JSON.stringify({ a3: a3List, a1: a1List, c: cities }))

const kb = n => Math.round(n / 1024) + 'KB'
console.log('나라', gs.length, kb(fs.statSync(`${OUT}/countries.json`).size), '| 시·도 합계', kb(total), biggest.slice(0, 6).map(([a, s]) => a + ' ' + kb(s)).join(', '))
console.log('도시', cities.length, '한글', cities.filter(c => c[0]).length, '지역없음', cities.filter(c => c[6] < 0).length, kb(fs.statSync(`${OUT}/cities.json`).size))
console.log('뒤집힌 도형', countries.filter(f => geoArea(f) > 6.3).map(f => f.properties.id), index.filter(e => geoArea(e.f) > 6.3).map(e => e.f.properties.id))
console.log('나라별 시도 수', Object.fromEntries(['KOR', 'JPN', 'FRA', 'ITA', 'ESP', 'GBR', 'USA'].map(k => [k, regions[k].length])))
console.log('확인', ['서울', '도쿄', '교토', '파리', '뉴욕', '로마', '방콕', '다낭', '제주', '경주', '런던', '시드니', '빈', '인터라켄'].map(n => { const c = cities.find(c => c[0] === n); return n + ':' + (c ? c[1] + '/' + a3List[c[5]] + '/' + (index.find(e => e.f.properties.id === a1List[c[6]])?.f.properties.name) : '없음') }).join('  '))
console.log('시도 없는 나라', countries.filter(f => !regions[f.properties.id]).map(f => f.properties.id).join())

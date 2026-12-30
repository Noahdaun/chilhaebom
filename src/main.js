import './style.css'
import { $, h, toast, confirmBox } from './ui.js'
import { geo, loadCountries, loadCities, loadRegions, searchCities, searchCountryCities, locate, placeName } from './geo.js'
import { createMap, ROUTES } from './map.js'
import { liveTrips, cityKey, formatDates, byDateDesc, peopleOf, defaultTitle, newId, mergeTrips } from './logic.js'
import * as store from './store.js'
import * as cloud from './sync.js'

let trips = [], view = null, focus = { a3: null, a1: null }, filter = null
const panel = $('#panel'), wide = () => innerWidth >= 760
const color = t => `--c:${ROUTES[t.color % ROUTES.length]}`
const find = id => trips.find(t => t.id === id && !t.deleted)
const fail = e => { console.error(e); toast(e?.message || '문제가 생겼어요. 다시 시도해 주세요.') }

const map = createMap($('#map'), {
  focus: f => { focus = f; crumbs() },
  trip: id => leave(() => showTrip(id)),
  city: c => leave(() => showPlace('city', c)),
})

/* ── 저장 ── */
async function save(list, painted) {
  for (const t of list) t.updatedAt = Math.max(Date.now(), (t.updatedAt || 0) + 1)
  await store.putTrips(list)
  const m = new Map(trips.map(t => [t.id, t])); list.forEach(t => m.set(t.id, t)); trips = [...m.values()]
  refresh(painted); later()
}
// 입력 중에 동기화가 끼어들어도 최신 기록 위에 고친다
const change = (id, fn) => { const t = find(id); if (!t) return Promise.resolve(); const c = structuredClone(t); fn(c); return save([c]) }
function refresh(painted) { map.setTrips(trips, painted); stats(); crumbs() }
function stats() {
  const v = map.visits()
  $('#stats').textContent = v.city.size ? `${v.country.size}개국, ${v.city.size}개 도시` : '아직 하얀 지도예요'
}
async function dropPhotos(ids) {
  if (!ids.length) return
  await store.deletePhotos(ids); ids.forEach(id => { URL.revokeObjectURL(urls.get(id)); urls.delete(id) })
  if (cloud.configured) await store.setMeta('trash', [...(await store.getMeta('trash') || []), ...ids])
}

/* ── 동기화 ── */
let syncing = null, again = false, wait, status = ''
const later = () => { if (cloud.configured) { clearTimeout(wait); wait = setTimeout(syncNow, 2500) } }
async function syncNow() {
  if (syncing) { again = true; return syncing }
  return syncing = (async () => {
    try {
      const r = await cloud.sync(() => trips)
      if (r) {
        const before = JSON.stringify(trips.map(t => [t.id, t.updatedAt]).sort())
        trips = mergeTrips(trips, r.trips); await store.putTrips(trips)
        if (JSON.stringify(trips.map(t => [t.id, t.updatedAt]).sort()) !== before) { refresh(); if (!panel.contains(document.activeElement) || document.activeElement === panel) reopen() }
        status = `${new Date().toLocaleTimeString('ko', { hour: 'numeric', minute: '2-digit' })}에 맞췄어요` + (r.missing ? `. 아직 받지 못한 사진 ${r.missing}장` : '')
      }
    } catch (e) { console.error(e); status = navigator.onLine ? `맞추지 못했어요: ${e.message}` : '인터넷에 연결되면 다시 맞출게요' }
    finally { syncing = null; const s = $('#sync-status'); if (s) s.textContent = status; if (again) { again = false; later() } }
  })()
}

/* ── 패널 ── */
function open(v, title, body, foot, tall) {
  view = v; panel.className = tall ? 'tall' : ''
  panel.replaceChildren(h('div.top', {}, h('h2', {}, title), h('button.x', { 'aria-label': '닫기', onclick: () => leave(close) }, '×')), h('div.body', {}, body), foot ? h('div.foot', {}, foot) : '')
  panel.hidden = false; document.body.classList.add('open')
  map.setInset(wide() ? { right: 410 } : { bottom: tall ? 0 : innerHeight * .6 })
}
function close() { view = null; panel.hidden = true; panel.replaceChildren(); document.body.classList.remove('open'); map.setInset({}); map.showTrip(null) }
function reopen() { if (view?.type === 'trip') find(view.id) ? showTrip(view.id, false) : close(); else if (view?.type === 'list') showList(); else if (view?.type === 'place') showPlace(...view.args) }
async function leave(next) {
  if (view?.type === 'edit' && view.dirty() && !await confirmBox('작성 중인 여행이 있어요', '지금 나가면 입력한 내용이 사라져요.', '나가기')) return
  panel.contains(document.activeElement) && document.activeElement.blur()      // 쓰던 메모 저장
  next()
}

function tripRow(t) {
  return h('button.trip', { style: color(t), onclick: () => showTrip(t.id) }, h('span', {}, h('b', {}, t.title), h('small', {}, formatDates(t.start, t.end)), h('small', {}, t.stops.map(s => s.name).join(', '))))
}
function showList() {
  map.showTrip(null)
  const all = liveTrips(trips).sort(byDateDesc), people = peopleOf(trips); if (!people.includes(filter)) filter = null
  const body = []
  if (!all.length) body.push(h('div.empty', {}, h('h3', {}, '첫 여행을 칠해 볼까요?'), h('p.hint', {}, '다녀온 도시를 고르면 지도에 색이 채워져요.'), h('button.btn.main', { onclick: () => edit() }, '여행 추가')))
  if (people.length) body.push(h('div.tags', { role: 'group', 'aria-label': '함께 간 사람으로 골라 보기' }, [null, ...people].map(p => h('button.tag', { 'aria-pressed': String(filter === p), onclick: () => { filter = p; showList() } }, p || '모두'))))
  let year
  for (const t of all.filter(t => !filter || t.people.includes(filter))) {
    const y = t.start ? t.start.slice(0, 4) + '년' : '날짜 없음'
    if (y !== year) body.push(h('h3.year', {}, year = y)); body.push(tripRow(t))
  }
  open({ type: 'list' }, '여행 목록', body, all.length ? [h('button.btn.main', { onclick: () => edit() }, '여행 추가')] : null)
}

async function showPlace(kind, p) {
  const test = kind === 'city' ? s => cityKey(s) === cityKey(p) : kind === 'region' ? s => s.a1 === p.id : s => s.a3 === p.id
  const list = liveTrips(trips).filter(t => t.stops.some(test)).sort(byDateDesc)
  if (kind === 'city' && p.a3) await loadRegions(p.a3).catch(() => {})
  map.showTrip(null)
  open({ type: 'place', args: [kind, p] }, p.name, [
    kind === 'city' && h('p.hint', {}, placeName(p)),
    h('p', {}, list.length ? `${list.length}번 다녀왔어요.` : '아직 안 가본 곳이에요.'), list.map(tripRow)],
    kind === 'city' ? [h('button.btn.main', { onclick: () => edit(null, p) }, '이 도시로 여행 추가')] : null)
}

/* ── 여행 일기 ── */
const urls = new Map()
async function photoUrl(id) { if (!urls.has(id)) { const p = await store.getPhoto(id); if (p) urls.set(id, URL.createObjectURL(p.blob)) } return urls.get(id) }
function memo(value, label, onsave) {
  let last = value || '', timer
  const el = h('textarea.memo', { 'aria-label': label, placeholder: label, value: last })
  const go = () => { clearTimeout(timer); if (el.value !== last) { last = el.value; onsave(last).catch(fail) } }
  el.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(go, 900) }); el.addEventListener('blur', go); return el
}
function photoGrid(tripId, stop) {
  const box = h('div.photos')
  const thumb = id => { const img = h('img', { alt: `${stop.name} 사진`, loading: 'lazy' }), b = h('button', { 'aria-label': `${stop.name} 사진 크게 보기`, onclick: () => viewPhoto(tripId, stop.id, id, b) }, img); photoUrl(id).then(u => { u ? img.src = u : b.replaceChildren('아직 없음') }).catch(fail); return b }
  const input = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true })
  const plus = h('button.plus', { onclick: () => input.click() }, '+ 사진')
  input.addEventListener('change', async () => {
    const files = [...input.files]; input.value = ''; plus.disabled = true
    for (const [i, f] of files.entries()) {
      plus.textContent = `${i + 1}/${files.length}`
      try {
        const id = newId(); await store.putPhoto({ id, blob: await store.shrink(f), uploaded: false })
        await change(tripId, t => t.stops.find(s => s.id === stop.id)?.photos.push(id)); plus.before(thumb(id))
      } catch (e) { fail(e?.name === 'QuotaExceededError' ? new Error('이 기기의 저장 공간이 부족해요.') : e) }
    }
    plus.disabled = false; plus.textContent = '+ 사진'
  })
  box.append(...stop.photos.map(thumb), plus, input); return box
}
async function viewPhoto(tripId, stopId, id, thumb) {
  const u = await photoUrl(id); if (!u) return toast('사진이 아직 이 기기에 없어요.')
  const d = $('#dialog'); d.className = 'photo'
  d.replaceChildren(h('img', { src: u, alt: '' }), h('div.row', {}, h('button', { onclick: async () => {
    d.close(); if (!await confirmBox('이 사진을 지울까요?', '지운 사진은 되돌릴 수 없어요.', '사진 지우기')) return
    await change(tripId, t => { const s = t.stops.find(s => s.id === stopId); if (s) s.photos = s.photos.filter(x => x !== id) }); await dropPhotos([id]); thumb.remove()
  } }, '지우기'), h('button', { onclick: () => d.close() }, '닫기'))); d.showModal()
}
async function showTrip(id, move = true) {
  const t = find(id); if (!t) return
  await Promise.all([...new Set(t.stops.map(s => s.a3))].map(a => loadRegions(a).catch(() => {})))
  open({ type: 'trip', id }, t.title, h('div', { style: color(t) },
    h('p.hint', {}, formatDates(t.start, t.end) + (t.people.length ? `, ${t.people.join('·')}와(과) 함께` : '')),
    memo(t.note, '이 여행은 어땠나요?', v => change(id, t => { t.note = v })), h('div', { style: 'height:24px' }),
    t.stops.map((s, i) => h('section.day', {}, h('span.no', {}, i + 1), h('h3', {}, h('button', { title: '지도에서 보기', onclick: () => map.showCity(s) }, s.name)), h('span.hint', {}, placeName(s)),
      memo(s.note, `${s.name}에서 있었던 일`, v => change(id, t => { const x = t.stops.find(x => x.id === s.id); if (x) x.note = v })), photoGrid(id, s)))),
    [h('button.btn', { onclick: () => leave(() => edit(find(id))) }, '여행 고치기'), h('button.link.danger', { style: 'margin-left:auto', onclick: () => remove(id) }, '여행 삭제')])
  map.showTrip(id, move)
}
async function remove(id) {
  const t = find(id), n = t.stops.flatMap(s => s.photos).length
  if (!await confirmBox(`'${t.title}'을(를) 삭제할까요?`, n ? `메모와 사진 ${n}장도 함께 사라지고, 되돌릴 수 없어요.` : '메모도 함께 사라지고, 되돌릴 수 없어요.', '여행 삭제')) return
  try { close(); await save([{ id, deleted: true, stops: [], people: [], updatedAt: t.updatedAt }]); await dropPhotos(t.stops.flatMap(s => s.photos)); toast('여행을 삭제했어요') } catch (e) { fail(e) }
}

/* ── 여행 추가·고치기 ── */
const toStop = c => ({ id: newId(), name: c.name, lon: c.lon, lat: c.lat, a3: c.a3, a1: c.a1, ...(c.custom ? { custom: true } : {}), note: '', photos: [] })
function edit(old, first) {
  const d = old ? structuredClone(old) : { id: newId(), title: '', start: '', end: '', people: [], note: '', stops: first ? [toStop(first)] : [], color: trips.length }
  const start0 = JSON.stringify(d.stops.map(s => s.id)) + d.people
  const title = h('input', { id: 'f-title', value: d.title, placeholder: '비워 두면 도시 이름으로 지어요', maxlength: 60 })
  const from = h('input', { id: 'f-from', type: 'date', value: d.start }), to = h('input', { id: 'f-to', type: 'date', value: d.end })
  from.addEventListener('change', () => { if (to.value < from.value) to.value = from.value })
  const search = h('input', { id: 'f-city', type: 'search', placeholder: '도시 이름 (예: 교토, Kyoto)', autocomplete: 'off' })
  const results = h('div.results', { hidden: true }), stops = h('ol.stops'), error = h('p.error', { role: 'alert', hidden: true })
  const tags = h('div.tags'), who = h('input', { id: 'f-who', placeholder: '이름을 적고 Enter', list: 'who-list', maxlength: 20 })

  const draw = () => {
    stops.replaceChildren(...d.stops.map((s, i) => {
      const move = n => { d.stops.splice(i, 1); d.stops.splice(i + n, 0, s); draw() }
      return h('li', { style: color(d) }, h('span.no', {}, i + 1), h('div', {}, s.name, h('small', {}, placeName(s))),
        h('button', { 'aria-label': `${s.name} 위로`, disabled: !i, onclick: () => move(-1) }, '↑'), h('button', { 'aria-label': `${s.name} 아래로`, disabled: i === d.stops.length - 1, onclick: () => move(1) }, '↓'),
        h('button', { 'aria-label': `${s.name} 빼기`, onclick: async () => {
          if ((s.note || s.photos.length) && !await confirmBox(`${s.name}을(를) 뺄까요?`, '저장하면 이 도시의 메모와 사진도 사라져요.', '빼기')) return
          d.stops = d.stops.filter(x => x !== s); draw() } }, '×'))
    }))
    tags.replaceChildren(...d.people.map(p => h('button.tag', { 'aria-label': `${p} 빼기`, onclick: () => { d.people = d.people.filter(x => x !== p); draw() } }, p + ' ×')))
  }
  const add = c => {
    if (d.stops.length && cityKey(d.stops.at(-1)) === cityKey(c)) return toast('바로 앞에 고른 도시와 같아요')
    d.stops.push(toStop(c)); error.hidden = true; draw(); loadRegions(c.a3).then(draw, () => {})
  }
  const query = async () => {
    const q = search.value
    if (!q.trim()) { results.hidden = true; return }
    try { await loadCities() } catch (e) { return fail(e) }
    if (search.value !== q) return
    const seen = new Set(), list = [...searchCountryCities(q), ...searchCities(q)].filter(c => !seen.has(c) && seen.add(c))
    results.replaceChildren(...list.map(c => h('button', { type: 'button', onclick: () => { add(c); search.value = ''; results.hidden = true; search.focus() } }, h('b', {}, c.name), h('span', {}, [c.ko && c.en, geo.byId.get(c.a3)?.name].filter(Boolean).join(', ')))),
      ...(list.length ? [] : [h('p.hint', { style: 'padding:4px 12px' }, '찾는 도시가 없어요. 영어 이름으로 찾거나 지도에서 직접 찍어 주세요.')])); results.hidden = false
  }
  let typing; search.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(query, 120) })
  search.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); results.querySelector('button')?.click() } })
  const addWho = () => { const v = who.value.trim().replace(/,$/, ''); if (v && !d.people.includes(v)) d.people.push(v); who.value = ''; draw() }
  who.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ',') && !e.isComposing) { e.preventDefault(); addWho() } }); who.addEventListener('blur', () => who.value.trim() && addWho())

  const submit = async () => {
    if (who.value.trim()) addWho()
    const bad = !d.stops.length ? '다녀온 도시를 하나 이상 골라 주세요.' : to.value && from.value && to.value < from.value ? '돌아온 날이 떠난 날보다 빨라요.' : !from.value && to.value ? '떠난 날도 골라 주세요.' : ''
    if (bad) { error.textContent = bad; error.hidden = false; error.scrollIntoView({ block: 'center' }); return }
    ok.disabled = true
    try {
      const now = old && find(old.id)
      if (now) { d.note = now.note; for (const s of d.stops) { const x = now.stops.find(x => x.id === s.id); if (x) { s.note = x.note; s.photos = x.photos } } }
      Object.assign(d, { title: title.value.trim() || defaultTitle(d.stops), start: from.value, end: to.value || from.value })
      const kept = new Set(d.stops.flatMap(s => s.photos)), gone = old ? old.stops.flatMap(s => s.photos).filter(p => !kept.has(p)) : []
      await Promise.all([...new Set(d.stops.map(s => s.a3))].map(a => loadRegions(a).catch(() => {})))
      await save([d], d); await dropPhotos(gone); showTrip(d.id); if (!old) toast('지도에 칠했어요')
    } catch (e) { ok.disabled = false; fail(e) }
  }
  const ok = h('button.btn.main', { onclick: submit }, old ? '고친 내용 저장' : '저장하고 칠하기')
  open({ type: 'edit', dirty: () => title.value !== (old?.title || '') || from.value !== (old?.start || '') || JSON.stringify(d.stops.map(s => s.id)) + d.people !== start0 }, old ? '여행 고치기' : '여행 추가', [
    h('label', { for: 'f-city', style: 'margin-top:4px' }, '다녀온 도시 ', h('small', {}, '간 순서대로 골라 주세요')), search, results, stops,
    h('button.link', { onclick: () => pickOnMap(add) }, '지도에서 직접 찍기'), error,
    h('div.two', {}, h('div', {}, h('label', { for: 'f-from' }, '떠난 날'), from), h('div', {}, h('label', { for: 'f-to' }, '돌아온 날'), to)),
    h('label', { for: 'f-title' }, '여행 이름'), title,
    h('label', { for: 'f-who' }, '함께 간 사람'), tags, who, h('datalist', { id: 'who-list' }, peopleOf(trips).map(p => h('option', { value: p }))),
  ], [ok], true)
  draw(); loadCities().then(map.redraw, fail); if (wide()) search.focus()
}
function pickOnMap(add) {
  const bar = $('#pickbar'); panel.hidden = true; document.body.classList.remove('open'); $('#add').hidden = true; map.setInset({})
  const end = () => { map.pick(null); map.setPin(null); bar.hidden = true; $('#add').hidden = false; panel.hidden = false; document.body.classList.add('open'); map.setInset(wide() ? { right: 410 } : {}) }
  const ask = () => { bar.replaceChildren(h('p', {}, '지도를 확대한 뒤 다녀온 곳을 눌러 주세요.'), h('button.btn', { onclick: end }, '취소')); bar.hidden = false }
  ask()
  map.pick(async pos => {
    map.setPin(pos); let at = { a3: null, a1: null }
    try { await loadCities(); at = await locate(pos.lon, pos.lat) } catch (e) { return fail(e) }
    const name = h('input', { 'aria-label': '이곳의 이름', placeholder: '이곳의 이름', maxlength: 40, required: true })
    bar.replaceChildren(h('p', {}, placeName(at) || '바다 위'), h('form', { onsubmit: e => { e.preventDefault(); if (!name.value.trim()) return; end(); add({ ...pos, ...at, name: name.value.trim(), custom: true }) } }, name, h('div.row', {}, h('button.btn', { type: 'button', onclick: end }, '취소'), h('button.btn.main', {}, '이곳 추가'))))
    name.focus()
  })
}

/* ── 설정 ── */
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob) })
async function exportAll() {
  const photos = []; for (const id of liveTrips(trips).flatMap(t => t.stops.flatMap(s => s.photos))) { const p = await store.getPhoto(id); if (p) photos.push({ id, data: await b64(p.blob) }) }
  const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ app: 'chilhaebom', version: 1, trips, photos })], { type: 'application/json' })), download: `칠해봄-백업-${new Date().toLocaleDateString('sv')}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
async function importAll(file) {
  let d; try { d = JSON.parse(await file.text()) } catch { /* 아래에서 안내 */ }
  if (d?.app !== 'chilhaebom' || !Array.isArray(d.trips)) throw new Error('칠해봄 백업 파일이 아니에요.')
  const have = new Set(await store.photoIds())
  for (const p of d.photos || []) if (!have.has(p.id) && String(p.data).startsWith('data:image/')) await store.putPhoto({ id: p.id, blob: await (await fetch(p.data)).blob(), uploaded: false })
  trips = mergeTrips(trips, d.trips); await store.putTrips(trips); refresh(); later(); toast('백업을 불러왔어요')
}
async function showSettings() {
  map.showTrip(null)
  const me = await cloud.user().catch(() => null), body = [h('h3.year', {}, '휴대폰과 PC 맞추기')]
  if (!cloud.configured) body.push(h('p', {}, '지금은 이 기기에만 저장돼요. 온라인 저장소를 연결하면 로그인해서 모든 기기에서 같은 기록을 볼 수 있어요.'))
  else if (me) body.push(h('p', {}, `${me.email}로 로그인했어요.`), h('p.hint', { id: 'sync-status' }, status), h('button.btn', { onclick: syncNow }, '지금 맞추기'), ' ', h('button.link', { onclick: async () => { await (await cloud.client()).auth.signOut(); showSettings() } }, '로그아웃'))
  else {
    const mail = h('input', { id: 's-mail', type: 'email', autocomplete: 'email', required: true }), pw = h('input', { id: 's-pw', type: 'password', autocomplete: 'current-password', minlength: 8, required: true }), msg = h('p.error', { role: 'alert' })
    const go = async () => {
      if (!form.reportValidity()) return; msg.textContent = ''
      const c = await cloud.client(), cred = { email: mail.value.trim(), password: pw.value }, { error } = await c.auth.signInWithPassword(cred)
      if (error) { msg.textContent = /Invalid login/.test(error.message) ? '이메일이나 비밀번호가 맞지 않아요.' : error.message; return }
      await syncNow(); showSettings()
    }
    const form = h('form', { onsubmit: e => { e.preventDefault(); go().catch(fail) } }, h('label', { for: 's-mail' }, '이메일'), mail, h('label', { for: 's-pw' }, '비밀번호'), pw, msg, h('div', { style: 'margin-top:12px;display:flex' }, h('button.btn.main', {}, '로그인')))
    body.push(form)
  }
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => file.files[0] && importAll(file.files[0]).catch(fail).finally(() => { file.value = '' }) })
  body.push(h('h3.year', { style: 'margin-top:32px' }, '백업'), h('p', {}, '여행과 사진을 파일 하나로 보관해요.'), h('div.two', {}, h('button.btn', { onclick: () => exportAll().catch(fail) }, '파일로 저장'), h('button.btn', { onclick: () => file.click() }, '파일 불러오기')), file,
    h('h3.year', { style: 'margin-top:32px' }, '지도 데이터'), h('p.hint', {}, '경계는 Natural Earth, 도시는 GeoNames(CC BY 4.0)의 자료예요. 경계 표시는 자료를 따른 것이며 영유권에 대한 의견이 아니에요.'))
  open({ type: 'settings' }, '설정', body)
}

/* ── 지역 경로 표시 ── */
function crumbs() {
  const el = $('#crumbs'), c = geo.byId.get(focus.a3), r = geo.regionById.get(focus.a1); el.hidden = !c; if (!c) return
  const v = map.visits(), n = r ? v.region.get(r.id) : v.country.get(c.id)
  el.replaceChildren(h('button', { onclick: () => map.setFocus({ a3: null, a1: null }) }, '세계'), h('i', {}, '›'),
    h('button', { 'aria-current': r ? null : 'location', onclick: () => map.setFocus({ a3: c.id, a1: null }) }, c.name), ...(r ? [h('i', {}, '›'), h('button', { 'aria-current': 'location', onclick: () => map.setFocus(focus) }, r.name)] : []),
    ...(n ? [h('button.visits', { onclick: () => leave(() => showPlace(r ? 'region' : 'country', r || c)) }, `${n}번 다녀옴`)] : []))
}

$('#brand').onclick = () => map.setFocus({ a3: null, a1: null })
$('#btn-list').onclick = () => leave(showList)
$('#btn-settings').onclick = () => leave(() => showSettings().catch(fail))
$('#add').onclick = () => edit()
const [zi, zo] = document.querySelectorAll('#zoom button'); zi.onclick = () => map.zoomBy(2); zo.onclick = () => map.zoomBy(.5)
addEventListener('keydown', e => { if (e.key === 'Escape' && view && !$('#dialog').open && $('#pickbar').hidden && !e.isComposing) leave(close) })
addEventListener('beforeunload', e => { if (view?.type === 'edit' && view.dirty()) e.preventDefault() })
addEventListener('online', later); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') later() })

try {
  const [, saved] = await Promise.all([loadCountries(), store.allTrips()])
  trips = saved; refresh(); loadCities().then(map.redraw, fail); later()
  if (trips.length) navigator.storage?.persist?.()
} catch (e) { fail(e) }
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')

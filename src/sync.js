// Supabase 동기화. .env.local에 주소와 공개 키가 없으면 이 기기에만 저장한다.
import { mergeTrips } from './logic.js'
import * as store from './store.js'

const URL_ = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
export const configured = !!(URL_ && KEY)
let sb
export async function client() {
  if (!configured) return null
  return sb ||= (await import('@supabase/supabase-js')).createClient(URL_, KEY)
}
export async function user() { const c = await client(); return c ? (await c.auth.getSession()).data.session?.user || null : null }

const must = ({ data, error }) => { if (error) throw error; return data }
const TABLE = 'chb_trips', BUCKET = 'chb-photos'

// 여행을 서로 맞추고, 빠진 사진을 올리고 내린다. 바뀐 여행 목록을 돌려준다.
export async function sync(getTrips) {
  const c = await client(), me = await user(); if (!me) return null
  const owner = await store.getMeta('owner')
  if (owner && owner !== me.id) throw new Error('이 기기에는 다른 계정의 기록이 있어요. 원래 계정으로 로그인해 주세요.')
  await store.setMeta('owner', me.id)

  const remote = []
  for (let from = 0; ; from += 500) {
    const rows = must(await c.from(TABLE).select('data').order('id').range(from, from + 499)); remote.push(...rows.map(r => r.data)); if (rows.length < 500) break
  }
  const merged = mergeTrips(getTrips(), remote), at = new Map(remote.map(t => [t.id, t.updatedAt]))
  const push = merged.filter(t => !(at.get(t.id) >= t.updatedAt))

  // 사진을 먼저 올려야 다른 기기에서 빈 사진이 보이지 않는다
  const files = c.storage.from(BUCKET), have = new Set(await store.photoIds())
  const wanted = new Set(merged.filter(t => !t.deleted).flatMap(t => t.stops.flatMap(s => s.photos)))
  for (const id of have) {
    if (!wanted.has(id)) continue
    const p = await store.getPhoto(id); if (!p || p.uploaded) continue
    must(await files.upload(`${me.id}/${id}.jpg`, p.blob, { contentType: 'image/jpeg', upsert: true })); await store.putPhoto({ ...p, uploaded: true })
  }
  for (let i = 0; i < push.length; i += 100) must(await c.from(TABLE).upsert(push.slice(i, i + 100).map(t => ({ user_id: me.id, id: t.id, data: t, updated_at: t.updatedAt }))))
  let missing = 0
  for (const id of wanted) if (!have.has(id)) {
    const r = await files.download(`${me.id}/${id}.jpg`)
    if (r.error) missing++; else await store.putPhoto({ id, blob: r.data, uploaded: true })
  }
  const trash = (await store.getMeta('trash')) || []
  if (trash.length) {
    must(await files.remove(trash.map(id => `${me.id}/${id}.jpg`)))
    const now = (await store.getMeta('trash')) || []; await store.setMeta('trash', now.filter(x => !trash.includes(x)))
  }
  return { trips: merged, missing }
}

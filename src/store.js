// 기기 안 저장소(IndexedDB)
let db
const open = () => db ||= new Promise((ok, no) => {
  const r = indexedDB.open('chilhaebom', 1)
  r.onupgradeneeded = () => { r.result.createObjectStore('trips', { keyPath: 'id' }); r.result.createObjectStore('photos', { keyPath: 'id' }); r.result.createObjectStore('meta') }
  r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error) }
})
async function run(store, mode, fn) {
  const d = await open()
  return new Promise((ok, no) => {
    const tx = d.transaction(store, mode), req = fn(tx.objectStore(store))
    tx.oncomplete = () => ok(req?.result); tx.onerror = tx.onabort = () => no(tx.error)
  })
}
export const allTrips = () => run('trips', 'readonly', s => s.getAll())
export const putTrips = list => run('trips', 'readwrite', s => { list.forEach(t => s.put(t)) })
export const getPhoto = id => run('photos', 'readonly', s => s.get(id))
export const photoIds = () => run('photos', 'readonly', s => s.getAllKeys())
export const putPhoto = p => run('photos', 'readwrite', s => s.put(p))
export const deletePhotos = ids => run('photos', 'readwrite', s => { ids.forEach(i => s.delete(i)) })
export const getMeta = k => run('meta', 'readonly', s => s.get(k))
export const setMeta = (k, v) => run('meta', 'readwrite', s => s.put(v, k))

// 긴 쪽 1600px JPEG로 줄인다 (휴대폰 사진 기준 보통 300~600KB)
export async function shrink(file) {
  let img
  try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }) }
  catch { throw new Error(`${file.name}은(는) 이 브라우저에서 열 수 없는 형식이에요. JPG나 PNG로 바꿔서 올려 주세요.`) }
  const r = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas')
  c.width = Math.round(img.width * r); c.height = Math.round(img.height * r)
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); img.close()
  const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .82))
  if (!blob) throw new Error('사진을 줄이지 못했어요. 다른 사진으로 시도해 주세요.')
  return blob
}

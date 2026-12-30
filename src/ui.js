export const $ = s => document.querySelector(s)
// 글자는 항상 텍스트로만 넣어 메모에 어떤 내용을 적어도 안전하다
export function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.'), el = document.createElement(name); if (cls.length) el.className = cls.join(' ')
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else if (k === 'style') el.style.cssText = v
    else if (k === 'value') el.value = v
    else el.setAttribute(k, v === true ? '' : v)
  }
  el.append(...kids.flat().filter(x => x != null && x !== false)); return el
}
let timer
export function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), Math.max(2600, msg.length * 90)) }
export function confirmBox(title, text, yes, danger = true) {
  const d = $('#dialog'); d.className = ''
  return new Promise(ok => {
    d.replaceChildren(h('h2', {}, title), h('p', {}, text), h('div.row', {},
      h('button.btn', { onclick: () => d.close('no') }, '취소'), h('button.btn' + (danger ? '.danger' : ''), { onclick: () => d.close('yes') }, yes)))
    d.returnValue = 'no'; d.addEventListener('close', () => ok(d.returnValue === 'yes'), { once: true }); d.showModal()
  })
}

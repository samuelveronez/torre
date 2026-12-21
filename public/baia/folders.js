import { button, element, signal, count, describe } from './views.js'
import { matches } from './volume.js'

// Pasta aberta: as folhas se espalham direto na mesa e os demais objetos se afastam.
export function folderView(root, name, items, view, actions) {
  const panel = element(root, 'section', 'folder-view')
  panel.setAttribute('role', 'group')
  panel.ariaLabel = 'Pasta ' + name
  const bar = element(panel, 'div', 'pile-bar paper')
  const title = element(bar, 'div', 'pile-title')
  element(title, 'strong', '', name)
  element(title, 'small', '', count(items))
  const search = element(bar, 'input', 'search')
  search.type = 'search'
  search.placeholder = 'Buscar nesta pasta'
  search.ariaLabel = 'Buscar nesta pasta'
  search.value = view.query
  const status = element(bar, 'small', 'found')
  status.setAttribute('role', 'status')
  const close = button(bar, '', actions.close, 'close', 'close')
  close.ariaLabel = 'Fechar pasta'
  const list = element(panel, 'div', 'pile')
  const hint = button(panel, 'Fechar pasta', actions.close, 'pile-hint')
  element(hint, 'kbd', '', 'Esc')

  // Cada pendência é uma folha; a mais urgente fica à esquerda.
  function show() {
    list.replaceChildren()
    const found = items.filter((item) => matches(item, view.query))
    found.forEach((item, index) => {
      const sheet = button(list, '', () => actions.open(item), 'sheet-card ' + item.kind)
      sheet.dataset.task = item.id
      sheet.style.setProperty('--tilt', ((index * 7) % 5) - 2 + 'deg')
      sheet.style.setProperty('--stack', index + 1)
      sheet.style.setProperty('--delay', Math.min(index, 14) * 22 + 'ms')
      if (item.kind !== 'open') signal(sheet, item)
      element(sheet, 'strong', '', item.title)
      element(sheet, 'small', '', item.reason)
      sheet.ariaLabel = describe(item) + ' · ' + (index + 1) + ' de ' + found.length
    })
    status.textContent = found.length ? found.length + ' na pilha' : 'Nenhum documento encontrado'
  }
  list.onkeydown = (e) => {
    const cards = [...list.querySelectorAll('.sheet-card')]
    const at = cards.indexOf(document.activeElement)
    const next = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : -1
    if (at < 0 || !cards[next]) return
    e.preventDefault()
    cards[next].focus()
  }
  // Sem barra de rolagem: a roda do mouse e as setas movem a pilha.
  list.addEventListener(
    'wheel',
    (e) => {
      if (list.scrollWidth <= list.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      e.preventDefault()
      list.scrollLeft += e.deltaY
    },
    { passive: false },
  )
  search.oninput = () => {
    view.query = search.value
    show()
  }
  panel.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      actions.close()
    }
  }
  show()
  return panel
}

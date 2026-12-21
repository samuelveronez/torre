import { button, element, signal, count, describe } from './views.js'
import { matches, waitingGroups } from './volume.js'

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
  search.placeholder = 'Buscar na pasta'
  search.ariaLabel = 'Buscar nesta pasta'
  search.value = view.query
  const status = element(bar, 'small', 'found')
  status.setAttribute('role', 'status')
  const close = button(bar, '', actions.close, 'close', 'close')
  close.ariaLabel = 'Fechar pasta'
  const list = element(panel, 'div', 'pile')
  if (actions.groupByPerson) list.classList.add('by-person')
  const hint = button(panel, 'Fechar pasta', actions.close, 'pile-hint')
  element(hint, 'kbd', '', 'Esc')

  function addSheet(root, item, index, total, person) {
    const sheet = button(root, '', () => actions.open(item), 'sheet-card ' + item.kind)
    sheet.dataset.task = item.id
    sheet.title = [item.title, person, item.reason].filter(Boolean).join(' · ')
    if (item.severity) sheet.dataset.severity = item.severity
    sheet.style.setProperty('--tilt', ((index * 7) % 5) - 2 + 'deg')
    sheet.style.setProperty('--stack', index + 1)
    sheet.style.setProperty('--delay', Math.min(index, 14) * 22 + 'ms')
    if (item.kind !== 'open') signal(sheet, item)
    element(sheet, 'strong', '', item.title)
    if (person) element(sheet, 'span', 'sheet-person', person)
    element(sheet, 'small', '', item.reason)
    sheet.ariaLabel = [describe(item), person, (index + 1) + ' de ' + total].filter(Boolean).join(' · ')
  }

  function show() {
    list.replaceChildren()
    const groups = actions.groupByPerson ? waitingGroups(items) : [{ items }]
    let total = 0
    for (const group of groups) {
      const found = group.items.filter((item) => matches(item, view.query, group.name))
      if (!found.length) continue
      let root = list
      if (group.name) {
        const section = element(list, 'section', 'person-group')
        section.setAttribute('aria-label', group.name)
        const heading = element(section, 'h3', 'paper', group.name)
        const initials = group.name === 'Sem responsável' ? '?' : group.name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()
        const avatar = element(heading, 'span', 'person-initials', initials)
        avatar.ariaHidden = 'true'
        if (initials !== '?') {
          // Retratos simbólicos. Nenhum nome é inserido na marcação SVG.
          const variant = Array.from(group.name).reduce((sum, letter) => sum + letter.codePointAt(0), 0)
          const hair = [
            'M8 15Q4 3 16 3T24 15L21 9Q16 13 10 9Z',
            'M7 21Q3 4 16 3Q29 4 25 21L22 13L16 7L10 13L10 21Z',
            'M8 14Q2 11 7 8Q5 3 11 4Q15 0 19 4Q26 2 25 8Q30 11 24 15L21 9Q15 12 10 9Z',
          ]
          avatar.style.backgroundColor = ['#225f62', '#775179', '#965837', '#436845'][variant % 4]
          avatar.innerHTML = '<svg viewBox="0 0 32 32" fill="#f5dfb3"><path d="M2 34Q4 22 16 22T30 34"/>' +
            '<ellipse cx="16" cy="14" rx="7.5" ry="8.5"/><path fill="#473427" d="' + hair[variant % 3] + '"/>' +
            '<path fill="none" stroke="#493628" stroke-linecap="round" d="M13 14v1m6-1v1m-5 3q2 2 4 0"/>' +
            '<path fill="none" stroke="#ae7646" d="M10 23l6 6 6-6"/></svg>'
        }
        heading.prepend(avatar)
        element(heading, 'small', '', count(found))
        root = element(section, 'div', 'person-sheets')
      }
      found.forEach((item, index) => addSheet(root, item, index, found.length, group.name))
      total += found.length
    }
    status.textContent = total ? total + (total === 1 ? ' pendência' : ' pendências') : 'Nenhum documento encontrado'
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

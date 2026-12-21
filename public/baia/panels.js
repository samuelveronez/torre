import { button, element, icon, signal, count, describe } from './views.js'
import { addresses, address } from './model.js'
import { matches, inFilter } from './volume.js'
const dialog = document.querySelector('dialog')

export function panel(title, context) {
  dialog.className = ''
  dialog.replaceChildren()
  const close = button(dialog, '', () => dialog.close(), 'close', 'close')
  close.ariaLabel = 'Fechar'
  element(dialog, 'small', 'eyebrow', context)
  element(dialog, 'h2', '', title).id = 'heading'
  dialog.showModal()
}

export function editor(item, commit, destinations = [], move, openInTower) {
  const place = address(item.address)
  panel(item.title, [place.area, place.district, place.name].filter(Boolean).join('  ›  '))
  const info = element(dialog, 'div', 'status ' + item.kind, item.reason)
  if (item.severity) info.dataset.severity = item.severity
  info.prepend(signal(dialog, item))
  const form = element(dialog, 'form')
  const label = element(form, 'label', '', 'Título da tarefa')
  const field = element(label, 'input')
  field.value = item.title
  field.maxLength = Math.max(100, item.title.length)
  field.required = true
  field.pattern = '.*\\S.*'
  const details = element(form, 'dl')
  const fields = {
    Prazo: item.due ? item.due.split('-').reverse().join('/') : 'Sem prazo',
    Prioridade: item.priority,
    Pessoa: item.person,
    Radar: item.temperature,
    Revisão: item.reviewDate?.split('-').reverse().join('/'),
    Temas: item.themes?.length > 1 ? item.themes.join(' · ') : null,
    'Endereço principal': item.themes?.length > 1 ? place.name : null,
    Situação: item.waiting ? 'Aguardando retorno' : item.review ? 'Revisar no Radar' : 'A fazer',
  }
  for (const [key, value] of Object.entries(fields)) {
    if (!value) continue
    element(details, 'dt', '', key)
    element(details, 'dd', '', value)
  }
  if (openInTower) {
    label.remove()
    form.onsubmit = event => event.preventDefault()
    button(form, 'Abrir na Torre', () => {
      dialog.close()
      openInTower()
    }, 'primary', 'arrow').focus()
    return
  }
  let destination
  let moveButton
  if (destinations.length) {
    const label = element(form, 'label', 'address-choice', item.themes?.length > 1 ? 'Trocar endereço principal' : 'Novo endereço')
    destination = element(label, 'select')
    element(destination, 'option', '', 'Escolha um endereço').value = ''
    for (const place of destinations) element(destination, 'option', '', place.name).value = place.id
    destination.onchange = () => { moveButton.disabled = !destination.value }
  }
  const actions = element(form, 'div', 'actions')
  const finish = button(actions, 'Concluir tarefa', null, 'primary', 'check')
  finish.type = 'submit'
  const save = button(actions, 'Salvar', null, 'secondary')
  save.type = 'submit'
  if (destination) {
    moveButton = button(actions, 'Mover tarefa', null, 'secondary')
    moveButton.type = 'submit'
    moveButton.disabled = true
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    const done = e.submitter === finish
    dialog.close()
    if (moveButton && e.submitter === moveButton) move(item.id, destination.value, field.value.trim())
    else commit(item.id, done, field.value.trim())
  }
  field.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      form.requestSubmit(save)
    }
  }
  finish.focus()
}

export function directory(groups, tasks, select, reopen, focusPlace, openCorrespondences, locate, day, savedHistory, summary) {
  panel('Pendências', count(groups('all')) + ' na Baía')
  if (summary) {
    element(dialog, 'small', 'bay-summary', summary.personal + ' pessoais · ' + summary.work +
      ' profissionais · ' + summary.waiting + ' aguardando · ' + summary.radar + ' no Radar')
  }
  const closed = tasks.filter((t) => t.done)
  const tabs = element(dialog, 'div', 'tabs')
  const search = element(dialog, 'input', 'search')
  search.type = 'search'
  search.placeholder = 'Buscar pendência'
  search.ariaLabel = 'Buscar pendência'
  search.oninput = () => show(history.ariaPressed === 'true')
  const filters = element(dialog, 'div', 'directory-tools')
  const filter = element(filters, 'select')
  filter.ariaLabel = 'Filtrar pendências'
  for (const [value, label] of Object.entries({
    all: 'Todas', attention: 'Atenção', today: 'Hoje', waiting: 'Aguardando', people: 'Com pessoa', radar: 'Radar',
  })) element(filter, 'option', '', label).value = value
  filter.onchange = () => show(false)
  const total = element(filters, 'small')
  total.role = 'status'
  const list = element(dialog, 'div', 'entries')
  const active = button(tabs, 'Abertas', () => show(false))
  const history = button(tabs, 'Histórico (' + closed.length + ')', () => show(true))
  if (savedHistory) {
    history.textContent = 'Histórico'
    history.onclick = savedHistory
  } else if (!reopen) history.remove()
  if (openCorrespondences && focusPlace !== 'correspondencias') {
    button(tabs, 'Correspondências', () => {
      dialog.close()
      openCorrespondences()
    })
  }
  function show(done) {
    active.ariaPressed = String(!done)
    history.ariaPressed = String(done)
    filters.hidden = done
    let found = 0
    list.replaceChildren()
    const ordered = [...addresses].sort(
      (a, b) => Number(b.id === focusPlace) - Number(a.id === focusPlace),
    )
    for (const place of ordered) {
      const all = done ? closed.filter((t) => t.address === place.id) : groups(place.id)
      const items = all.filter((t) => (done || inFilter(t, filter.value, day))
        && matches(t, search.value, [place.name, place.area, t.person, ...(t.themes || [])].join(' ')))
      found += items.length
      if (!items.length) continue
      const heading = element(list, 'div', 'result-place')
      element(heading, 'h3', '', place.name)
      const pin = button(heading, 'Localizar', () => {
        dialog.close()
        locate(place)
      }, '', 'compass')
      pin.ariaLabel = 'Localizar ' + place.name + ' no mapa'
      for (const item of items) {
        const row = button(
          list,
          '',
          () => {
            dialog.close()
            if (done) reopen(item.id, false)
            else select(place, item)
          },
          'row',
        )
        if (!done) signal(row, item)
        const copy = element(row, 'span', '', item.title)
        element(copy, 'small', item.kind || '', done ? 'Reabrir' : [item.reason, item.person, item.temperature].filter(Boolean).join(' · '))
        row.append(icon('arrow'))
        row.ariaLabel = done ? 'Reabrir ' + item.title : describe(item)
      }
    }
    total.textContent = found === 1 ? '1 resultado' : found + ' resultados'
    if (!list.children.length) {
      const none = search.value || (!done && filter.value !== 'all') ? 'Nada encontrado' : done ? 'Nenhuma tarefa concluída.' : 'Tudo em dia'
      element(list, 'p', '', none)
    }
  }
  show(false)
}

const notes = {
  0: 'Mesa vazia',
  1: 'Uma fatura',
  4: 'Os quatro objetos de sempre',
  15: 'Uma fatura solta e 3 pastas',
  80: 'Uma fatura solta e 4 pastas',
}
export function volumes(current, sizes, choose) {
  panel('Volume da mesa', 'Dados temporários em Assinaturas · nada é gravado')
  const list = element(dialog, 'div', 'entries')
  const options = [[null, 'Dados reais'], ...sizes.map((n) => [n, n === 1 ? '1 item' : n + ' itens'])]
  for (const [size, label] of options) {
    const row = button(
      list,
      '',
      () => {
        dialog.close()
        choose(size)
      },
      'row',
    )
    row.ariaPressed = String(size === current)
    const copy = element(row, 'span', '', label)
    element(copy, 'small', '', size === null ? 'As tarefas do app' : notes[size])
    if (size === current) row.prepend(icon('check'))
  }
}

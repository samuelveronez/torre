import { navigate } from './planner.js'
import { panel } from './panels.js'
import { address } from './model.js'
import { matches } from './volume.js'
import { button, element } from './views.js'

const dialog = document.querySelector('dialog')
const priorities = { none: 'Sem prioridade', low: 'Baixa', medium: 'Média', high: 'Alta' }

export function checkSnapshot(data, sim) {
  const seen = new Set()
  const areas = new Map(sim.addresses.map(place => [place.id, place.area]))
  const count = { personal: 0, work: 0, waiting: 0, radar: 0 }
  for (const task of sim.tasks) {
    const row = data.tarefas[task.sourceIndex]
    const area = areas.get(task.address)
    if (!row || seen.has(task.sourceIndex) || task.title !== row[0]
      || area !== (row[1] === 'p' ? 'Pessoal' : 'Profissional')
      || task.waiting !== (row[2] === 'w')
      || task.themes.length !== new Set(row[6]).size || row[6].some(name => !task.themes.includes(name))) {
      throw new Error('Tarefa inconsistente na Baía')
    }
    seen.add(task.sourceIndex)
    count[area === 'Pessoal' ? 'personal' : 'work']++
    if (task.waiting) count.waiting++
    if (task.temperature) count.radar++
  }
  if (seen.size !== data.tarefas.length || Object.keys(count).some(key => count[key] !== data.summary[key])) {
    throw new Error('Contagens diferentes das tarefas da Torre')
  }
}

export function towerEditor(item, data, save, open) {
  const place = address(item.address)
  panel(item.title, place.area + ' › ' + place.name)
  const info = [item.reason, item.person, item.temperature, item.themes.join(' · ')]
  element(dialog, 'small', 'bay-summary', info.filter(Boolean).join(' · '))
  const handoff = () => {
    dialog.close()
    open()
  }
  if (item.temperature) {
    button(dialog, 'Abrir na Torre', handoff, 'primary', 'arrow').focus()
    return
  }
  const form = element(dialog, 'form', 'tower-fields')
  const title = element(element(form, 'label', '', 'Título da tarefa'), 'input')
  title.maxLength = 180
  title.required = true
  title.pattern = '.*\\S.*'
  title.value = item.title
  title.autocomplete = 'off'
  const line = element(form, 'div', 'tower-pair')
  const date = element(element(line, 'label', '', 'Prazo'), 'input')
  date.type = 'date'
  date.value = item.due || ''
  const priority = element(element(line, 'label', '', 'Prioridade'), 'select')
  for (const [value, name] of Object.entries(priorities)) {
    const option = element(priority, 'option', '', name)
    option.value = value
    option.selected = value[0] === item.priorityCode
  }
  const index = item.sourceIndex
  const actions = element(form, 'div', 'actions')
  const submit = button(actions, 'Salvar', null, 'primary', 'check')
  submit.type = 'submit'
  const finish = button(actions, 'Concluir tarefa', null, 'secondary')
  finish.type = 'submit'
  form.onsubmit = event => {
    event.preventDefault()
    save({
      index, action: event.submitter === finish ? 'complete' : 'edit',
      title: title.value.trim(), due: date.value, priority: priority.value,
    })
  }
  const separate = []
  if (item.waiting) {
    const follow = element(element(form, 'label', '', 'Próxima cobrança'), 'input')
    follow.type = 'date'
    follow.value = item.followUp || ''
    const bar = element(form, 'div', 'actions')
    const reschedule = button(bar, 'Reagendar cobrança', () => {
      save({ index, action: 'follow', followUp: follow.value })
    }, 'secondary')
    const received = button(bar, 'Recebi o retorno', () => {
      panel('Registrar retorno?', item.title)
      element(dialog, 'p', '', 'A tarefa volta para A fazer. A cobrança e o horário reservado, se houver, serão removidos.')
      button(dialog, 'Confirmar retorno', () => save({ index, action: 'received' }), 'primary')
      button(dialog, 'Cancelar', () => towerEditor(item, data, save, open))
    }, 'secondary')
    separate.push(received)
    element(form, 'small', '', 'Altere a cobrança separadamente das edições da tarefa.')
    const refresh = () => {
      const changed = follow.value !== (item.followUp || '')
      follow.disabled = dirty()
      title.readOnly = date.disabled = priority.disabled = changed
      reschedule.disabled = !changed || !follow.value || dirty()
      finish.disabled = submit.disabled = changed
      received.disabled = changed || dirty()
    }
    form.addEventListener('input', refresh)
    form.addEventListener('change', refresh)
    refresh()
  } else {
    separate.push(button(form, 'Reservar horário', () => navigate('reserve', index), 'secondary', 'soon'))
  }
  function dirty() {
    return title.value !== item.title || date.value !== (item.due || '') || priority.value[0] !== item.priorityCode
  }
  form.addEventListener('input', () => {
    for (const control of separate) control.disabled = dirty() || submit.disabled
  })
  const side = place.area === 'Pessoal' ? 'personal' : 'professional'
  const options = data.destinations.filter(label =>
    (label.area === 'both' || label.area === side) && !item.themes.includes(label.name))
  if (item.themes.length < 2 && options.length) {
    const label = element(form, 'label', 'address-choice', 'Novo endereço')
    const destination = element(label, 'select')
    element(destination, 'option', '', 'Escolha uma etiqueta').value = ''
    for (const option of options) element(destination, 'option', '', option.name).value = option.name
    const help = item.themes.length ? 'Substitui a etiqueta “' + item.themes[0] + '”.' : 'Adiciona a etiqueta à tarefa.'
    const note = element(form, 'small', '', help)
    const move = button(form, 'Mover tarefa', () => save({ action: 'move', index, destination: destination.value }), 'secondary')
    const refresh = () => {
      const dirty = title.value !== item.title || date.value !== (item.due || '') || priority.value[0] !== item.priorityCode
      note.textContent = dirty ? 'Salve as edições antes de mover.' : help
      move.disabled = submit.disabled || dirty || !destination.value
    }
    form.oninput = refresh
    form.onchange = refresh
    refresh()
  } else if (item.themes.length > 1) {
    element(form, 'small', '', 'Para alterar várias etiquetas, abra a tarefa na Torre.')
  }
  button(form, 'Abrir na Torre', handoff, '', 'arrow')
  submit.focus({ preventScroll: true })
}

export function towerHistory(history, save) {
  panel('Histórico', 'Tarefas concluídas na Torre')
  const search = element(dialog, 'input', 'search')
  search.type = 'search'
  search.placeholder = search.ariaLabel = 'Buscar concluídas'
  const list = element(dialog, 'div', 'entries')
  function show() {
    list.replaceChildren()
    for (const task of history) {
      if (!matches(task, search.value, task.area)) continue
      const row = button(list, '', () => {
        panel(task.title, 'Concluída · ' + task.area)
        button(dialog, 'Reabrir tarefa', () => save({ action: 'reopen', index: task.index }), 'primary')
        button(dialog, 'Cancelar', () => towerHistory(history, save))
      }, 'row')
      const text = element(row, 'span', '', task.title)
      element(text, 'small', '', task.area + ' · Reabrir')
    }
    if (!list.childElementCount) element(list, 'p', '', search.value ? 'Nada encontrado' : 'Nenhuma tarefa concluída.')
  }
  search.oninput = show
  show()
  search.focus()
}

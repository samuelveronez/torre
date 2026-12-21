import { bridgeGroups, remainingStops } from './journey.js'
import { portrait } from './folders.js'
import { panel } from './panels.js'
import { button, element, icon } from './views.js'
import { matches } from './volume.js'
import { address } from './model.js'

const dialog = document.querySelector('dialog')
const shortDate = date => date?.split('-').reverse().join('/')
const title = text => element(dialog, 'h3', 'planner-heading', text)
const note = text => element(dialog, 'small', 'planner-note', text)

function show(name, section) {
  panel(name, section)
  dialog.classList.add('bay-planner')
  dialog.scrollTop = 0
}

function context(view) {
  const detail = { view }
  window.frameElement.dispatchEvent(new CustomEvent('bay-planner', { detail }))
  return detail.result
}

export function navigate(action, index) {
  window.frameElement.dispatchEvent(new CustomEvent('bay-navigate', { detail: { action, index } }))
}

function row(root, label, detail, action) {
  const item = action ? button(root, '', action, 'planner-row') : element(root, 'div', 'planner-row')
  const copy = element(item, 'span')
  element(copy, 'strong', '', label)
  if (detail) element(copy, 'small', '', detail)
  if (action) item.append(icon('arrow'))
  return item
}

export function createPlanner({ session, changeMotion, items, open, locate, visit }) {
  let current
  const byIndex = () => new Map(items().map(item => [item.sourceIndex, item]))
  const taskRow = (root, task) => {
    const reason = task.waiting && task.followUp ? 'Retorno em ' + shortDate(task.followUp) : task.reason
    row(root, task.title, [address(task.address).name, task.person, reason].filter(Boolean).join(' · '), () => {
      dialog.close()
      open(task)
    })
  }

  function people() {
    current = undefined
    const { contacts } = context('people')
    const index = byIndex()
    show('Pessoas', 'Diretório da Baía')
    const search = element(dialog, 'input', 'search')
    search.type = 'search'
    search.placeholder = search.ariaLabel = 'Buscar pessoa'
    const tabs = element(dialog, 'div', 'tabs planner-tabs')
    const list = element(dialog, 'div', 'contact-list')
    let side = 'Todas'
    function draw() {
      list.replaceChildren()
      for (const tab of tabs.children) tab.ariaPressed = String(tab.textContent === side)
      contacts.forEach((person, i) => {
        if (!matches({ title: person.name }, search.value)) return
        const tasks = person.items.map(id => index.get(id)).filter(Boolean)
        const areas = new Set(tasks.map(item => address(item.address).area))
        if (side !== 'Todas' && !areas.has(side)) return
        const late = tasks.filter(task => task.kind === 'late').length
        const nextContact = tasks.filter(task => person.waiting.includes(task.sourceIndex) && task.followUp)
          .map(task => task.followUp).sort()[0]
        const detail = [tasks.length + ' em aberto', late && late + ' em atraso',
          person.waiting.length && person.waiting.length + ' aguardando', nextContact && shortDate(nextContact)].filter(Boolean).join(' · ')
        const link = row(list, person.name, detail, () => profile(i))
        portrait(link, person.name).classList.add('contact-avatar')
      })
      if (!list.children.length) element(list, 'p', '', 'Nenhuma pessoa encontrada.')
    }
    for (const label of ['Todas', 'Pessoal', 'Profissional']) {
      button(tabs, label, () => {
        side = label
        draw()
      })
    }
    search.oninput = draw
    draw()
  }

  function profile(i) {
    const { contacts, loading, unavailable } = context('people')
    const person = contacts[i]
    if (!person) return people()
    const index = byIndex()
    const tasks = person.items.map(id => index.get(id)).filter(Boolean)
    const waiting = person.waiting.map(id => index.get(id)).filter(Boolean)
      .sort((a, b) => (a.followUp || '9999').localeCompare(b.followUp || '9999'))
    show(person.name, 'Pessoas · ' + tasks.length + ' em aberto')
    portrait(dialog.querySelector('h2'), person.name).classList.add('contact-avatar')
    const actions = element(dialog, 'div', 'actions')
    button(actions, 'Nova tarefa', () => navigate('new', i), 'primary')
    if (person.registered) button(actions, 'Nova conversa', () => navigate('conversation', i), 'secondary')
    if (waiting.length) {
      title('Aguardando · ' + waiting.length)
      for (const task of waiting) taskRow(dialog, task)
    }
    const mine = tasks.filter(task => !waiting.includes(task))
    if (mine.length) {
      title('Outras ações · ' + mine.length)
      for (const task of mine) taskRow(dialog, task)
    }
    title('Conversas')
    if (person.registered) {
      const recent = person.dates.slice(0, 3).map(shortDate).join(' · ')
      const status = loading ? 'Consultando datas…' : unavailable ? 'Datas indisponíveis' : recent || 'Nenhuma conversa salva'
      const history = row(dialog, 'Ver histórico na Torre', status, () => navigate('history', i))
      if (loading) window.frameElement.addEventListener('bay-dates', () => {
        if (history.isConnected && dialog.open) profile(i)
      }, { once: true })
    } else note('Este vínculo antigo não tem cadastro de pessoa na Torre.')
    if (tasks.length) {
      title('Endereços')
      for (const id of new Set(tasks.map(task => task.address))) {
        const place = address(id)
        row(dialog, place.name, place.area + ' · Localizar no mapa', () => {
          dialog.close()
          locate(place)
        })
      }
    }
    button(dialog, 'Todas as pessoas', people, 'planner-back', 'back')
  }

  function ending() {
    const plan = context('day')
    const index = byIndex()
    show('Encerrar o dia', shortDate(plan.day) + ' · Revisão')
    note(plan.completed.length + ' concluídas hoje · ' + plan.received + ' retornos registrados nesta sessão hoje')
    for (const name of plan.completed) row(dialog, name, 'Concluída')
    const remaining = plan.queue.filter(id => !plan.review.includes(id))
    title('Pendências do dia · ' + remaining.length)
    for (const id of remaining) taskRow(dialog, index.get(id))
    if (!remaining.length) note('Tudo em dia.')
    title('Revisões do Radar · ' + plan.review.length)
    if (!plan.review.length) note('Nenhuma revisão pendente.')
    for (const id of plan.review) taskRow(dialog, index.get(id))
    title('Amanhã')
    if (!plan.tomorrowDue.length) note('Nenhum prazo ou retorno previsto.')
    for (const id of plan.tomorrowDue) taskRow(dialog, index.get(id))
    button(dialog, 'Voltar ao dia', today, 'planner-back', 'back')
  }

  function bridge() {
    const plan = context('day')
    const tasks = items()
    const groups = bridgeGroups(tasks, plan, task => address(task.address).area)
    const index = byIndex()
    show('Central da ponte', 'Visão geral · ' + shortDate(plan.day))
    const total = tasks.length
    const share = total ? Math.round(groups.personal.length * 100 / total) : 0
    note(total ? total + ' em aberto · ' + share + '% pessoal e ' + (100 - share) + '% profissional' : 'Nenhuma tarefa em aberto.')
    const balance = element(dialog, 'div', 'bridge-balance')
    balance.hidden = !total
    element(balance, 'span').style.width = share + '%'
    const stats = element(dialog, 'div', 'day-stats')
    const results = element(dialog, 'div', 'day-results')
    function section(label, list, description) {
      const tile = button(stats, '', () => {
        for (const option of stats.children) option.ariaPressed = String(option === tile)
        results.replaceChildren()
        element(results, 'small', 'planner-note', description)
        for (const task of list) taskRow(results, task)
        if (!list.length) element(results, 'small', 'planner-note', 'Nada nesta categoria.')
      })
      element(tile, 'strong', '', String(list.length))
      element(tile, 'span', '', label)
    }
    section('Pessoal', groups.personal, 'Margem esquerda')
    section('Profissional', groups.work, 'Margem direita')
    section('Atenção', groups.critical, 'Atrasos, cobranças e revisões pendentes')
    section('Aguardando', groups.waiting, 'Retornos em aberto')
    section('Radar', groups.radar, 'Projetos em acompanhamento')
    section('Semana', plan.week.map(id => index.get(id)), 'Prazos e retornos até domingo, ' + shortDate(plan.weekEnd) + ', incluindo atrasos.')
    note(plan.weekCompleted + ' tarefas concluídas desde segunda-feira.')
    const actions = element(dialog, 'div', 'actions planner-end')
    button(actions, 'Meu dia', today, 'primary', 'sun')
    button(actions, 'Pessoas', people, 'secondary')
    button(actions, 'Revisar o dia', ending, 'secondary')
    title('Movimento da cidade')
    const modes = element(dialog, 'div', 'tabs planner-tabs')
    for (const [label, value] of [['Parado', 0], ['Suave', 0.5], ['Normal', 1]]) {
      const option = button(modes, label, () => {
        changeMotion(value)
        for (const child of modes.children) child.ariaPressed = String(child === option)
      })
      option.ariaPressed = String(value === (session.motion ?? 1))
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) note('O dispositivo está com movimento reduzido.')
  }

  function progress(plan) {
    const done = plan.completed.length
    const total = done + plan.queue.length
    const summary = note(done + ' concluídas hoje · ' + plan.queue.length + ' na rota')
    if (!total) return
    const meter = element(dialog, 'progress', 'route-progress')
    meter.max = total
    meter.value = done
    meter.ariaLabel = summary.textContent
  }

  function today() {
    current = undefined
    const plan = context('day')
    const index = byIndex()
    const hour = new Date().getHours()
    const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite'
    show('Meu dia', greeting + ' · ' + shortDate(plan.day))
    const stats = element(dialog, 'div', 'day-stats')
    const results = element(dialog, 'div', 'day-results')
    for (const [label, ids] of [['Atrasadas', plan.late], ['Vencem hoje', plan.due], ['Retornos', plan.follow], ['Radar', plan.review]]) {
      const tile = button(stats, '', () => {
        for (const option of stats.children) option.ariaPressed = String(option === tile)
        results.replaceChildren()
        for (const id of ids) taskRow(results, index.get(id))
        if (!ids.length) element(results, 'small', 'planner-note', 'Nada nesta categoria.')
      })
      element(tile, 'strong', '', String(ids.length))
      element(tile, 'span', '', label)
    }
    progress(plan)
    const paused = session.route?.day === plan.day
    const stops = remainingStops(plan, session.route)
    const resume = paused && stops.remaining > 0
    const start = button(dialog, resume ? 'Retomar rota' : 'Começar meu dia', () => {
      if (!resume) session.route = undefined
      next()
    }, 'primary day-start', 'compass')
    start.disabled = !plan.queue.length
    if (resume) {
      note('Próxima parada · ' + index.get(stops.next).title)
      button(dialog, 'Reiniciar rota', () => {
        session.route = undefined
        next()
      }, 'secondary')
    }
    if (stops.deferred) note(stops.deferred + ' deixadas para depois nesta rota.')
    if (!plan.queue.length) note('Nenhuma pendência para hoje.')
    const actions = element(dialog, 'div', 'actions planner-end')
    button(actions, 'Central da ponte', bridge, 'secondary')
    button(actions, 'Encerrar o dia', ending, 'secondary')
  }

  function next() {
    const plan = context('day')
    const id = remainingStops(plan, session.route).next
    if (session.route?.day !== plan.day) session.route = { day: plan.day, skipped: [] }
    if (id === undefined) {
      current = undefined
      show('Fim da rota', 'Meu dia')
      note(plan.queue.length ? 'Restam ' + plan.queue.length + ' pendências para revisar.' : 'Todas as prioridades foram resolvidas.')
      button(dialog, 'Rever meu dia', today, 'primary')
      return
    }
    dialog.close()
    current = plan.tokens[id]
    session.route.current = current
    visit(byIndex().get(id))
  }

  function routeOptions(item) {
    if (current === undefined) return
    if (context('day').tokens[item.sourceIndex] !== current) {
      current = undefined
      return
    }
    const bar = element(dialog, 'div', 'actions route-options')
    dialog.addEventListener('close', () => {
      if (!dialog.open && bar.isConnected && !document.querySelector('#notice')?.textContent) current = undefined
    }, { once: true })
    button(bar, 'Deixar para depois', () => {
      session.route.skipped.push(current)
      session.route.current = undefined
      bar.remove()
      next()
    }, 'secondary')
    button(bar, 'Pausar rota', today)
  }

  function afterSave(notice, request) {
    if (current === undefined) return
    if (request.action === 'reopen') return
    if (request.action === 'undo') {
      session.route.skipped = session.route.skipped.filter(token => token !== current)
      session.route.current = current
    } else {
      session.route.skipped.push(current)
      session.route.current = undefined
    }
    button(notice, 'Próxima parada', next)
  }

  function mail(node, pending) {
    const plan = context('day')
    const tokens = pending.map(task => plan.tokens[task.sourceIndex])
    const arrived = tokens.some(token => !session.mail?.includes(token))
    session.mail = tokens
    if (!arrived) return
    const letter = icon('envelope')
    letter.classList.add('mail-arrival')
    node.append(letter)
    setTimeout(() => letter.remove(), 2800)
  }

  return { people, today, bridge, routeOptions, afterSave, mail }
}

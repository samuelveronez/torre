// Menu de Configurações da Baía (simulação com dados reais). As escolhas ficam só neste navegador,
// separadas dos registros de negócio, e valem sobre o arquivo configuracoes.json.
import { button, element } from './views.js'
import { panel } from './panels.js'
import { spriteNames } from './layout.js'
import { resolveSettings, describeSprite } from './real.js'

const key = 'baia.configuracoes.v1'
export function loadPrefs(storage) {
  try {
    const raw = storage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}
export function savePrefs(storage, raw) {
  try {
    storage.setItem(key, JSON.stringify(raw))
  } catch {
    // Sem armazenamento a escolha vale só até recarregar.
  }
}
export function clearPrefs(storage) {
  try {
    storage.removeItem(key)
  } catch {
    // Nada a limpar.
  }
}

const labels = {
  biblioteca: 'Biblioteca (arcos e pórtico)',
  residencias: 'Sobrado rosa com sacadas',
  saude: 'Saúde (cruz vermelha)',
  farol: 'Farol',
  comercio: 'Sobrado amarelo com flores',
  escritorios: 'Prédio branco de escritórios',
  'casa-da-orla': 'Casa da Orla (toldo listrado)',
  investimentos: 'Banco neoclássico',
  assinaturas: 'Galeria de vidro',
  onda: 'Auditório em onda',
  'art-deco': 'Torre art déco',
  inovacao: 'Terraços verdes',
  patio: 'Pátio colonial',
  vidro: 'Escritório de vidro',
  galpao: 'Galpão',
}
const roles = { livre: 'Só como prédio de marca', pessoal: 'Genérico do Pessoal', profissional: 'Genérico do Profissional', reservado: 'Guardado (não usar)' }
const sides = { '': 'Automático', pessoal: 'Pessoal', profissional: 'Profissional' }

function swatch(parent, name) {
  const box = element(parent, 'span', 'swatch')
  paint(box, name)
  return box
}
function paint(box, name) {
  const n = spriteNames[name]
  box.style.backgroundImage = n == null ? 'none' : n < 9 ? 'url(houses.png)' : 'url(porto.png)'
  if (n != null) box.style.backgroundPosition = (n % 3) * 50 + '% ' + Math.floor((n % 9) / 3) * 50 + '%'
}

function toDraft(raw, themes) {
  const config = resolveSettings(raw)
  const rows = new Map()
  const row = (theme) => {
    if (!rows.has(theme)) rows.set(theme, { theme, side: '', sprite: '' })
    return rows.get(theme)
  }
  for (const [theme] of themes) row(theme)
  for (const [theme, side] of Object.entries(config.assigned)) row(theme).side = side === 'p' ? 'pessoal' : 'profissional'
  for (const [theme, n] of Object.entries(config.landmarks)) row(theme).sprite = describeSprite(n)
  const status = Object.fromEntries(Object.keys(spriteNames).map((name) => [name, 'livre']))
  for (const n of config.generic.Profissional) status[describeSprite(n)] = 'profissional'
  for (const n of config.generic.Pessoal) status[describeSprite(n)] = 'pessoal'
  for (const n of config.reserved) status[describeSprite(n)] = 'reservado'
  return { ownLot: config.ownLot, rows: [...rows.values()], status }
}

function toRaw(draft) {
  const named = (role) => Object.keys(spriteNames).filter((name) => draft.status[name] === role)
  return {
    limiteLoteProprio: draft.ownLot,
    lotesAtribuidos: Object.fromEntries(draft.rows.filter((r) => r.side).map((r) => [r.theme, r.side])),
    prediosDeMarca: Object.fromEntries(draft.rows.filter((r) => r.sprite).map((r) => [r.theme, r.sprite])),
    reservados: named('reservado'),
    genericos: { pessoal: named('pessoal'), profissional: named('profissional') },
  }
}

function select(parent, options, value, change, label) {
  const el = element(parent, 'select')
  el.ariaLabel = label
  for (const [id, text] of Object.entries(options)) {
    const option = element(el, 'option', '', text)
    option.value = id
  }
  el.value = value
  el.onchange = () => change(el.value)
  return el
}

// themes: [[tema, quantidade]]. apply(raw) aplica e guarda; apply(null) volta ao arquivo e aos padrões.
export function settingsPanel({ raw, themes, custom, apply }) {
  const dialog = document.querySelector('dialog')
  panel('Configurações', custom ? 'Suas escolhas neste navegador' : 'Valores do arquivo e padrões')
  dialog.classList.add('settings')
  const draft = toDraft(raw, themes)
  const counts = new Map(themes)
  const form = element(dialog, 'form')

  const limit = element(form, 'label', 'field', 'Prédio próprio a partir de (tarefas abertas)')
  const number = element(limit, 'input')
  number.type = 'number'
  number.min = '1'
  number.max = '99'
  number.value = draft.ownLot
  number.oninput = () => {
    draft.ownLot = Number(number.value)
  }

  element(form, 'p', 'hint-text', 'O limite vale para novos lotes. Para recalcular todo o mapa, use Reorganizar lotes.')

  element(form, 'h3', '', 'Temas')
  element(form, 'p', 'hint-text', 'Lado fixa um prédio para o tema mesmo sem tarefas. Desenho escolhe o prédio de marca; automático usa os genéricos.')
  const list = element(form, 'div', 'rows')
  const spriteOptions = { '': 'Automático', ...labels }
  function addRow(row) {
    const item = element(list, 'div', 'setting-row')
    const head = element(item, 'div', 'who')
    const preview = swatch(head, row.sprite)
    const text = element(head, 'span', '')
    element(text, 'strong', '', row.theme)
    element(text, 'small', '', counts.has(row.theme) ? counts.get(row.theme) + ' tarefas abertas' : 'sem tarefas no retrato')
    select(item, sides, row.side, (v) => (row.side = v), 'Lado de ' + row.theme)
    select(item, spriteOptions, row.sprite, (v) => {
      row.sprite = v
      paint(preview, v)
    }, 'Desenho de ' + row.theme)
  }
  draft.rows.sort((a, b) => (counts.get(b.theme) || 0) - (counts.get(a.theme) || 0) || a.theme.localeCompare(b.theme, 'pt'))
  draft.rows.forEach(addRow)
  const add = element(form, 'div', 'add')
  const name = element(add, 'input')
  name.placeholder = 'Novo tema (ex.: Salvados)'
  name.ariaLabel = 'Novo tema'
  const include = button(add, 'Adicionar', () => {
    const theme = name.value.trim()
    if (!theme || draft.rows.some((r) => r.theme === theme)) return
    const row = { theme, side: '', sprite: '' }
    draft.rows.push(row)
    addRow(row)
    name.value = ''
  }, 'secondary')
  include.type = 'button'
  name.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      include.click()
    }
  }

  element(form, 'h3', '', 'Desenhos')
  element(form, 'p', 'hint-text', 'Genéricos giram entre os temas sem prédio de marca. Guardados nunca são usados.')
  const grid = element(form, 'div', 'sprites')
  for (const name of Object.keys(spriteNames)) {
    const tile = element(grid, 'div', 'sprite-tile')
    swatch(tile, name)
    element(tile, 'small', '', labels[name])
    select(tile, roles, draft.status[name], (v) => (draft.status[name] = v), labels[name])
  }

  const errors = element(form, 'p', 'errors')
  errors.setAttribute('role', 'alert')
  const actions = element(form, 'div', 'actions')
  const save = button(actions, 'Aplicar', null, 'primary')
  save.type = 'submit'
  const reorganize = button(actions, 'Reorganizar lotes', null, 'secondary')
  reorganize.type = 'submit'
  reorganize.title = 'Aplica as escolhas e recalcula a posição de todos os lotes'
  const reset = button(actions, 'Voltar ao padrão', () => {
    dialog.close()
    apply(null)
  }, 'secondary')
  reset.type = 'button'
  reset.title = 'Descarta as escolhas deste navegador e volta ao configuracoes.json e aos padrões'
  const copy = button(actions, 'Copiar JSON', async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(toRaw(draft), null, 2))
      copy.textContent = 'Copiado'
    } catch {
      errors.textContent = 'Não foi possível copiar. Selecione e copie manualmente.'
    }
  }, 'secondary')
  copy.type = 'button'
  copy.title = 'Copia estas escolhas no formato de configuracoes.json'

  form.onsubmit = (e) => {
    e.preventDefault()
    const result = toRaw(draft)
    const problems = resolveSettings(result).problems
    if (problems.length) {
      errors.textContent = problems.join('; ')
      return
    }
    dialog.close()
    apply(result, e.submitter === reorganize)
  }
}

import { buildReal } from './real.js'

// Adaptador para a futura sessão autenticada da Torre. A prévia pública não o inicializa.
export async function readSnapshot(client, day) {
  const { data, error } = await client.rpc('torre_baia_snapshot')
  if (error || !Array.isArray(data?.tarefas)) throw new Error('Leitura da Baía indisponível')
  for (const row of data.tarefas) {
    if (!Array.isArray(row) || row.length !== 10 || typeof row[0] !== 'string'
      || !['p', 'w'].includes(row[1]) || !['t', 'w'].includes(row[2])
      || !Array.isArray(row[6]) || !Array.isArray(row[7])) {
      throw new Error('Formato incompatível com a Baía')
    }
  }
  return buildReal(data, day)
}

// Compara as etiquetas originais sem contar uma tarefa duas vezes na área.
export function compareSnapshot(sim, torre) {
  const areas = new Map(sim.addresses.map((place) => [place.id, place.area]))
  const metrics = new Map()
  const add = (key, delta) => metrics.set(key, (metrics.get(key) || 0) + delta)
  function record(area, waiting, themes, delta) {
    add('Total', delta)
    add('Área · ' + area, delta)
    add('Situação · ' + (waiting ? 'Aguardando' : 'A fazer'), delta)
    for (const theme of new Set(themes)) add('Tema · ' + theme, delta)
  }
  for (const item of sim.tasks) record(areas.get(item.address), item.waiting, item.themes, 1)
  for (const item of torre) {
    if (item.archived_at || !['todo', 'waiting'].includes(item.status)) continue
    record(item.area === 'personal' ? 'Pessoal' : 'Profissional', item.status === 'waiting', item.labels, -1)
  }
  return [...metrics].filter(([, difference]) => difference !== 0)
}

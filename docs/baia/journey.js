// Os tokens pertencem à sessão da Torre. Índices mudam a cada atualização.
export function remainingStops(plan, route) {
  const sameDay = route?.day === plan.day
  const later = new Set(sameDay ? route.skipped : [])
  const pending = plan.queue.filter(index => !later.has(plan.tokens[index]))
  const resume = sameDay ? pending.find(index => plan.tokens[index] === route.current) : undefined
  return { next: resume ?? pending[0], remaining: pending.length, deferred: plan.queue.length - pending.length }
}

export function bridgeGroups(tasks, plan, areaOf) {
  const urgent = new Set([...plan.late, ...plan.follow, ...plan.review])
  return {
    personal: tasks.filter(task => areaOf(task) === 'Pessoal'),
    work: tasks.filter(task => areaOf(task) === 'Profissional'),
    critical: tasks.filter(task => urgent.has(task.sourceIndex) || task.kind === 'late' || task.temperature === 'Crítico'),
    waiting: tasks.filter(task => task.waiting),
    radar: tasks.filter(task => task.temperature),
  }
}

export function twilight(hour) {
  return Math.max(0, 1 - Math.min(Math.abs(hour - 6), Math.abs(hour - 18)) / 1.5)
}

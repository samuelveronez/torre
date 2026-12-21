import { useEffect, useRef, useState } from 'react'
import { dateKey } from '@/taskView'
import { createPortal } from 'react-dom'
import { contactsFor, dailyRoute, type BayContext, type BayLink, type ConversationDate } from '@/bayPlanner'
import { supabase } from '@/supabase'
import type { Task } from '@/task'
import type { Label } from '@/features'
import { baySnapshot, matchesChange, planBayChange, reverseBayChange, type BayChange, type BayRequest } from '@/bayActions'
import { isRadarTheme, radarLabelId } from '@/radar/radarModel'

export function createBaySession() {
  return { tokens: new Map<string, number>(), view: {}, received: new Set<string>(), day: '' }
}

type Props = {
  session: ReturnType<typeof createBaySession>
  userId: string
  tasks: Task[]
  labels: Label[]
  onSave: (change: BayChange) => Promise<{ saved: boolean; tasks: Task[] }>
  context: Pick<BayContext, 'people'>
  onNavigate: (link: BayLink) => void
  onClose: () => void
  onOpen: (id: string) => void
}

export function BayMap({ session, userId, tasks, labels, onSave, onClose, onOpen, context, onNavigate }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [status, setStatus] = useState('Carregando a Baía…')
  const [attempt, setAttempt] = useState(0)
  const planner = useRef({ context, onNavigate })
  planner.current = { context, onNavigate }
  const source = useRef({ tasks, onSave })
  source.current = { tasks, onSave }
  const latest = useRef(onOpen)
  latest.current = onOpen
  const leave = useRef(onClose)
  leave.current = onClose

  useEffect(() => {
    const modal = dialog.current!
    modal.showModal()
    return () => modal.close()
  }, [])

  useEffect(() => {
    const node = frame.current!
    const controller = new AbortController()
    const { signal } = controller
    const radar = radarLabelId(labels)
    setStatus('Carregando a Baía…')
    const timer = window.setTimeout(() => {
      setStatus('Não foi possível abrir a Baía. Tente novamente.')
      controller.abort()
    }, 25000)
    async function load() {
      const tasks = source.current.tasks
      const result = tasks.some(task => !task.done && isRadarTheme(task, radar))
        ? await supabase.from('torre_radar').select('task_id,temperature,next_review_date')
          .eq('user_id', userId).abortSignal(signal)
        : { data: [], error: null }
      if (signal.aborted) return
      if (result.error) throw result.error
      let current = source.current.tasks
      let snapshot = baySnapshot(current, labels, result.data ?? [])
      let undo: BayChange | undefined
      let undoReturn = false
      const { received, tokens } = session
      function token(id: string) {
        if (!tokens.has(id)) tokens.set(id, tokens.size)
        return tokens.get(id)!
      }
      let directory: ReturnType<typeof contactsFor> = []
      let dates: ConversationDate[] | undefined
      let unavailable = false
      let saving = false
      const url = new URL('./baia/index.html?dados=torre', document.baseURI)
      node.addEventListener('bay-ready', () => {
        if (node.contentWindow?.location.href !== url.href) return
        node.dispatchEvent(new CustomEvent('bay-session', { detail: session.view }))
        node.dispatchEvent(new CustomEvent('bay-data', { detail: snapshot.data }))
      }, { signal })
      node.addEventListener('bay-close', () => leave.current(), { signal })
      node.addEventListener('bay-loaded', () => {
        clearTimeout(timer)
        setStatus('')
      }, { signal })
      node.addEventListener('bay-open', event => {
        const index = (event as CustomEvent).detail
        if (!saving && Number.isInteger(index) && snapshot.ids[index]) latest.current(snapshot.ids[index])
      }, { signal })
      node.addEventListener('bay-planner', event => {
        const request = (event as CustomEvent).detail
        const active = current.filter(task => !task.done)
        if (request.view === 'people') {
          directory = contactsFor(active, planner.current.context.people, dates ?? [])
          request.result = {
            contacts: directory.map(({ id, ...person }) => ({ ...person, registered: !!id })),
            loading: !dates && !unavailable, unavailable,
          }
        } else {
          const reviews = active.filter(task => isRadarTheme(task, radar)).map(task =>
            result.data?.find(row => row.task_id === task.id) ??
            { task_id: task.id, temperature: 'observar', next_review_date: null })
          const plan = dailyRoute(current, reviews, new Date(), token)
          if (session.day !== plan.day) {
            received.clear()
            session.day = plan.day
          }
          request.result = {
            ...plan,
            received: received.size,
          }
        }
      }, { signal })
      node.addEventListener('bay-navigate', event => {
        if (saving) return
        const { action, index } = (event as CustomEvent).detail
        if (action === 'week') return planner.current.onNavigate({ action })
        if (!Number.isInteger(index)) return
        if (action === 'reserve') {
          const task = current.find(t => t.id === snapshot.ids[index])
          if (task && !task.done && task.situation !== 'waiting' && !isRadarTheme(task, radar)) {
            planner.current.onNavigate({ action, id: task.id })
          }
          return
        }
        const person = directory[index]
        if (!person) return
        if (action === 'new') {
          const linked = person.items.map(i => current.find(t => t.id === snapshot.ids[i]))
          const area = linked.length && linked.every(t => t?.area === 'Profissional') ? 'Profissional' : 'Pessoal'
          planner.current.onNavigate({ action, name: person.name, area })
        } else if (person.id && (action === 'history' || action === 'conversation')) {
          planner.current.onNavigate({ action, id: person.id })
        }
      }, { signal })
      node.addEventListener('bay-save', async event => {
        if (saving || node.contentWindow?.location.href !== url.href) return
        const request = (event as CustomEvent<BayRequest>).detail
        saving = true
        let error = ''
        try {
          const id = request.action === 'undo' ? undo?.after.id : snapshot.ids[request.index]
          const task = current.find(item => item.id === id)
          if (!task || !source.current.tasks.includes(task)) {
            current = source.current.tasks
            snapshot = baySnapshot(current, labels, result.data ?? [])
            undo = undefined
            throw new Error('A lista mudou na Torre. Confira a tarefa atualizada.')
          }
          const change = request.action === 'undo' && undo
            ? reverseBayChange(task, undo)
            : planBayChange(task, labels, request)
          const response = await source.current.onSave(change)
          if (signal.aborted) return
          current = response.tasks
          snapshot = baySnapshot(current, labels, result.data ?? [])
          const updated = current.find(item => item.id === id)
          undo = undefined
          if (!response.saved || !updated || !matchesChange(updated, change.after)) {
            throw new Error('Não foi possível confirmar a alteração. Confira a tarefa na Torre.')
          }
          if (request.action === 'received') {
            const today = dateKey(new Date())
            if (today !== session.day) received.clear()
            session.day = today
            received.add(task.id)
          }
          if (request.action === 'undo' && undoReturn) received.delete(task.id)
          undoReturn = request.action === 'received'
          if (request.action !== 'undo') undo = change
        } catch (cause) {
          error = cause instanceof Error ? cause.message : 'Não foi possível salvar.'
        } finally {
          saving = false
          if (!signal.aborted) node.dispatchEvent(new CustomEvent('bay-result', {
            detail: { data: snapshot.data, error, canUndo: !!undo },
          }))
        }
      }, { signal })
      node.src = url.href
      try {
        const history = await supabase.from('torre_conversations').select('person_id,conversation_date')
          .eq('user_id', userId).eq('state', 'saved').order('conversation_date', { ascending: false }).abortSignal(signal)
        if (history.error) unavailable = true
        else dates = history.data ?? []
      } catch {
        unavailable = true
      }
      if (!signal.aborted) node.dispatchEvent(new Event('bay-dates'))
    }
    load().catch(() => {
      clearTimeout(timer)
      if (!signal.aborted) setStatus('Não foi possível carregar os dados da Baía.')
    })
    return () => {
      clearTimeout(timer)
      controller.abort()
      // Evita manter objetos da janela anterior depois de fechar o mapa.
      session.view = structuredClone(session.view)
      node.removeAttribute('src')
    }
  }, [userId, labels, attempt, session])

  return createPortal(
    <dialog ref={dialog} aria-label="Baía da Torre" onCancel={onClose}
      style={{ position: 'fixed', inset: 0, margin: 0, padding: 0, border: 0, width: '100vw', maxWidth: 'none', height: '100dvh', maxHeight: 'none' }}>
      <div className="tc flex h-full flex-col bg-background text-foreground">
        {status && <div className="flex items-center justify-between gap-2 px-3 py-1">
          <button className="btn" onClick={onClose}>← Voltar à Torre</button>
          <small>Baía · {tasks.filter(t => !t.done).length} em aberto</small>
        </div>}
        {status && <div role="status" className="absolute inset-x-0 top-1/2 p-4 text-center">{status}
          {status.startsWith('Não') && <button className="btn" onClick={() => setAttempt(n => n + 1)}>Tentar novamente</button>}
        </div>}
        <iframe key={attempt} title="Mapa das tarefas da Torre" ref={frame}
          style={{ visibility: status ? 'hidden' : 'visible' }} className="min-h-0 w-full flex-1 border-0" />
      </div>
    </dialog>, document.body,
  )
}

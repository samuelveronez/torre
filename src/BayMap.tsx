import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '@/supabase'
import type { Task } from '@/task'
import type { Label } from '@/features'
import { bayData } from '@/bayData'
import { isRadarTheme, radarLabelId } from '@/radar/radarModel'

type Props = {
  userId: string
  tasks: Task[]
  labels: Label[]
  onClose: () => void
  onOpen: (id: string) => void
}

export function BayMap({ userId, tasks, labels, onClose, onOpen }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [status, setStatus] = useState('Carregando a Baía…')
  const [attempt, setAttempt] = useState(0)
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
      const result = tasks.some(task => !task.done && isRadarTheme(task, radar))
        ? await supabase.from('torre_radar').select('task_id,temperature,next_review_date')
          .eq('user_id', userId).abortSignal(signal)
        : { data: [], error: null }
      if (signal.aborted) return
      if (result.error) throw result.error
      const { tarefas, ids } = bayData(tasks, labels, result.data ?? [])
      const url = new URL('./baia/index.html?dados=torre', document.baseURI)
      node.addEventListener('bay-ready', () => {
        if (node.contentWindow?.location.href !== url.href) return
        node.dispatchEvent(new CustomEvent('bay-data', { detail: { tarefas } }))
      }, { signal })
      node.addEventListener('bay-close', () => leave.current(), { signal })
      node.addEventListener('bay-loaded', () => {
        clearTimeout(timer)
        setStatus('')
      }, { signal })
      node.addEventListener('bay-open', event => {
        const index = (event as CustomEvent).detail
        if (Number.isInteger(index) && ids[index]) latest.current(ids[index])
      }, { signal })
      node.src = url.href
    }
    load().catch(() => {
      clearTimeout(timer)
      if (!signal.aborted) setStatus('Não foi possível carregar os dados da Baía.')
    })
    return () => {
      clearTimeout(timer)
      controller.abort()
      node.removeAttribute('src')
    }
  }, [userId, tasks, labels, attempt])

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

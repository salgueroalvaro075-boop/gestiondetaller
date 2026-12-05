import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

interface Toast { id: number; kind: 'ok' | 'error'; text: string }
interface ConfirmState { text: string; title: string; confirmLabel: string; danger: boolean }

interface UIApi {
  success: (text: string) => void
  error: (text: string) => void
  confirm: (text: string, opts?: { title?: string; confirmLabel?: string; danger?: boolean }) => Promise<boolean>
}

const Ctx = createContext<UIApi | null>(null)

export function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const [conf, setConf] = useState<ConfirmState | null>(null)
  const resolver = useRef<((v: boolean) => void) | null>(null)
  const nextId = useRef(1)

  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = nextId.current++
    setToasts((t) => [...t, { id, kind, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 7000 : 3500)
  }, [])

  const confirm = useCallback<UIApi['confirm']>((text, opts) => {
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
      setConf({
        text,
        title: opts?.title ?? 'Confirmar acción',
        confirmLabel: opts?.confirmLabel ?? 'Confirmar',
        danger: opts?.danger ?? false,
      })
    })
  }, [])

  const answer = (v: boolean) => {
    resolver.current?.(v)
    resolver.current = null
    setConf(null)
  }

  const api: UIApi = {
    success: (t) => push('ok', t),
    error: (t) => push('error', t),
    confirm,
  }

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>{t.text}</div>
        ))}
      </div>
      {conf && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="modal modal-sm">
            <h3 className="modal-title">{conf.title}</h3>
            <p className="confirm-text">{conf.text}</p>
            <div className="modal-actions">
              <button className="btn" onClick={() => answer(false)}>Cancelar</button>
              <button className={conf.danger ? 'btn btn-danger' : 'btn btn-primary'} onClick={() => answer(true)}>
                {conf.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  )
}

export function useUI(): UIApi {
  const v = useContext(Ctx)
  if (!v) throw new Error('useUI debe usarse dentro de UIProvider')
  return v
}

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

type Tone = 'ok' | 'error'
interface Toast { id: number; text: string; tone: Tone }

const ToastContext = createContext<(text: string, tone?: Tone) => void>(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(0)

  const show = useCallback((text: string, tone: Tone = 'ok') => {
    const id = nextId.current++
    setToasts((now) => [...now.slice(-2), { id, text, tone }])
    setTimeout(() => setToasts((now) => now.filter((toast) => toast.id !== id)), tone === 'error' ? 7000 : 4000)
  }, [])

  return (
    <ToastContext value={show}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((toast) => <div key={toast.id} className={`toast toast-${toast.tone}`}>{toast.text}</div>)}
      </div>
    </ToastContext>
  )
}

import { useEffect, useId, useRef, type ReactNode } from 'react'

interface DialogProps { title: string; busy?: boolean; onClose: () => void; children: ReactNode }

/** Нативный <dialog>: браузер сам удерживает фокус внутри и закрывает окно по Esc. */
export function Dialog({ title, busy = false, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const opener = useRef(document.activeElement)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) {
      dialog.showModal()
      // Начинаем с первого поля, а в подтверждении с безопасной кнопки, а не с крестика.
      dialog.querySelector<HTMLElement>('form input, .actions button')?.focus()
    }
    return () => { if (opener.current instanceof HTMLElement) opener.current.focus() }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}
      onClose={onClose}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="icon-btn" aria-label="Закрыть" disabled={busy} onClick={onClose}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" /></svg>
        </button>
      </header>
      {children}
    </dialog>
  )
}

interface ConfirmProps {
  title: string
  action: string
  busy: boolean
  error?: string
  onConfirm: () => void
  onClose: () => void
  children: ReactNode
}

export function Confirm({ title, action, busy, error, onConfirm, onClose, children }: ConfirmProps) {
  return (
    <Dialog title={title} busy={busy} onClose={onClose}>
      <p>{children}</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="actions end">
        <button className="btn" disabled={busy} onClick={onClose}>Оставить</button>
        <button className="btn danger" disabled={busy} onClick={onConfirm}>{busy ? 'Подождите…' : action}</button>
      </div>
    </Dialog>
  )
}

import { useEffect, useId, useRef, type ReactNode } from 'react'
import type { FieldErrors } from '../api/client'

interface ControlProps { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }
interface FieldProps { label: string; error?: string; hint?: string; children: (control: ControlProps) => ReactNode }

export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && <small id={`${id}-note`} className={error ? 'error' : undefined}>{note}</small>}
    </div>
  )
}

/** После неудачной отправки переводит фокус на первое неверное поле. */
export function useErrorFocus(errors: FieldErrors) {
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (Object.keys(errors).length) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [errors])
  return form
}

interface StepperProps { value: number; max: number; label: string; disabled?: boolean; onChange: (value: number) => void }

export function Stepper({ value, max, label, disabled, onChange }: StepperProps) {
  return (
    <div className="stepper" role="group" aria-label={`Количество: ${label}`}>
      <button type="button" aria-label="Меньше" disabled={disabled || value <= 1} onClick={() => onChange(value - 1)}>−</button>
      <input
        type="text"
        inputMode="numeric"
        aria-label="Количество"
        disabled={disabled}
        value={value}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          const next = Number(event.target.value.replace(/\D/g, ''))
          if (next >= 1) onChange(Math.min(next, Math.max(max, 1)))
        }}
      />
      <button type="button" aria-label="Больше" disabled={disabled || value >= max} onClick={() => onChange(value + 1)}>+</button>
    </div>
  )
}

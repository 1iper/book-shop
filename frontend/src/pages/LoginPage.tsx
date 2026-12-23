import { useState, type FormEvent } from 'react'
import { toApiError, type FieldErrors } from '../api/client'
import { Shelf } from '../components/Cover'
import { Field, useErrorFocus } from '../components/form'
import { isEmail } from '../lib/format'
import { useAuth } from '../state/auth'

export function LoginPage({ expired }: { expired: boolean }) {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const form = useErrorFocus(errors)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found: FieldErrors = {}
    if (!isEmail(email.trim())) found.email = 'Введите корректный email.'
    if (!password) found.password = 'Введите пароль.'
    setErrors(found)
    setMessage('')
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await login(email.trim(), password)
    } catch (cause) {
      const error = toApiError(cause)
      setErrors(error.fields)
      setMessage(error.message)
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <section className="login-art">
        <h1>Book Shop</h1>
        <Shelf />
      </section>
      <form ref={form} noValidate onSubmit={submit}>
        <h2>Вход</h2>
        {expired && !message && <p className="notice">Сессия закончилась. Войдите снова.</p>}
        {message && <p className="form-error" role="alert">{message}</p>}
        <Field label="Email" error={errors.email}>
          {(control) => <input {...control} type="email" name="email" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Field label="Пароль" error={errors.password}>
          {(control) => (
            <div className="password">
              <input {...control} type={visible ? 'text' : 'password'} name="password" autoComplete="current-password" autoCapitalize="none" spellCheck={false} value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'} title={visible ? 'Скрыть пароль' : 'Показать пароль'} aria-controls={control.id} onClick={() => setVisible(!visible)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                  <circle cx="12" cy="12" r="3" />
                  {visible && <path d="M4 3l16 18" />}
                </svg>
              </button>
            </div>
          )}
        </Field>
        <button className="btn primary wide" disabled={busy}>{busy ? 'Входим…' : 'Войти'}</button>
        <p className="muted">Учётную запись покупателя создаёт администратор магазина.</p>
      </form>
    </main>
  )
}

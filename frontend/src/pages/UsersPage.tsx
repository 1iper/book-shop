import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api, toApiError, type FieldErrors } from '../api/client'
import { useAction } from '../api/useAction'
import { useUsers } from '../api/queries'
import type { User } from '../api/types'
import { Confirm, Dialog } from '../components/Dialog'
import { Field, useErrorFocus } from '../components/form'
import { Empty, ErrorView, Loading } from '../components/states'
import { isEmail, matches } from '../lib/format'
import { useAuth, useUser } from '../state/auth'
import { useToast } from '../state/toast'

export function UsersPage() {
  const me = useUser()
  const queryClient = useQueryClient()
  const toast = useToast()
  const users = useUsers()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<User | 'new' | null>(null)
  const [removing, setRemoving] = useState<User | null>(null)

  const remove = useAction({
    mutationFn: (id: string) => api.delete(`/users/${id}`),
    onSuccess: async () => {
      toast('Пользователь удалён')
      await queryClient.invalidateQueries({ queryKey: ['users'] })
      setRemoving(null)
    },
  })
  const removeError = remove.error && toApiError(remove.error)

  if (users.isPending) return <Loading />
  if (users.isError && !users.data) return <ErrorView error={users.error} onRetry={() => void users.refetch()} />

  // Параметр ?email= ищет только полное совпадение, поэтому часть адреса ищем в загруженном списке.
  const shown = users.data.filter((user) => matches(user.email, search))
  return (
    <div className="page">
      <div className="heading">
        <h1>Пользователи</h1>
        <button className="btn primary" onClick={() => setEditing('new')}>Добавить покупателя</button>
      </div>
      <input type="search" className="search" aria-label="Поиск по email" placeholder="Email" value={search} onChange={(event) => setSearch(event.target.value)} />
      {shown.length === 0 ? (
        <Empty title="Никого не нашлось"><button className="btn" onClick={() => setSearch('')}>Сбросить поиск</button></Empty>
      ) : (
        <ul className="rows">
          {shown.map((user) => (
            <li key={user.id}>
              <div>
                <strong>{user.name}</strong>
                <span className="muted">{user.email}</span>
              </div>
              {user.is_admin && <span className="badge">{user.id === me.id ? 'Администратор, это вы' : 'Администратор'}</span>}
              <div className="actions">
                <button className="btn" aria-label={`Изменить: ${user.name}`} onClick={() => setEditing(user)}>Изменить</button>
                {user.id !== me.id && <button className="btn danger-text" aria-label={`Удалить: ${user.name}`} onClick={() => { remove.reset(); setRemoving(user) }}>Удалить</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && <UserForm user={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {removing && (
        <Confirm
          title="Удалить пользователя?"
          action="Удалить"
          busy={remove.isPending}
          error={removeError ? (removeError.status === 409 ? 'У пользователя есть заказы. Сначала отмените их.' : removeError.message) : undefined}
          onConfirm={() => remove.mutate(removing.id)}
          onClose={() => setRemoving(null)}
        >
          {removing.name} ({removing.email}) больше не сможет войти в магазин.
        </Confirm>
      )}
    </div>
  )
}

function UserForm({ user, onClose }: { user?: User; onClose: () => void }) {
  const me = useUser()
  const { restore } = useAuth()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [form, setForm] = useState({ name: user?.name ?? '', email: user?.email ?? '', password: '' })
  const [errors, setErrors] = useState<FieldErrors>({})
  const ref = useErrorFocus(errors)
  const set = (name: keyof typeof form, value: string) => setForm((now) => ({ ...now, [name]: value }))

  const save = useAction({
    mutationFn: ({ name, email, password }: typeof form) =>
      user ? api.put<User>(`/users/${user.id}`, { name, email }) : api.post<User>('/users', { name, email, password }),
    onSuccess: async () => {
      toast(user ? 'Изменения сохранены' : 'Покупатель добавлен')
      if (user?.id === me.id) void restore()
      await queryClient.invalidateQueries({ queryKey: ['users'] })
      onClose()
    },
    onError: (cause) => {
      const error = toApiError(cause)
      setErrors(error.status === 409 ? { email: 'Этот email уже занят.' } : error.fields)
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    const data = { name: form.name.trim(), email: form.email.trim(), password: form.password }
    const found: FieldErrors = {}
    if (!data.name) found.name = 'Введите имя.'
    if (!isEmail(data.email)) found.email = 'Введите корректный email.'
    if (!user && data.password.length < 8) found.password = 'Минимум 8 символов.'
    else if (new TextEncoder().encode(data.password).length > 72) found.password = 'Слишком длинный пароль: предел 72 байта, русская буква занимает два.'
    setErrors(found)
    save.reset()
    if (!Object.keys(found).length) save.mutate(data)
  }

  const failure = save.error && toApiError(save.error)
  return (
    <Dialog title={user ? 'Изменить пользователя' : 'Новый покупатель'} busy={save.isPending} onClose={onClose}>
      <form ref={ref} noValidate autoComplete="off" onSubmit={submit}>
        {failure && failure.status !== 409 && <p className="form-error" role="alert">{failure.message}</p>}
        <Field label="Имя" error={errors.name}>
          {(control) => <input {...control} maxLength={120} value={form.name} onChange={(event) => set('name', event.target.value)} />}
        </Field>
        <Field label="Email" error={errors.email}>
          {(control) => <input {...control} type="email" maxLength={254} value={form.email} onChange={(event) => set('email', event.target.value)} />}
        </Field>
        {!user && (
          <Field label="Пароль" error={errors.password} hint="Минимум 8 символов. Передайте его покупателю.">
            {(control) => <input {...control} type="password" autoComplete="new-password" value={form.password} onChange={(event) => set('password', event.target.value)} />}
          </Field>
        )}
        <div className="actions end">
          <button type="button" className="btn" disabled={save.isPending} onClick={onClose}>Отмена</button>
          <button className="btn primary" disabled={save.isPending}>{save.isPending ? 'Сохраняем…' : 'Сохранить'}</button>
        </div>
      </form>
    </Dialog>
  )
}

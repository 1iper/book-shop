import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, toApiError, type FieldErrors } from '../api/client'
import { useAction } from '../api/useAction'
import { useBooks, useReference, type Reference } from '../api/queries'
import type { Entry } from '../api/types'
import { Confirm, Dialog } from '../components/Dialog'
import { Field, useErrorFocus } from '../components/form'
import { Empty, ErrorView, Loading } from '../components/states'
import { booksCount, matches } from '../lib/format'
import { categoryColors } from '../lib/palette'
import { useUser } from '../state/auth'
import { useToast } from '../state/toast'

const TEXT = {
  authors: { title: 'Авторы', add: 'Добавить автора', edit: 'Изменить автора', remove: 'Удалить автора?', filter: 'author_id', max: 160, search: 'Имя автора', empty: 'Авторов пока нет' },
  categories: { title: 'Категории', add: 'Добавить категорию', edit: 'Изменить категорию', remove: 'Удалить категорию?', filter: 'category_id', max: 100, search: 'Название категории', empty: 'Категорий пока нет' },
} as const

export function ReferencePage({ kind }: { kind: Reference }) {
  const text = TEXT[kind]
  const { is_admin } = useUser()
  const queryClient = useQueryClient()
  const toast = useToast()
  const rows = useReference(kind)
  const books = useBooks()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Entry | 'new' | null>(null)
  const [removing, setRemoving] = useState<Entry | null>(null)

  const counts = useMemo(() => {
    const result = new Map<string, number>()
    for (const book of books.data ?? []) result.set(book[text.filter], (result.get(book[text.filter]) ?? 0) + 1)
    return result
  }, [books.data, text.filter])
  const colors = useMemo(() => (kind === 'categories' ? categoryColors(rows.data ?? []) : null), [kind, rows.data])

  const remove = useAction({
    mutationFn: (id: string) => api.delete(`/${kind}/${id}`),
    onSuccess: async () => {
      toast('Запись удалена')
      await queryClient.invalidateQueries({ queryKey: [kind] })
      setRemoving(null)
    },
  })
  const removeError = remove.error && toApiError(remove.error)

  if (rows.isPending) return <Loading />
  if (rows.isError && !rows.data) return <ErrorView error={rows.error} onRetry={() => void rows.refetch()} />

  const shown = rows.data.filter((row) => matches(row.name, search))
  return (
    <div className="page">
      <div className="heading">
        <h1>{text.title}</h1>
        {is_admin && <button className="btn primary" onClick={() => setEditing('new')}>{text.add}</button>}
      </div>
      {rows.data.length > 0 && <input type="search" className="search" aria-label={text.search} placeholder={text.search} value={search} onChange={(event) => setSearch(event.target.value)} />}
      {shown.length === 0 ? (
        rows.data.length ? <Empty title="Ничего не нашлось"><button className="btn" onClick={() => setSearch('')}>Сбросить поиск</button></Empty> : <Empty title={text.empty} />
      ) : (
        <ul className="rows">
          {shown.map((row) => (
            <li key={row.id}>
              {colors && <i className="swatch" style={{ background: colors.get(row.id)?.bg }} />}
              <div>
                <strong>{row.name}</strong>
                {books.data && <Link to={`/?${text.filter}=${row.id}`}>{booksCount(counts.get(row.id) ?? 0)}</Link>}
              </div>
              {is_admin && (
                <div className="actions">
                  <button className="btn" aria-label={`Изменить: ${row.name}`} onClick={() => setEditing(row)}>Изменить</button>
                  <button className="btn danger-text" aria-label={`Удалить: ${row.name}`} onClick={() => { remove.reset(); setRemoving(row) }}>Удалить</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing && <EntryForm kind={kind} entry={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {removing && (
        <Confirm
          title={text.remove}
          action="Удалить"
          busy={remove.isPending}
          error={removeError ? (removeError.status === 409 ? 'К этой записи привязаны книги. Сначала перенесите или удалите их.' : removeError.message) : undefined}
          onConfirm={() => remove.mutate(removing.id)}
          onClose={() => setRemoving(null)}
        >
          «{removing.name}» будет удалена из справочника.
        </Confirm>
      )}
    </div>
  )
}

function EntryForm({ kind, entry, onClose }: { kind: Reference; entry?: Entry; onClose: () => void }) {
  const text = TEXT[kind]
  const queryClient = useQueryClient()
  const toast = useToast()
  const [name, setName] = useState(entry?.name ?? '')
  const [errors, setErrors] = useState<FieldErrors>({})
  const ref = useErrorFocus(errors)
  const save = useAction({
    mutationFn: (data: { name: string }) => (entry ? api.put<Entry>(`/${kind}/${entry.id}`, data) : api.post<Entry>(`/${kind}`, data)),
    onSuccess: async () => {
      toast(entry ? 'Изменения сохранены' : 'Запись добавлена')
      await queryClient.invalidateQueries({ queryKey: [kind] })
      onClose()
    },
    onError: (cause) => {
      const error = toApiError(cause)
      setErrors(error.status === 409 ? { name: 'Такое название уже есть.' } : error.fields)
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    save.reset()
    const value = name.trim()
    setErrors(value ? {} : { name: 'Заполните это поле.' })
    if (value) save.mutate({ name: value })
  }

  const failure = save.error && toApiError(save.error)
  return (
    <Dialog title={entry ? text.edit : text.add} busy={save.isPending} onClose={onClose}>
      <form ref={ref} noValidate onSubmit={submit}>
        {failure && failure.status !== 409 && <p className="form-error" role="alert">{failure.message}</p>}
        <Field label={text.search} error={errors.name}>
          {(control) => <input {...control} maxLength={text.max} value={name} onChange={(event) => setName(event.target.value)} />}
        </Field>
        <div className="actions end">
          <button type="button" className="btn" disabled={save.isPending} onClick={onClose}>Отмена</button>
          <button className="btn primary" disabled={save.isPending}>{save.isPending ? 'Сохраняем…' : 'Сохранить'}</button>
        </div>
      </form>
    </Dialog>
  )
}

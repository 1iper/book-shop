import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api, toApiError, type FieldErrors } from '../api/client'
import { useAction } from '../api/useAction'
import { useReference, type Reference } from '../api/queries'
import type { Book, BookWrite, Entry } from '../api/types'
import { useToast } from '../state/toast'
import { Dialog } from './Dialog'
import { Field, useErrorFocus } from './form'

const MAX_INT = 2147483647

/** Для правки передавайте свежую книгу: PUT перезаписывает и остаток. */
export function BookForm({ book, onClose }: { book?: Book; onClose: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [form, setForm] = useState({
    title: book?.title ?? '',
    author_id: book?.author_id ?? '',
    category_id: book?.category_id ?? '',
    publication_year: String(book?.publication_year ?? ''),
    price: book?.price.replace('.', ',') ?? '',
    stock_quantity: String(book?.stock_quantity ?? 0),
    description: book?.description ?? '',
  })
  const [errors, setErrors] = useState<FieldErrors>({})
  const ref = useErrorFocus(errors)
  const set = (name: keyof typeof form, value: string) => setForm((now) => ({ ...now, [name]: value }))

  const save = useAction({
    mutationFn: (data: BookWrite) => (book ? api.put<Book>(`/books/${book.id}`, data) : api.post<Book>('/books', data)),
    onSuccess: async (saved) => {
      toast(book ? 'Изменения сохранены' : `«${saved.title}» добавлена в каталог`)
      await queryClient.invalidateQueries({ queryKey: ['books'] })
      onClose()
    },
    onError: (error) => setErrors(toApiError(error).fields),
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    const found: FieldErrors = {}
    const title = form.title.trim()
    const price = form.price.trim().replace(',', '.')
    const year = Number(form.publication_year)
    const stock = Number(form.stock_quantity)
    const thisYear = new Date().getFullYear()
    if (!title) found.title = 'Введите название.'
    if (!form.author_id) found.author_id = 'Выберите автора.'
    if (!form.category_id) found.category_id = 'Выберите категорию.'
    if (!Number.isInteger(year) || year < 1 || year > thisYear) found.publication_year = `Целое число от 1 до ${thisYear}.`
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(price) || !/[1-9]/.test(price)) found.price = 'Больше нуля, до 8 цифр и 2 знаков после запятой.'
    if (!form.stock_quantity.trim() || !Number.isInteger(stock) || stock < 0 || stock > MAX_INT) found.stock_quantity = 'Целое число от 0.'
    setErrors(found)
    save.reset()
    if (Object.keys(found).length) return
    save.mutate({
      title,
      description: form.description.trim() || null,
      publication_year: year,
      price,
      stock_quantity: stock,
      author_id: form.author_id,
      category_id: form.category_id,
    })
  }

  const failure = save.error && toApiError(save.error)
  return (
    <Dialog title={book ? 'Изменить книгу' : 'Новая книга'} busy={save.isPending} onClose={onClose}>
      <form ref={ref} noValidate onSubmit={submit}>
        {failure && (
          <p className="form-error" role="alert">
            {failure.status === 409 ? 'Автор или категория уже удалены. Выберите другие.' : failure.message}
          </p>
        )}
        <Field label="Название" error={errors.title}>
          {(control) => <input {...control} maxLength={200} value={form.title} onChange={(e) => set('title', e.target.value)} />}
        </Field>
        <EntryField kind="authors" label="Автор" max={160} error={errors.author_id} value={form.author_id} onChange={(id) => set('author_id', id)} />
        <EntryField kind="categories" label="Категория" max={100} error={errors.category_id} value={form.category_id} onChange={(id) => set('category_id', id)} />
        <div className="columns">
          <Field label="Год издания" error={errors.publication_year}>
            {(control) => <input {...control} inputMode="numeric" value={form.publication_year} onChange={(e) => set('publication_year', e.target.value)} />}
          </Field>
          <Field label="Цена, ₽" error={errors.price}>
            {(control) => <input {...control} inputMode="decimal" placeholder="449,90" value={form.price} onChange={(e) => set('price', e.target.value)} />}
          </Field>
          <Field label="Остаток" error={errors.stock_quantity}>
            {(control) => <input {...control} inputMode="numeric" value={form.stock_quantity} onChange={(e) => set('stock_quantity', e.target.value)} />}
          </Field>
        </div>
        <Field label="Описание" error={errors.description} hint={`Необязательно. ${form.description.length} из 2000`}>
          {(control) => <textarea {...control} rows={4} maxLength={2000} value={form.description} onChange={(e) => set('description', e.target.value)} />}
        </Field>
        <div className="actions end">
          <button type="button" className="btn" disabled={save.isPending} onClick={onClose}>Отмена</button>
          <button className="btn primary" disabled={save.isPending}>{save.isPending ? 'Сохраняем…' : 'Сохранить'}</button>
        </div>
      </form>
    </Dialog>
  )
}

interface EntryFieldProps { kind: Reference; label: string; max: number; error?: string; value: string; onChange: (id: string) => void }

/** Список со встроенным созданием, чтобы не закрывать форму книги ради нового автора. */
function EntryField({ kind, label, max, error, value, onChange }: EntryFieldProps) {
  const queryClient = useQueryClient()
  const rows = useReference(kind)
  const [name, setName] = useState<string | null>(null)
  const create = useAction({
    mutationFn: (value: string) => api.post<Entry>(`/${kind}`, { name: value }),
    onSuccess: async (row) => {
      await queryClient.invalidateQueries({ queryKey: [kind] })
      onChange(row.id)
      setName(null)
    },
  })
  const submit = () => { if (name?.trim() && !create.isPending) create.mutate(name.trim()) }
  const failure = create.error && toApiError(create.error)
  const conflict = failure?.status === 409 ? 'Такое название уже есть. Выберите его в списке.' : failure?.fields.name ?? failure?.message

  if (name === null) {
    return (
      <Field label={label} error={error ?? (rows.isError ? 'Список не загрузился.' : undefined)}>
        {(control) => (
          <div className="inline">
            <select {...control} value={value} onChange={(e) => onChange(e.target.value)}>
              <option value="">{rows.isPending ? 'Загружаем…' : 'Выберите из списка'}</option>
              {rows.data?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
            <button type="button" className="btn" aria-label={`${label}: создать`} onClick={() => setName('')}>Создать</button>
          </div>
        )}
      </Field>
    )
  }
  return (
    <Field label={`${label}: новая запись`} error={conflict}>
      {(control) => (
        <div className="inline">
          <input
            {...control}
            autoFocus
            maxLength={max}
            value={name}
            onChange={(e) => { setName(e.target.value); create.reset() }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submit() } }}
          />
          <button type="button" className="btn primary" disabled={create.isPending || !name.trim()} onClick={submit}>Создать</button>
          <button type="button" className="btn" disabled={create.isPending} onClick={() => { setName(null); create.reset() }}>К списку</button>
        </div>
      )}
    </Field>
  )
}

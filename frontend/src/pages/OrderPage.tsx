import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, toApiError } from '../api/client'
import { useAction } from '../api/useAction'
import { useBooks, useOrder, useReference, useUsers } from '../api/queries'
import type { ItemWrite, Order } from '../api/types'
import { Cover } from '../components/Cover'
import { Confirm } from '../components/Dialog'
import { Stepper } from '../components/form'
import { ErrorView, Loading } from '../components/states'
import { dateTime, money, shortId, toMinor } from '../lib/format'
import { categoryColors } from '../lib/palette'
import { useUser } from '../state/auth'
import { MAX_LINES } from '../state/cart'
import { useToast } from '../state/toast'

export function OrderPage() {
  const { id = '' } = useParams()
  const user = useUser()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const query = useOrder(id)
  const books = useBooks()
  const categories = useReference('categories')
  const users = useUsers(user.is_admin)
  const colors = useMemo(() => categoryColors(categories.data ?? []), [categories.data])
  const [draft, setDraft] = useState<ItemWrite[] | null>(null)
  const [cancelling, setCancelling] = useState(false)

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['books'] })
    void queryClient.invalidateQueries({ queryKey: ['orders', 'list'] })
  }
  const save = useAction({
    mutationFn: (items: ItemWrite[]) => api.put<Order>(`/orders/${id}`, { items }),
    onSuccess: (order) => {
      queryClient.setQueryData(['orders', 'one', id], order)
      setDraft(null)
      toast('Заказ изменён')
    },
    onSettled: refresh,
  })
  const cancel = useAction({
    mutationFn: () => api.delete(`/orders/${id}`),
    onSuccess: () => {
      toast('Заказ отменён, книги вернулись на склад')
      navigate('/orders')
      queryClient.removeQueries({ queryKey: ['orders', 'one', id] })
    },
    onSettled: refresh,
  })

  const back = { to: '/orders', label: 'К заказам' }
  if (query.isPending) return <Loading />
  if (query.isError && !query.data) return <ErrorView error={query.error} onRetry={() => void query.refetch()} back={back} />

  const order = query.data
  const buyer = users.data?.find((row) => row.id === order.user_id)
  const original = new Map(order.items.map((item) => [item.book_id, item]))
  const catalog = new Map(books.data?.map((book) => [book.id, book]))
  const lines = (draft ?? order.items).map(({ book_id, quantity }) => {
    const book = catalog.get(book_id)
    const before = original.get(book_id)
    return {
      book_id, quantity, book,
      // Цена уже купленных позиций зафиксирована, для новых действует текущая.
      price: before?.unit_price ?? book?.price ?? '0',
      max: (book?.stock_quantity ?? 0) + (before?.quantity ?? 0),
    }
  })
  const estimate = lines.reduce((sum, line) => sum + toMinor(line.price) * BigInt(line.quantity), 0n)
  const changed = draft !== null && (draft.length !== order.items.length || draft.some((item) => original.get(item.book_id)?.quantity !== item.quantity))
  const addable = draft && books.data
    ? books.data.filter((book) => (book.stock_quantity > 0 || original.has(book.id)) && !draft.some((item) => item.book_id === book.id)).sort((a, b) => a.title.localeCompare(b.title, 'ru'))
    : []
  const change = (bookId: string, quantity: number) => setDraft((now) => now && now.map((item) => (item.book_id === bookId ? { ...item, quantity } : item)))
  const saveError = save.error && toApiError(save.error)

  return (
    <div className="page">
      <Link to="/orders" className="back">{user.is_admin ? 'Все заказы' : 'Мои заказы'}</Link>
      <h1>Заказ {shortId(order.id)}</h1>
      <p className="lead">{dateTime(order.created_at)}{buyer && `, ${buyer.name} (${buyer.email})`}</p>

      <div className="checkout">
        <div>
          <ul className="lines">
            {lines.map(({ book_id, quantity, book, price, max }) => (
              <li key={book_id}>
                <Link to={`/books/${book_id}`} tabIndex={-1} aria-hidden="true"><Cover id={book_id} title={book?.title ?? ''} swatch={book && colors.get(book.category_id)} /></Link>
                <div>
                  <Link to={`/books/${book_id}`} className="title">{book?.title ?? (books.isPending ? 'Загружаем…' : 'Книга')}</Link>
                  <span className="muted">{money(price)} за экземпляр</span>
                </div>
                {draft
                  ? <Stepper label={book?.title ?? 'книга'} value={quantity} max={max} disabled={save.isPending} onChange={(next) => change(book_id, next)} />
                  : <span className="quantity">{quantity} шт.</span>}
                <strong className="price">{money(toMinor(price) * BigInt(quantity))}</strong>
                {draft && (
                  <button className="link" disabled={save.isPending || draft.length === 1} aria-label={`Убрать: ${book?.title ?? 'книга'}`} onClick={() => setDraft(draft.filter((item) => item.book_id !== book_id))}>Убрать</button>
                )}
              </li>
            ))}
          </ul>
          {draft && draft.length === 1 && <p className="muted">Последнюю книгу убрать нельзя. Чтобы отказаться от всего, отмените заказ.</p>}
          {draft && draft.length < MAX_LINES && addable.length > 0 && (
            <select aria-label="Добавить книгу в заказ" value="" disabled={save.isPending} onChange={(event) => event.target.value && setDraft([...draft, { book_id: event.target.value, quantity: 1 }])}>
              <option value="">Добавить книгу…</option>
              {addable.map((book) => <option key={book.id} value={book.id}>{book.title}, {money(original.get(book.id)?.unit_price ?? book.price)}</option>)}
            </select>
          )}
        </div>

        <aside className="summary">
          <p>{changed ? 'Будет после сохранения' : 'Итого'}</p>
          <strong className="price">{money(changed ? estimate : order.total)}</strong>
          {saveError && <p className="form-error" role="alert">{saveError.message}</p>}
          {draft ? (
            <>
              <button className="btn primary wide" disabled={!changed || save.isPending} onClick={() => save.mutate(draft)}>{save.isPending ? 'Сохраняем…' : 'Сохранить'}</button>
              <button className="btn wide" disabled={save.isPending} onClick={() => { setDraft(null); save.reset() }}>Не менять</button>
            </>
          ) : (
            <>
              <button className="btn wide" disabled={!books.data} onClick={() => setDraft(order.items.map(({ book_id, quantity }) => ({ book_id, quantity })))}>Изменить заказ</button>
              <button className="btn danger-text wide" onClick={() => { cancel.reset(); setCancelling(true) }}>Отменить заказ</button>
            </>
          )}
        </aside>
      </div>

      {cancelling && (
        <Confirm title="Отменить заказ?" action="Отменить заказ" busy={cancel.isPending} error={cancel.error ? toApiError(cancel.error).message : undefined} onConfirm={() => cancel.mutate()} onClose={() => setCancelling(false)}>
          Заказ на {money(order.total)} будет удалён, а книги вернутся на склад.
        </Confirm>
      )}
    </div>
  )
}

import { useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, toApiError } from '../api/client'
import { useAction } from '../api/useAction'
import { useBooks, useReference } from '../api/queries'
import type { Order } from '../api/types'
import { Cover } from '../components/Cover'
import { Stepper } from '../components/form'
import { Empty, ErrorView, Loading } from '../components/states'
import { money, plural, toMinor } from '../lib/format'
import { categoryColors } from '../lib/palette'
import { useCart } from '../state/cart'
import { useToast } from '../state/toast'

export function CartPage() {
  const cart = useCart()
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const books = useBooks()
  const authors = useReference('authors')
  const categories = useReference('categories')
  const colors = useMemo(() => categoryColors(categories.data ?? []), [categories.data])

  const submit = useAction({
    mutationFn: () => api.post<Order>('/orders', { items: cart.items }),
    onSuccess: (order) => {
      queryClient.setQueryData(['orders', 'one', order.id], order)
      cart.clear()
      toast('Заказ оформлен')
      navigate(`/orders/${order.id}`)
    },
    // При отказе остатки могли измениться, а при обрыве связи заказ мог пройти.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['books'] })
      void queryClient.invalidateQueries({ queryKey: ['orders', 'list'] })
    },
  })

  if (cart.items.length === 0) {
    return <Empty title="Корзина пуста"><p>Добавьте книги из каталога, чтобы оформить заказ.</p><Link className="btn primary" to="/">В каталог</Link></Empty>
  }
  if (books.isPending) return <Loading />
  if (books.isError && !books.data) return <ErrorView error={books.error} onRetry={() => void books.refetch()} />

  const lines = cart.items.map((item) => ({ ...item, book: books.data.find((book) => book.id === item.book_id) }))
  const blocked = lines.some(({ book, quantity }) => !book || quantity > book.stock_quantity)
  const total = lines.reduce((sum, { book, quantity }) => sum + (book ? toMinor(book.price) * BigInt(quantity) : 0n), 0n)
  const failure = submit.error && toApiError(submit.error)

  return (
    <div className="page">
      <h1>Корзина</h1>
      <div className="checkout">
        <ul className="lines">
          {lines.map(({ book, book_id, quantity }) => (
            <li key={book_id}>
              {book ? (
                <>
                  <Link to={`/books/${book.id}`} tabIndex={-1} aria-hidden="true"><Cover id={book.id} title={book.title} swatch={colors.get(book.category_id)} /></Link>
                  <div>
                    <Link to={`/books/${book.id}`} className="title">{book.title}</Link>
                    <span className="muted">{authors.data?.find((row) => row.id === book.author_id)?.name}</span>
                    <span className="muted">{money(book.price)} за экземпляр</span>
                    {quantity > book.stock_quantity && (
                      <span className="error">
                        {book.stock_quantity === 0 ? 'Книга закончилась. Уберите её из корзины.' : `На складе осталось ${book.stock_quantity}. `}
                        {book.stock_quantity > 0 && <button className="link" onClick={() => cart.setQuantity(book.id, book.stock_quantity)}>Взять столько</button>}
                      </span>
                    )}
                  </div>
                  <Stepper label={book.title} value={quantity} max={book.stock_quantity} disabled={submit.isPending} onChange={(next) => cart.setQuantity(book.id, next)} />
                  <strong className="price">{money(toMinor(book.price) * BigInt(quantity))}</strong>
                </>
              ) : (
                <div className="error">Этой книги больше нет в каталоге. Уберите её из корзины.</div>
              )}
              <button className="link" disabled={submit.isPending} aria-label={`Убрать: ${book?.title ?? 'удалённая книга'}`} onClick={() => cart.setQuantity(book_id, 0)}>Убрать</button>
            </li>
          ))}
        </ul>
        <aside className="summary">
          <p>{plural(cart.count, 'экземпляр', 'экземпляра', 'экземпляров')}</p>
          <strong className="price">{money(total)}</strong>
          {failure && (
            <p className="form-error" role="alert">
              {failure.status === 0
                ? <>Связь прервалась. Проверьте <Link to="/orders">заказы</Link>, прежде чем отправлять ещё раз.</>
                : failure.message}
            </p>
          )}
          <button className="btn primary wide" disabled={blocked || submit.isPending} onClick={() => submit.mutate()}>
            {submit.isPending ? 'Оформляем…' : 'Оформить заказ'}
          </button>
          <button className="btn wide" disabled={submit.isPending} onClick={cart.clear}>Очистить корзину</button>
        </aside>
      </div>
    </div>
  )
}

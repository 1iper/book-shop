import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, toApiError } from '../api/client'
import { useAction } from '../api/useAction'
import { useBook, useReference } from '../api/queries'
import { AddToCart } from '../components/AddToCart'
import { BookForm } from '../components/BookForm'
import { Cover } from '../components/Cover'
import { Confirm } from '../components/Dialog'
import { ErrorView, Loading } from '../components/states'
import { money, plural } from '../lib/format'
import { categoryColors } from '../lib/palette'
import { useUser } from '../state/auth'
import { useCart } from '../state/cart'
import { useToast } from '../state/toast'

export function BookPage() {
  const { id = '' } = useParams()
  const { is_admin } = useUser()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const cart = useCart()
  const toast = useToast()
  const [mode, setMode] = useState<'view' | 'opening' | 'edit' | 'delete'>('view')
  const query = useBook(id)
  const authors = useReference('authors')
  const categories = useReference('categories')
  const colors = useMemo(() => categoryColors(categories.data ?? []), [categories.data])

  const remove = useAction({
    mutationFn: () => api.delete(`/books/${id}`),
    onSuccess: () => {
      cart.setQuantity(id, 0)
      toast('Книга удалена')
      navigate('/')
      queryClient.removeQueries({ queryKey: ['books', 'one', id] })
      void queryClient.invalidateQueries({ queryKey: ['books', 'list'] })
    },
  })

  // Остаток мог измениться из-за чужого заказа, поэтому перед правкой берём свежие данные.
  async function openEditor() {
    if (mode !== 'view') return
    setMode('opening')
    const { isSuccess, error } = await query.refetch()
    if (!isSuccess) toast(toApiError(error).message, 'error')
    setMode(isSuccess ? 'edit' : 'view')
  }

  if (query.isPending) return <Loading />
  if (query.isError && !query.data) return <ErrorView error={query.error} onRetry={() => void query.refetch()} back={{ to: '/', label: 'В каталог' }} />

  const book = query.data
  const author = authors.data?.find((row) => row.id === book.author_id)
  const category = categories.data?.find((row) => row.id === book.category_id)
  const removeError = remove.error && toApiError(remove.error)

  return (
    <article className="page book">
      <Cover id={book.id} title={book.title} author={author?.name} swatch={colors.get(book.category_id)} />
      <div>
        <Link to="/" className="back">Каталог</Link>
        <h1>{book.title}</h1>
        <p className="lead">{author && <Link to={`/?author_id=${author.id}`}>{author.name}</Link>}</p>
        <dl className="facts">
          <div><dt>Категория</dt><dd>{category ? <Link to={`/?category_id=${category.id}`}>{category.name}</Link> : '…'}</dd></div>
          <div><dt>Год издания</dt><dd>{book.publication_year}</dd></div>
          <div><dt>На складе</dt><dd>{book.stock_quantity ? plural(book.stock_quantity, 'экземпляр', 'экземпляра', 'экземпляров') : 'Нет в наличии'}</dd></div>
        </dl>
        <div className="offer">
          <strong className="price">{money(book.price)}</strong>
          <AddToCart book={book} />
          {cart.quantityOf(book.id) > 0 && <Link to="/cart">Перейти в корзину</Link>}
        </div>
        {book.description && <p className="description">{book.description}</p>}
        {is_admin && (
          <div className="actions admin">
            <button className="btn" aria-busy={mode === 'opening'} onClick={() => void openEditor()}>Изменить</button>
            <button className="btn danger-text" onClick={() => { remove.reset(); setMode('delete') }}>Удалить</button>
          </div>
        )}
      </div>
      {mode === 'edit' && <BookForm book={book} onClose={() => setMode('view')} />}
      {mode === 'delete' && (
        <Confirm
          title="Удалить книгу?"
          action="Удалить"
          busy={remove.isPending}
          error={removeError ? (removeError.status === 409 ? 'Книга есть в заказах, поэтому удалить её нельзя. Можно обнулить остаток.' : removeError.message) : undefined}
          onConfirm={() => remove.mutate()}
          onClose={() => setMode('view')}
        >
          «{book.title}» исчезнет из каталога. Вернуть её будет нельзя.
        </Confirm>
      )}
    </article>
  )
}

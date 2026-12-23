import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useBooks, useReference } from '../api/queries'
import type { Book } from '../api/types'
import { AddToCart } from '../components/AddToCart'
import { BookForm } from '../components/BookForm'
import { Cover, Shelf } from '../components/Cover'
import { Empty, ErrorView } from '../components/states'
import { booksCount, matches, money, toMinor } from '../lib/format'
import { categoryColors } from '../lib/palette'
import { useUser } from '../state/auth'

const byTitle = (a: Book, b: Book) => a.title.localeCompare(b.title, 'ru')
const byPrice = (a: Book, b: Book) => Number(toMinor(a.price) - toMinor(b.price))

const SORTS: Record<string, { label: string; compare: (a: Book, b: Book) => number }> = {
  title: { label: 'По названию', compare: byTitle },
  cheap: { label: 'Сначала дешевле', compare: byPrice },
  dear: { label: 'Сначала дороже', compare: (a, b) => byPrice(b, a) },
  new: { label: 'Сначала новые издания', compare: (a, b) => b.publication_year - a.publication_year },
}

export function CatalogPage() {
  const { is_admin } = useUser()
  // Фильтры хранятся в адресе: работают «Назад», обновление и ссылки.
  const [params, setParams] = useSearchParams()
  const [adding, setAdding] = useState(false)
  const title = params.get('title') ?? ''
  const author_id = params.get('author_id') ?? ''
  const category_id = params.get('category_id') ?? ''
  const available = params.get('available') ?? ''
  const sort = SORTS[params.get('sort') ?? ''] ? params.get('sort')! : 'title'

  const setParam = (name: string, value: string) => setParams((now) => {
    const next = new URLSearchParams(now)
    if (value) next.set(name, value)
    else next.delete(name)
    return next
  }, { replace: true })

  const [text, setText] = useState(title)
  const applied = useRef(title)
  useEffect(() => {
    if (title !== applied.current) {
      applied.current = title
      setText(title)
    }
  }, [title])
  useEffect(() => {
    if (text.trim() === applied.current) return
    const timer = setTimeout(() => {
      applied.current = text.trim()
      setParam('title', applied.current)
    }, 250)
    return () => clearTimeout(timer)
  })

  // Название ищем на клиенте: в базе с локалью C параметр ?title= различает регистр кириллицы.
  // Список всё равно приходит целиком, без пагинации.
  const books = useBooks({ author_id, category_id, available: available && 'true' })
  const authors = useReference('authors')
  const categories = useReference('categories')
  const colors = useMemo(() => categoryColors(categories.data ?? []), [categories.data])
  const authorNames = useMemo(() => new Map(authors.data?.map((row) => [row.id, row.name])), [authors.data])
  const sorted = useMemo(() => (books.data ?? []).filter((book) => matches(book.title, text)).sort(SORTS[sort].compare), [books.data, text, sort])

  const filtered = Boolean(text.trim() || author_id || category_id || available)
  const reset = () => { applied.current = ''; setText(''); setParams({}, { replace: true }) }

  return (
    <>
      <section className="hero">
        <div>
          <h1>Каталог</h1>
          <input
            type="search"
            aria-label="Поиск по названию"
            placeholder="Название книги"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
        <Shelf />
      </section>

      <div className="page">
        <div className="chips" role="group" aria-label="Категория">
          <button aria-pressed={!category_id} onClick={() => setParam('category_id', '')}>Все</button>
          {categories.data?.map(({ id, name }) => (
            <button key={id} aria-pressed={category_id === id} onClick={() => setParam('category_id', category_id === id ? '' : id)}>
              <i style={{ background: colors.get(id)?.bg }} />{name}
            </button>
          ))}
        </div>

        <div className="toolbar">
          <select aria-label="Автор" value={author_id} onChange={(event) => setParam('author_id', event.target.value)}>
            <option value="">Все авторы</option>
            {authors.data?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
          <select aria-label="Порядок" value={sort} onChange={(event) => setParam('sort', event.target.value === 'title' ? '' : event.target.value)}>
            {Object.entries(SORTS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <label className="check">
            <input type="checkbox" checked={Boolean(available)} onChange={(event) => setParam('available', event.target.checked ? 'true' : '')} />
            Только в наличии
          </label>
          <span className="muted grow" role="status">{books.data && booksCount(sorted.length)}</span>
          {is_admin && <button className="btn primary" onClick={() => setAdding(true)}>Добавить книгу</button>}
        </div>

        {(authors.isError || categories.isError) && !books.isError && (
          <p className="notice">
            Не удалось загрузить авторов или категории.{' '}
            <button className="link" onClick={() => { void authors.refetch(); void categories.refetch() }}>Повторить</button>
          </p>
        )}

        {books.isPending ? (
          <div className="grid" role="status" aria-label="Загружаем книги">
            {Array.from({ length: 10 }, (_, i) => <div key={i} className="skeleton" />)}
          </div>
        ) : books.isError ? (
          <>
            <ErrorView error={books.error} onRetry={() => void books.refetch()} />
            {filtered && <div className="state"><button className="btn" onClick={reset}>Сбросить фильтры</button></div>}
          </>
        ) : sorted.length === 0 ? (
          filtered
            ? <Empty title="По этим условиям книг нет"><button className="btn" onClick={reset}>Сбросить фильтры</button></Empty>
            : <Empty title="В каталоге пока нет книг"><p>{is_admin ? 'Добавьте первую книгу, и она появится на полке.' : 'Загляните позже.'}</p></Empty>
        ) : (
          <ul className={books.isPlaceholderData ? 'grid stale' : 'grid'}>
            {sorted.map((book) => (
              <li key={book.id} className="card">
                <Link to={`/books/${book.id}`}>
                  <Cover id={book.id} title={book.title} author={authorNames.get(book.author_id)} swatch={colors.get(book.category_id)} />
                  <h2>{book.title}</h2>
                </Link>
                <p className="muted">{authorNames.get(book.author_id) ?? '…'}, {book.publication_year}</p>
                <div className="buy">
                  <strong className="price">{money(book.price)}</strong>
                  <AddToCart book={book} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {adding && <BookForm onClose={() => setAdding(false)} />}
    </>
  )
}

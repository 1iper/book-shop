import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useBooks, useOrders, useUsers } from '../api/queries'
import { Empty, ErrorView, Loading } from '../components/states'
import { dateTime, money, plural, shortId } from '../lib/format'
import { useUser } from '../state/auth'

export function OrdersPage() {
  const user = useUser()
  const orders = useOrders()
  const books = useBooks()
  const users = useUsers(user.is_admin)
  const [buyer, setBuyer] = useState('')
  const titles = useMemo(() => new Map(books.data?.map((book) => [book.id, book.title])), [books.data])
  const names = useMemo(() => new Map(users.data?.map((row) => [row.id, row.name])), [users.data])

  if (orders.isPending) return <Loading />
  if (orders.isError && !orders.data) return <ErrorView error={orders.error} onRetry={() => void orders.refetch()} />

  const shown = buyer ? orders.data.filter((order) => order.user_id === buyer) : orders.data
  return (
    <div className="page">
      <div className="heading">
        <h1>{user.is_admin ? 'Все заказы' : 'Мои заказы'}</h1>
        {user.is_admin && orders.data.length > 0 && (
          <select aria-label="Покупатель" value={buyer} onChange={(event) => setBuyer(event.target.value)}>
            <option value="">Все покупатели</option>
            {users.data?.map(({ id, name, email }) => <option key={id} value={id}>{name} ({email})</option>)}
          </select>
        )}
      </div>
      {shown.length === 0 ? (
        buyer
          ? <Empty title="У этого покупателя нет заказов"><button className="btn" onClick={() => setBuyer('')}>Показать все</button></Empty>
          : <Empty title="Заказов пока нет"><p>Оформленные заказы появятся здесь.</p><Link className="btn primary" to="/">В каталог</Link></Empty>
      ) : (
        <ul className="orders">
          {shown.map((order) => (
            <li key={order.id}>
              <Link to={`/orders/${order.id}`}>
                <div>
                  <strong>{dateTime(order.created_at)}</strong>
                  <span className="muted">Заказ {shortId(order.id)}{user.is_admin && `, ${names.get(order.user_id) ?? 'покупатель…'}`}</span>
                </div>
                <p>
                  {order.items.slice(0, 3).map((item) => titles.get(item.book_id) ?? 'Книга').join(', ')}
                  {order.items.length > 3 && ` и ещё ${order.items.length - 3}`}
                </p>
                <span className="muted">{plural(order.items.reduce((sum, item) => sum + item.quantity, 0), 'экземпляр', 'экземпляра', 'экземпляров')}</span>
                <strong className="price">{money(order.total)}</strong>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useUser } from '../state/auth'
import { useCart } from '../state/cart'

export function Layout() {
  const user = useUser()
  const { count } = useCart()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <>
      <a className="skip" href="#content">К содержимому</a>
      <header className="topbar">
        <Link to="/" className="brand">Book Shop</Link>
        <button className="menu-btn" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>
          Меню
        </button>
        <nav id="nav" aria-label="Разделы" className={open ? 'open' : undefined}>
          <NavLink to="/" end>Каталог</NavLink>
          <NavLink to="/authors">Авторы</NavLink>
          <NavLink to="/categories">Категории</NavLink>
          <NavLink to="/orders">{user.is_admin ? 'Все заказы' : 'Мои заказы'}</NavLink>
          {user.is_admin && <NavLink to="/users">Пользователи</NavLink>}
          <NavLink to="/profile" className="me">{user.name}</NavLink>
        </nav>
        <Link to="/cart" className="cart-link" aria-label={`Корзина, экземпляров: ${count}`}>
          Корзина{count > 0 && <b>{count}</b>}
        </Link>
      </header>
      <main id="content" tabIndex={-1}><Outlet /></main>
    </>
  )
}

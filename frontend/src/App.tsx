import { QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { createQueryClient } from './api/queries'
import { Layout } from './components/Layout'
import { ErrorView, Forbidden, Loading, NotFound } from './components/states'
import { BookPage } from './pages/BookPage'
import { CartPage } from './pages/CartPage'
import { CatalogPage } from './pages/CatalogPage'
import { LoginPage } from './pages/LoginPage'
import { OrderPage } from './pages/OrderPage'
import { OrdersPage } from './pages/OrdersPage'
import { ProfilePage } from './pages/ProfilePage'
import { ReferencePage } from './pages/ReferencePage'
import { UsersPage } from './pages/UsersPage'
import { useAuth, useUser } from './state/auth'
import { CartProvider } from './state/cart'

export function App() {
  const { state, restore } = useAuth()
  switch (state.status) {
    case 'loading': return <main className="page"><Loading label="Открываем магазин" /></main>
    case 'error': return <main className="page"><ErrorView error={state.error} onRetry={restore} /></main>
    case 'guest': return <LoginPage expired={state.expired} />
    // key сбрасывает кэш запросов и корзину при смене пользователя.
    case 'user': return <Session key={state.user.id} />
  }
}

function Session() {
  const user = useUser()
  const [queryClient] = useState(createQueryClient)
  return (
    <QueryClientProvider client={queryClient}>
      <CartProvider userId={user.id}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<CatalogPage />} />
            <Route path="books/:id" element={<BookPage />} />
            <Route path="authors" element={<ReferencePage key="authors" kind="authors" />} />
            <Route path="categories" element={<ReferencePage key="categories" kind="categories" />} />
            <Route path="cart" element={<CartPage />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="orders/:id" element={<OrderPage />} />
            <Route path="users" element={user.is_admin ? <UsersPage /> : <Forbidden />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </CartProvider>
    </QueryClientProvider>
  )
}

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { ItemWrite } from '../api/types'

/** Ограничение API: не больше 100 разных книг в заказе. */
export const MAX_LINES = 100

const storageKey = (userId: string) => `book-shop:cart:${userId}`

export function forgetCart(userId: string) {
  try { sessionStorage.removeItem(storageKey(userId)) } catch { /* хранилище недоступно */ }
}

function load(userId: string): ItemWrite[] {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(storageKey(userId)) ?? '[]')
    if (!Array.isArray(saved)) return []
    return saved.filter((item): item is ItemWrite =>
      typeof item?.book_id === 'string' && Number.isInteger(item.quantity) && item.quantity > 0)
  } catch {
    return []
  }
}

interface Cart {
  items: ItemWrite[]
  count: number
  quantityOf: (bookId: string) => number
  /** Ноль убирает книгу из корзины. */
  setQuantity: (bookId: string, quantity: number) => void
  clear: () => void
}

const CartContext = createContext<Cart | null>(null)

/** Черновик живёт до закрытия вкладки и хранится отдельно для каждого пользователя. */
export function CartProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [items, setItems] = useState(() => load(userId))

  useEffect(() => {
    try { sessionStorage.setItem(storageKey(userId), JSON.stringify(items)) } catch { /* работаем без сохранения */ }
  }, [items, userId])

  const cart = useMemo<Cart>(() => ({
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    quantityOf: (bookId) => items.find((item) => item.book_id === bookId)?.quantity ?? 0,
    setQuantity: (bookId, quantity) => setItems((now) => {
      if (quantity <= 0) return now.filter((item) => item.book_id !== bookId)
      return now.some((item) => item.book_id === bookId)
        ? now.map((item) => (item.book_id === bookId ? { ...item, quantity } : item))
        : [...now, { book_id: bookId, quantity }]
    }),
    clear: () => setItems([]),
  }), [items])

  return <CartContext value={cart}>{children}</CartContext>
}

export function useCart(): Cart {
  const cart = useContext(CartContext)
  if (!cart) throw new Error('CartProvider is missing')
  return cart
}

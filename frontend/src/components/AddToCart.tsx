import type { Book } from '../api/types'
import { MAX_LINES, useCart } from '../state/cart'
import { useToast } from '../state/toast'
import { Stepper } from './form'

export function AddToCart({ book }: { book: Book }) {
  const cart = useCart()
  const toast = useToast()
  const quantity = cart.quantityOf(book.id)

  if (quantity > 0) {
    return <Stepper label={book.title} value={quantity} max={book.stock_quantity} onChange={(next) => cart.setQuantity(book.id, next)} />
  }
  if (book.stock_quantity === 0) return <button className="btn" disabled>Нет в наличии</button>
  return (
    <button
      className="btn primary"
      aria-label={`В корзину: ${book.title}`}
      onClick={() => {
        if (cart.items.length >= MAX_LINES) return toast(`В одном заказе может быть не больше ${MAX_LINES} разных книг.`, 'error')
        cart.setQuantity(book.id, 1)
        toast(`«${book.title}» в корзине`)
      }}
    >
      В корзину
    </button>
  )
}

export interface User { id: string; email: string; name: string; is_admin: boolean }
export interface Entry { id: string; name: string }

/** Цены приходят и уходят десятичными строками: «449.90». */
export interface BookWrite {
  title: string
  description: string | null
  publication_year: number
  price: string
  stock_quantity: number
  author_id: string
  category_id: string
}
export interface Book extends BookWrite { id: string }

export interface ItemWrite { book_id: string; quantity: number }
export interface OrderItem extends ItemWrite { unit_price: string }
export interface Order {
  id: string
  user_id: string
  created_at: string
  items: OrderItem[]
  total: string
}

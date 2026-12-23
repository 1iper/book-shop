import { keepPreviousData, QueryClient, useQuery } from '@tanstack/react-query'
import { api, ApiError } from './client'
import type { Book, Entry, Order, User } from './types'

export const createQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      // Без сети сразу показываем ошибку, а не вечную загрузку.
      networkMode: 'always',
      retry: (count, error) => count < 1 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
    },
    mutations: { networkMode: 'always' },
  },
})

export interface BookFilters { author_id?: string; category_id?: string; available?: string }

export function useBooks(filters: BookFilters = {}) {
  const query = new URLSearchParams(
    Object.entries(filters).filter((pair): pair is [string, string] => Boolean(pair[1])),
  ).toString()
  return useQuery({
    queryKey: ['books', 'list', query],
    queryFn: ({ signal }) => api.get<Book[]>(`/books${query && `?${query}`}`, signal),
    placeholderData: keepPreviousData,
  })
}

export const useBook = (id: string) => useQuery({
  queryKey: ['books', 'one', id],
  queryFn: ({ signal }) => api.get<Book>(`/books/${encodeURIComponent(id)}`, signal),
})

export type Reference = 'authors' | 'categories'

const byName = (rows: Entry[]) => [...rows].sort((a, b) => a.name.localeCompare(b.name, 'ru'))

export const useReference = (kind: Reference) => useQuery({
  queryKey: [kind],
  queryFn: ({ signal }) => api.get<Entry[]>(`/${kind}`, signal),
  select: byName,
})

const newestFirst = (rows: Order[]) => [...rows].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))

export const useOrders = () => useQuery({
  queryKey: ['orders', 'list'],
  queryFn: ({ signal }) => api.get<Order[]>('/orders', signal),
  select: newestFirst,
})

export const useOrder = (id: string) => useQuery({
  queryKey: ['orders', 'one', id],
  queryFn: ({ signal }) => api.get<Order>(`/orders/${encodeURIComponent(id)}`, signal),
})

const usersByName = (rows: User[]) => [...rows].sort((a, b) => a.name.localeCompare(b.name, 'ru'))

export const useUsers = (enabled = true) => useQuery({
  queryKey: ['users'],
  queryFn: ({ signal }) => api.get<User[]>('/users', signal),
  select: usersByName,
  enabled,
})

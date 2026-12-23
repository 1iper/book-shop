import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, onUnauthorized, toApiError, type ApiError } from '../api/client'
import type { User } from '../api/types'
import { forgetCart } from './cart'

type AuthState =
  | { status: 'loading' }
  | { status: 'error'; error: ApiError }
  | { status: 'guest'; expired: boolean }
  | { status: 'user'; user: User }

interface Auth {
  state: AuthState
  restore: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  const restore = useCallback(async () => {
    try {
      const user = await api.get<User>('/users/me')
      setState({ status: 'user', user })
    } catch (cause) {
      const error = toApiError(cause)
      setState((now) => {
        // Работающую сессию закрывает обработчик 401, а не временный сбой связи.
        if (now.status === 'user' || now.status === 'guest') return now
        return error.status === 401 ? { status: 'guest', expired: false } : { status: 'error', error }
      })
    }
  }, [])

  useEffect(() => {
    onUnauthorized(() => setState((now) => (now.status === 'user' ? { status: 'guest', expired: true } : now)))
    void restore()
    // В соседней вкладке могли выйти или войти под другим именем: cookie общая.
    const recheck = () => { if (document.visibilityState === 'visible') void restore() }
    document.addEventListener('visibilitychange', recheck)
    return () => document.removeEventListener('visibilitychange', recheck)
  }, [restore])

  const userId = state.status === 'user' ? state.user.id : null
  const auth = useMemo<Auth>(() => ({
    state,
    restore,
    login: async (email, password) => {
      const user = await api.post<User>('/auth/login', { email, password })
      setState({ status: 'user', user })
    },
    logout: async () => {
      await api.post('/auth/logout')
      if (userId) forgetCart(userId)
      setState({ status: 'guest', expired: false })
    },
  }), [state, restore, userId])

  return <AuthContext value={auth}>{children}</AuthContext>
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('AuthProvider is missing')
  return auth
}

/** Только для экранов внутри открытой сессии. */
export function useUser(): User {
  const { state } = useAuth()
  if (state.status !== 'user') throw new Error('No active user')
  return state.user
}

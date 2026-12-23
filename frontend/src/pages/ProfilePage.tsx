import { useState } from 'react'
import { toApiError } from '../api/client'
import { useAuth, useUser } from '../state/auth'
import { useToast } from '../state/toast'
import { useNavigate } from 'react-router-dom'

export function ProfilePage() {
  const user = useUser()
  const { logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)

  async function leave() {
    setBusy(true)
    try {
      await logout()
      navigate('/', { replace: true })
    } catch (error) {
      toast(toApiError(error).message, 'error')
      setBusy(false)
    }
  }

  return (
    <div className="page narrow">
      <h1>{user.name}</h1>
      <dl className="facts">
        <div><dt>Email</dt><dd>{user.email}</dd></div>
        <div><dt>Роль</dt><dd>{user.is_admin ? 'Администратор' : 'Покупатель'}</dd></div>
      </dl>
      {!user.is_admin && <p className="muted">Изменить имя или email может администратор магазина.</p>}
      <button className="btn primary" disabled={busy} onClick={() => void leave()}>{busy ? 'Выходим…' : 'Выйти'}</button>
    </div>
  )
}

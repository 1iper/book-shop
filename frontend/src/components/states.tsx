import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { toApiError } from '../api/client'

export function Loading({ label = 'Загружаем' }: { label?: string }) {
  return <div className="state" role="status"><span className="spinner" aria-hidden="true" />{label}…</div>
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="state"><h2>{title}</h2>{children}</div>
}

interface ErrorViewProps { error: unknown; onRetry?: () => void; back?: { to: string; label: string } }

export function ErrorView({ error, onRetry, back }: ErrorViewProps) {
  const { status, message } = toApiError(error)
  const title = status === 0 ? 'Сервер недоступен'
    : status === 403 ? 'Недостаточно прав'
    : status === 404 || status === 422 ? 'Ничего не найдено'
    : 'Не удалось загрузить данные'
  return (
    <div className="state" role="alert">
      <h2>{title}</h2>
      <p>{status === 422 ? 'Похоже, ссылка неполная или устарела.' : message}</p>
      <div className="actions">
        {onRetry && status !== 404 && status !== 422 && status !== 403 &&
          <button className="btn primary" onClick={onRetry}>Повторить</button>}
        {back && <Link className="btn" to={back.to}>{back.label}</Link>}
      </div>
    </div>
  )
}

export const Forbidden = () => (
  <Empty title="Недостаточно прав">
    <p>Этот раздел доступен только администратору.</p>
    <Link className="btn" to="/">В каталог</Link>
  </Empty>
)

export const NotFound = () => (
  <Empty title="Такой страницы нет">
    <p>Проверьте адрес или начните с каталога.</p>
    <Link className="btn" to="/">В каталог</Link>
  </Empty>
)

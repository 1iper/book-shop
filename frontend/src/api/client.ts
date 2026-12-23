export type FieldErrors = Record<string, string>

/** status 0 означает, что ответа от API не было. */
export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly fields: FieldErrors = {}) {
    super(message)
  }
}

const DETAILS: Record<string, string> = {
  'Login required': 'Нужно войти в магазин.',
  'Invalid email or password': 'Неверный email или пароль.',
  'Administrator access required': 'Это действие доступно только администратору.',
  'Resource not found': 'Запись не найдена. Возможно, её уже удалили.',
  'Book not found': 'Одной из книг больше нет в каталоге.',
  'Order not found': 'Заказ не найден. Возможно, его уже отменили.',
  'Email already registered': 'Этот email уже занят.',
  'Insufficient stock': 'На складе не хватает экземпляров. Уменьшите количество.',
  'Stock limit exceeded': 'Остаток книги превысит допустимый предел.',
  'Cannot delete your active administrator': 'Нельзя удалить учётную запись, под которой вы вошли.',
  'Duplicate value or conflicting reference':
    'Такое значение уже есть, или запись связана с другими данными.',
}

const FALLBACK: Record<number, string> = {
  401: 'Нужно войти в магазин.',
  403: 'Недостаточно прав.',
  404: 'Запись не найдена.',
  409: 'Данные конфликтуют с текущим состоянием магазина.',
  422: 'Проверьте заполнение формы.',
}

const OFFLINE = 'Нет связи с сервером. Проверьте, что API запущен, и повторите.'

interface Issue { loc: (string | number)[]; msg: string; type: string; ctx?: Record<string, unknown> }

function describe({ type, msg, ctx = {} }: Issue): string {
  switch (type) {
    case 'missing': return 'Заполните это поле.'
    case 'string_too_short': return ctx.min_length === 1 ? 'Заполните это поле.' : `Минимум символов: ${ctx.min_length}.`
    case 'string_too_long': return `Максимум символов: ${ctx.max_length}.`
    case 'too_short': return ctx.min_length === 1 ? 'Заполните это поле.' : `Минимум: ${ctx.min_length}.`
    case 'too_long': return `Максимум: ${ctx.max_length}.`
    case 'greater_than': return `Должно быть больше ${ctx.gt}.`
    case 'greater_than_equal': return `Не меньше ${ctx.ge}.`
    case 'less_than_equal': return `Не больше ${ctx.le}.`
    case 'decimal_max_places': return 'Не больше двух знаков после запятой.'
    case 'decimal_max_digits':
    case 'decimal_whole_digits': return 'Слишком большое число.'
    case 'decimal_parsing':
    case 'int_parsing':
    case 'int_from_float':
    case 'int_type': return 'Введите число.'
    case 'uuid_parsing':
    case 'uuid_type': return 'Выберите значение из списка.'
  }
  if (msg.includes('email address')) return 'Введите корректный email.'
  if (msg.includes('72 UTF-8 bytes')) return 'Пароль длиннее 72 байт.'
  if (msg.includes('in the future')) return 'Год ещё не наступил.'
  return msg
}

function parseError(status: number, text: string): ApiError {
  let detail: unknown
  try {
    detail = (JSON.parse(text) as { detail?: unknown }).detail
  } catch {
    // Прокси Vite отвечает 500 с пустым телом, когда бэкенд не запущен.
    if ((status === 500 && !text) || [502, 503, 504].includes(status)) return new ApiError(0, OFFLINE)
  }
  if (typeof detail === 'string') return new ApiError(status, DETAILS[detail] ?? detail)
  if (Array.isArray(detail)) {
    const fields: FieldErrors = {}
    for (const issue of detail as Issue[]) {
      const name = issue.loc?.[1]
      if (typeof name === 'string') fields[name] ??= describe(issue)
    }
    return new ApiError(status, FALLBACK[422], fields)
  }
  return new ApiError(status, FALLBACK[status] ?? 'Что-то пошло не так. Повторите попытку.')
}

let unauthorized = () => {}
export const onUnauthorized = (handler: () => void) => { unauthorized = handler }

async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let status: number, ok: boolean, text: string
  try {
    const response = await fetch(`/api${path}`, {
      method,
      signal,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    ;({ status, ok } = response)
    text = status === 204 ? '' : await response.text()
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, OFFLINE)
  }
  if (ok) return (text ? JSON.parse(text) : undefined) as T
  if (status === 401 && path !== '/auth/login') unauthorized()
  throw parseError(status, text)
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>('GET', path, undefined, signal),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  delete: (path: string) => request<void>('DELETE', path),
}

export const toApiError = (error: unknown): ApiError =>
  error instanceof ApiError ? error : new ApiError(-1, 'Что-то пошло не так. Повторите попытку.')

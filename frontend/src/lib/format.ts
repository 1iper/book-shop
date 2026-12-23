/** Деньги считаем в копейках через BigInt, чтобы не терять точность. */
export function toMinor(price: string): bigint {
  const [whole, fraction = ''] = price.split('.')
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0').slice(0, 2))
}

// API хранит цену без валюты. Знак валюты меняется здесь.
const CURRENCY = '₽'

export function money(value: string | bigint): string {
  const minor = typeof value === 'bigint' ? value : toMinor(value)
  const whole = (minor / 100n).toString().replace(/\B(?=(\d{3})+$)/g, '\u00a0')
  return `${whole},${(minor % 100n).toString().padStart(2, '0')}\u00a0${CURRENCY}`
}

export function plural(count: number, one: string, few: string, many: string): string {
  const form = new Intl.PluralRules('ru').select(count)
  return `${count.toLocaleString('ru')}\u00a0${form === 'one' ? one : form === 'few' ? few : many}`
}

export const booksCount = (count: number) => plural(count, 'книга', 'книги', 'книг')

const dateFormat = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
export const dateTime = (iso: string) => dateFormat.format(new Date(iso))

/** У заказа в API нет номера, показываем начало UUID. */
export const shortId = (id: string) => id.slice(0, 8)

const fold = (text: string) => text.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е')

/** Поиск по части строки без учёта регистра и разницы «е/ё». */
export const matches = (text: string, query: string) => fold(text).includes(fold(query))

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

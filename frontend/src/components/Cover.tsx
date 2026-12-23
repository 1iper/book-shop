import type { CSSProperties, ReactNode } from 'react'
import { hash, SWATCHES, type Swatch } from '../lib/palette'

/** Рисунок занимает нижнюю половину поля 200×300, верх остаётся названию. */
const ART: ((swatch: Swatch, letter: string) => ReactNode)[] = [
  ({ accent }) => <circle cx="150" cy="262" r="104" fill={accent} />,
  ({ accent }) => [3, 6, 10, 15, 21, 28].map((height, i) => (
    <rect key={i} x="0" y={[166, 180, 197, 218, 244, 276][i]} width="200" height={height} fill={accent} />
  )),
  ({ accent }, letter) => <text x="194" y="330" textAnchor="end" fontSize="230" fontWeight="700" fill={accent}>{letter}</text>,
  ({ accent }) => [125, 97, 69, 41].map((radius) => (
    <circle key={radius} cx="0" cy="300" r={radius} fill="none" stroke={accent} strokeWidth="13" />
  )),
  ({ accent, fg }) => <><path d="M0 300V228L200 158v142z" fill={accent} /><path d="M0 300v-20l200-70v90z" fill={fg} /></>,
  ({ accent, fg }) => <><path d="M100 196 22 172v98l78 24z" fill={accent} /><path d="m100 196 78-24v98l-78 24z" fill={fg} /></>,
]

function titleSize(title: string): number {
  const byLength = title.length <= 14 ? 16 : title.length <= 32 ? 12.5 : title.length <= 70 ? 9.5 : 7
  const longestWord = Math.max(1, ...title.split(/\s+/).map((word) => word.length))
  return Math.max(6, Math.min(byLength, 82 / (longestWord * 0.6)))
}

interface CoverProps { id: string; title: string; author?: string; swatch?: Swatch }

/** Обложек в API нет. Рисуем типографическую: цвет от категории, рисунок от книги. */
export function Cover({ id, title, author, swatch = SWATCHES[5] }: CoverProps) {
  const art = ART[hash(id) % ART.length]
  return (
    <div className="cover" aria-hidden="true" style={{ background: swatch.bg, color: swatch.fg } as CSSProperties}>
      <svg viewBox="0 0 200 300">{art(swatch, title.trim().charAt(0).toUpperCase())}</svg>
      <strong style={{ fontSize: `${titleSize(title)}cqw` }}>{title}</strong>
      {author && <span>{author}</span>}
    </div>
  )
}

const SPINES = [[30, 82], [18, 94], [40, 74], [24, 88], [14, 66], [34, 97], [22, 79], [44, 86], [16, 92], [28, 70], [36, 90], [20, 81]]

/** Полка с корешками для бордовых полей. */
export function Shelf() {
  return (
    <div className="shelf" aria-hidden="true">
      {SPINES.map(([width, height], i) => {
        const { bg, accent } = SWATCHES[(i * 7 + 2) % SWATCHES.length]
        return <i key={i} style={{ flexGrow: width, height: `${height}%`, background: `linear-gradient(${accent}, ${accent}) 0 14% / 100% 5px no-repeat, linear-gradient(${accent}, ${accent}) 0 82% / 100% 9px no-repeat, ${bg}` }} />
      })}
    </div>
  )
}

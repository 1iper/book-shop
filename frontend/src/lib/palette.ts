import type { Entry } from '../api/types'

export interface Swatch { bg: string; fg: string; accent: string }

export const SWATCHES: Swatch[] = [
  { bg: '#c8102e', fg: '#fff5ec', accent: '#ffc93c' },
  { bg: '#123c8c', fg: '#f2f5ff', accent: '#ff8a5c' },
  { bg: '#ffc93c', fg: '#2b1608', accent: '#c8102e' },
  { bg: '#0e6b5c', fg: '#effcf6', accent: '#ffd166' },
  { bg: '#f4a6c0', fg: '#3d0a20', accent: '#8c1c4a' },
  { bg: '#2a2340', fg: '#f1ecff', accent: '#b79bff' },
  { bg: '#f26a1b', fg: '#2a0f00', accent: '#ffe3c2' },
  { bg: '#a8d3e6', fg: '#0d2b3a', accent: '#e5482d' },
  { bg: '#55752a', fg: '#f8ffe9', accent: '#e7f08a' },
  { bg: '#7d4e31', fg: '#fff3e6', accent: '#f6c28b' },
]

export function hash(text: string): number {
  let value = 2166136261
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619)
  return value >>> 0
}

/** Цвет закреплён за категорией. Пока категорий не больше десяти, цвета не повторяются. */
export function categoryColors(categories: Entry[]): Map<string, Swatch> {
  const taken = new Set<number>()
  const result = new Map<string, Swatch>()
  for (const { id } of [...categories].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    let index = hash(id) % SWATCHES.length
    if (taken.size === SWATCHES.length) taken.clear()
    while (taken.has(index)) index = (index + 1) % SWATCHES.length
    taken.add(index)
    result.set(id, SWATCHES[index])
  }
  return result
}

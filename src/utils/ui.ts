import type { ItemDef, Rarity } from '../types/game'

export const RARITY_STYLE: Record<Rarity, { border: string; text: string; bg: string }> = {
  common: { border: 'border-slate-500', text: 'text-slate-300', bg: 'bg-slate-800' },
  rare: { border: 'border-sky-400', text: 'text-sky-300', bg: 'bg-sky-950' },
  unique: { border: 'border-purple-400', text: 'text-purple-300', bg: 'bg-purple-950' },
  legendary: { border: 'border-amber-400', text: 'text-amber-300', bg: 'bg-amber-950' },
  mythic: { border: 'border-rose-400', text: 'text-rose-300', bg: 'bg-rose-950' },
}

export function itemStatLine(d: ItemDef, plus = 0) {
  const parts: string[] = []
  if (d.atk) parts.push(`ATK ${d.atk + plus * 2}`)
  if (d.def) parts.push(`DEF ${d.def + plus}`)
  if (d.bagSlots) parts.push(`${d.bagSlots} slots`)
  if (d.heal) parts.push(d.heal > 999 ? 'Full heal' : `+${d.heal} HP`)
  if (d.element) parts.push(d.element.toUpperCase())
  Object.entries(d.bonus ?? {}).forEach(([k, v]) => parts.push(`${k} +${v}`))
  return parts.join(' · ')
}

export const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`

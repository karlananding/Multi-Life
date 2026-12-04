import type { ItemDef, Rarity } from '../types/game'

export const RARITY_STYLE: Record<Rarity, { border: string; text: string; bg: string; glow: string; spark: string | null }> = {
  common: { border: 'border-slate-500', text: 'text-slate-300', bg: 'bg-slate-800', glow: '', spark: null },
  rare: { border: 'border-sky-400', text: 'text-sky-300', bg: 'bg-sky-950', glow: 'shadow-[inset_0_0_8px_rgba(56,189,248,0.55)]', spark: null },
  unique: { border: 'border-purple-400', text: 'text-purple-300', bg: 'bg-purple-950', glow: 'shadow-[inset_0_0_10px_rgba(192,132,252,0.7),0_0_6px_rgba(192,132,252,0.4)]', spark: '#c084fc' },
  legendary: { border: 'border-amber-400', text: 'text-amber-300', bg: 'bg-amber-950', glow: 'shadow-[inset_0_0_12px_rgba(251,191,36,0.8),0_0_10px_rgba(251,191,36,0.5)]', spark: '#fbbf24' },
  mythic: { border: 'border-rose-400', text: 'text-rose-300', bg: 'bg-rose-950', glow: 'shadow-[inset_0_0_14px_rgba(251,113,133,0.9),0_0_14px_rgba(251,113,133,0.6)]', spark: '#fb7185' },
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

/** Full rarity frame: border + background + inner glow. */
export const rarityFrame = (r: Rarity) => `${RARITY_STYLE[r].border} ${RARITY_STYLE[r].bg} ${RARITY_STYLE[r].glow}`

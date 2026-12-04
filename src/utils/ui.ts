import type { ItemDef, Rarity } from '../types/game'

/** 6-tier rarity styling: Common, Rare, Epic, Unique, Legendary, Mythic. */
export const RARITY_STYLE: Record<Rarity, { border: string; text: string; bg: string; glow: string; spark: string | null; label: string }> = {
  common: { label: 'Common', border: 'border-slate-500', text: 'text-slate-300', bg: 'bg-slate-800', glow: '', spark: null },
  rare: { label: 'Rare', border: 'border-sky-400', text: 'text-sky-300', bg: 'bg-sky-950', glow: 'shadow-[inset_0_0_8px_rgba(56,189,248,0.55)]', spark: '#38bdf8' },
  epic: { label: 'Epic', border: 'border-emerald-400', text: 'text-emerald-300', bg: 'bg-emerald-950', glow: 'shadow-[inset_0_0_9px_rgba(52,211,153,0.65),0_0_4px_rgba(52,211,153,0.35)]', spark: '#34d399' },
  unique: { label: 'Unique', border: 'border-purple-400', text: 'text-purple-300', bg: 'bg-purple-950', glow: 'shadow-[inset_0_0_10px_rgba(192,132,252,0.7),0_0_6px_rgba(192,132,252,0.4)]', spark: '#c084fc' },
  legendary: { label: 'Legendary', border: 'border-amber-400', text: 'text-amber-300', bg: 'bg-amber-950', glow: 'shadow-[inset_0_0_12px_rgba(251,191,36,0.8),0_0_10px_rgba(251,191,36,0.5)]', spark: '#fbbf24' },
  mythic: { label: 'Mythic', border: 'border-rose-400', text: 'text-rose-300', bg: 'bg-rose-950', glow: 'shadow-[inset_0_0_14px_rgba(251,113,133,0.9),0_0_14px_rgba(251,113,133,0.6)]', spark: '#fb7185' },
}

export const CARD_RARITY_STYLE = {
  common: { border: 'border-slate-500', label: 'Common', text: 'text-slate-300', glow: '' },
  rare: { border: 'border-sky-400', label: 'Rare', text: 'text-sky-300', glow: 'shadow-[0_0_14px_rgba(56,189,248,0.45)]' },
  epic: { border: 'border-fuchsia-400', label: 'Epic', text: 'text-fuchsia-300', glow: 'shadow-[0_0_20px_rgba(232,121,249,0.6)]' },
} as const

/** Reveal time per slot in seconds, scaling with rarity (Common 0.3s → Mythic 1.5s). */
export const REVEAL_SECONDS: Record<Rarity, number> = { common: 0.3, rare: 0.5, epic: 0.75, unique: 1.0, legendary: 1.25, mythic: 1.5 }
export const EMPTY_REVEAL_SECONDS = 0.3

export function itemStatLine(d: ItemDef, plus = 0) {
  const parts: string[] = []
  if (d.atk) parts.push(`ATK ${d.atk + plus * 2}`)
  if (d.def) parts.push(`DEF ${d.def + plus}`)
  if (d.bagSlots) parts.push(`${d.bagSlots} slots`)
  if (d.heal) parts.push(d.heal > 999 ? 'Full heal' : `+${d.heal} HP`)
  if (d.mp) parts.push(`+${d.mp} MP`)
  if (d.element) parts.push(d.element.toUpperCase())
  Object.entries(d.bonus ?? {}).forEach(([k, v]) => parts.push(`${k} +${v}`))
  return parts.join(' · ')
}

export const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`

/** Full rarity frame: border + background + inner glow. */
export const rarityFrame = (r: Rarity) => `${RARITY_STYLE[r].border} ${RARITY_STYLE[r].bg} ${RARITY_STYLE[r].glow}`

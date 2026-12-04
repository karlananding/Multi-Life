import type { ContainerKind, Element, EquipSlot, ItemDef, Rarity } from '../types/game'

/** Silhouette icons for empty equipment slots. */
export const SLOT_ICON: Record<EquipSlot, string> = { weapon: '🗡️', armor: '🦺', helmet: '⛑️', accessory: '💍', bag: '🎒' }

/** 6-tier rarity styling. Rare = green (#22c55e), Epic = blue (#3b82f6). */
export const RARITY_STYLE: Record<Rarity, { border: string; text: string; bg: string; glow: string; spark: string | null; label: string; hex: string }> = {
  common: { label: 'Common', hex: '#94a3b8', border: 'border-slate-500', text: 'text-slate-300', bg: 'bg-slate-800', glow: '', spark: null },
  rare: { label: 'Rare', hex: '#22c55e', border: 'border-green-500', text: 'text-green-400', bg: 'bg-green-950', glow: 'shadow-[inset_0_0_8px_rgba(34,197,94,0.6)]', spark: '#22c55e' },
  epic: { label: 'Epic', hex: '#3b82f6', border: 'border-blue-500', text: 'text-blue-400', bg: 'bg-blue-950', glow: 'shadow-[inset_0_0_9px_rgba(59,130,246,0.7),0_0_4px_rgba(59,130,246,0.4)]', spark: '#3b82f6' },
  unique: { label: 'Unique', hex: '#c084fc', border: 'border-purple-400', text: 'text-purple-300', bg: 'bg-purple-950', glow: 'shadow-[inset_0_0_10px_rgba(192,132,252,0.7),0_0_6px_rgba(192,132,252,0.4)]', spark: '#c084fc' },
  legendary: { label: 'Legendary', hex: '#fbbf24', border: 'border-amber-400', text: 'text-amber-300', bg: 'bg-amber-950', glow: 'shadow-[inset_0_0_12px_rgba(251,191,36,0.8),0_0_10px_rgba(251,191,36,0.5)]', spark: '#fbbf24' },
  mythic: { label: 'Mythic', hex: '#fb7185', border: 'border-rose-400', text: 'text-rose-300', bg: 'bg-rose-950', glow: 'shadow-[inset_0_0_14px_rgba(251,113,133,0.9),0_0_14px_rgba(251,113,133,0.6)]', spark: '#fb7185' },
}

/** Encounter cards: 3px (1.5× the old 2px) border with a fluorescent glow in the rarity colour. */
export const CARD_RARITY_STYLE = {
  common: { border: 'border-slate-400', label: 'Common', text: 'text-slate-300', glow: 'shadow-[0_0_10px_rgba(148,163,184,0.35)]' },
  rare: { border: 'border-green-400', label: 'Rare', text: 'text-green-400', glow: 'shadow-[0_0_22px_rgba(34,197,94,0.75),inset_0_0_12px_rgba(34,197,94,0.35)]' },
  epic: { border: 'border-blue-400', label: 'Epic', text: 'text-blue-400', glow: 'shadow-[0_0_30px_rgba(59,130,246,0.9),inset_0_0_16px_rgba(59,130,246,0.45)]' },
} as const

/** Container tier → rarity colour for its border and name. */
export const CONTAINER_RARITY: Record<ContainerKind, Rarity> = {
  clothes: 'common', bag: 'common', drawer: 'common', corpseHuman: 'common', corpseMonster: 'common',
  rareSafe: 'rare', uniqueCabinet: 'unique', legendaryCabinet: 'legendary', mythicBox: 'mythic', vault: 'mythic',
}

/** Generated 48×48 room-object sprite for a container. */
export function propFor(kind: ContainerKind, label = '') {
  if (/crate|cache|chest/i.test(label)) return '/assets/game/props/chest.png'
  const m: Record<ContainerKind, string> = {
    clothes: 'clothes', bag: 'bag', drawer: 'drawer', rareSafe: 'safe', uniqueCabinet: 'cabinet', legendaryCabinet: 'cabinet_gold',
    mythicBox: 'mythicbox', vault: 'vault', corpseHuman: 'corpse', corpseMonster: 'bones',
  }
  return `/assets/game/props/${m[kind]}.png`
}

/** Reveal time per slot in seconds, scaling with rarity (Common 0.3s → Mythic 1.5s). */
export const REVEAL_SECONDS: Record<Rarity, number> = { common: 0.3, rare: 0.5, epic: 0.75, unique: 1.0, legendary: 1.25, mythic: 1.5 }
export const EMPTY_REVEAL_SECONDS = 0.3

/** Dice skins (CSS filters over the 64×64 pixel dice). */
export const DICE_SKINS = {
  classic: { name: 'Classic Ivory', filter: '', unlock: 'Always available' },
  gold: { name: 'Gilded', filter: 'sepia(1) saturate(4) hue-rotate(-12deg) brightness(1.05)', unlock: 'See the Normal Ending' },
  neon: { name: 'Psychic Neon', filter: 'sepia(1) saturate(6) hue-rotate(150deg) brightness(1.1)', unlock: 'Find 3 relics (Compendium)' },
  obsidian: { name: 'Obsidian', filter: 'invert(0.88) contrast(1.25)', unlock: 'See the Bad Ending' },
  blood: { name: 'Blood Pact', filter: 'sepia(1) saturate(7) hue-rotate(-50deg) brightness(0.85)', unlock: "See the Villain's Side or Fallen Hero ending" },
  mythic: { name: 'Mythic Rose', filter: 'sepia(1) saturate(5) hue-rotate(270deg)', unlock: 'See the hidden Liberation ending' },
} as const
export type DiceSkin = keyof typeof DICE_SKINS

/** Companion dice: each element gets its own palette (distinct from the hero's ivory dice). */
export const COMPANION_DIE: Record<Element, { filter: string; ring: string }> = {
  fire: { filter: 'sepia(1) saturate(6) hue-rotate(-25deg) brightness(0.95)', ring: 'ring-orange-400' },
  water: { filter: 'sepia(1) saturate(5) hue-rotate(165deg) brightness(0.95)', ring: 'ring-sky-400' },
  wind: { filter: 'sepia(1) saturate(5) hue-rotate(70deg) brightness(1)', ring: 'ring-emerald-400' },
  lightning: { filter: 'sepia(1) saturate(7) hue-rotate(15deg) brightness(1.1)', ring: 'ring-yellow-300' },
}

export function itemStatLine(d: ItemDef, plus = 0) {
  const parts: string[] = []
  if (d.atk) parts.push(`ATK ${d.atk + plus * 2}`)
  if (d.def) parts.push(`DEF ${d.def + plus}`)
  if (d.bagSlots) parts.push(`${d.bagSlots} slots`)
  if (d.heal) parts.push(d.heal > 999 ? 'Full heal' : `+${d.heal} HP`)
  if (d.mp) parts.push(`+${d.mp} MP`)
  if (d.rerolls) parts.push(d.rerolls >= 99 ? 'Restores all rerolls' : `+${d.rerolls} reroll`)
  if (d.element) parts.push(d.element.toUpperCase())
  Object.entries(d.bonus ?? {}).forEach(([k, v]) => parts.push(`${k} +${v}`))
  return parts.join(' · ')
}

export const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`

/** Full rarity frame: border + background + inner glow. */
export const rarityFrame = (r: Rarity) => `${RARITY_STYLE[r].border} ${RARITY_STYLE[r].bg} ${RARITY_STYLE[r].glow}`

/** Hub expedition cards: risk label and border glow by zone level vs progress (High-Risk and Anomaly override). */
export type DungeonRisk = 'Suitable' | 'Risky' | 'Deadly' | 'High Risk' | 'Anomaly'
export function dungeonRisk(level: number, highRisk: boolean, anomaly: boolean, runsDone: number): DungeonRisk {
  if (anomaly) return 'Anomaly'
  if (highRisk) return 'High Risk'
  return level <= runsDone + 1 ? 'Suitable' : level <= runsDone + 3 ? 'Risky' : 'Deadly'
}
export const RISK_STYLE: Record<DungeonRisk, { border: string; glow: string; badge: string }> = {
  Suitable: { border: 'border-emerald-400', glow: 'shadow-[0_0_18px_rgba(52,211,153,0.6),inset_0_0_10px_rgba(52,211,153,0.25)]', badge: 'bg-emerald-800 text-emerald-100' },
  Risky: { border: 'border-amber-400', glow: 'shadow-[0_0_22px_rgba(251,191,36,0.7),inset_0_0_12px_rgba(251,191,36,0.3)]', badge: 'bg-amber-800 text-amber-100' },
  Deadly: { border: 'border-orange-500', glow: 'shadow-[0_0_26px_rgba(249,115,22,0.8),inset_0_0_14px_rgba(249,115,22,0.35)]', badge: 'bg-orange-800 text-orange-100' },
  'High Risk': { border: 'border-red-500', glow: 'shadow-[0_0_32px_rgba(239,68,68,0.9),inset_0_0_16px_rgba(239,68,68,0.45)]', badge: 'bg-red-700 text-red-50' },
  Anomaly: { border: 'border-fuchsia-400', glow: 'shadow-[0_0_36px_rgba(232,121,249,0.95),inset_0_0_18px_rgba(232,121,249,0.5)]', badge: 'bg-fuchsia-700 text-fuchsia-50' },
}

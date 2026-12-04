import type { DragEvent, ReactNode } from 'react'
import type { ItemInstance } from '../types/game'
import { ITEM_MAP } from '../data/modernData'
import { rarityFrame } from '../utils/ui'
import { hideTip, tipHandlers } from '../utils/stores'
import Sparks from './Sparks'

export function Bar({ v, max, cls, label, thin, tall }: { v: number; max: number; cls: string; label?: string; thin?: boolean; tall?: boolean }) {
  const w = Math.max(0, Math.min(100, (v / Math.max(1, max)) * 100))
  return (
    <div className="flex w-full items-center gap-1">
      {label && <span className="w-6 text-xs font-bold text-slate-400">{label}</span>}
      <div className={`relative flex-1 overflow-hidden rounded bg-slate-800 ${thin ? 'h-1.5' : tall ? 'h-8' : 'h-4'}`}>
        <div className={`h-full transition-all duration-300 ${cls}`} style={{ width: `${w}%` }} />
        {!thin && <span className={`absolute inset-0 flex items-center justify-center font-bold ${tall ? 'text-sm' : 'text-[11px]'}`}>{Math.max(0, Math.round(v))}/{max}</span>}
      </div>
    </div>
  )
}

export function Btn({ onClick, cls, children, disabled }: { onClick: () => void; cls: string; children: ReactNode; disabled?: boolean }) {
  return <button onClick={onClick} disabled={disabled} className={`rounded px-2.5 py-1 text-sm hover:brightness-125 disabled:opacity-30 ${cls}`}>{children}</button>
}

export function BigBtn({ onClick, cls = 'bg-slate-700 hover:bg-slate-600', children, disabled }: { onClick: () => void; cls?: string; children: ReactNode; disabled?: boolean }) {
  return <button onClick={onClick} disabled={disabled} className={`rounded-lg px-4 py-2 text-base font-bold disabled:opacity-30 ${cls}`}>{children}</button>
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <div><div className="mb-2 text-base font-black uppercase tracking-wider text-cyan-300">{title}</div>{children}</div>
}

/** One item slot with rarity frame, glow, sparks, hover tooltip and optional drag-and-drop. */
export function ItemSlot({ it, label, onClick, onContext, onDouble, size = 'h-12 w-12', ring = '', title, drag, icon }: {
  it: ItemInstance | null; label?: string; onClick?: () => void; onContext?: () => void; onDouble?: () => void; size?: string; ring?: string; title?: string
  /** Placeholder icon (silhouette) for an empty slot */
  icon?: string
  drag?: { onStart?: (e: DragEvent<HTMLButtonElement>) => void; onEnd?: () => void; onOver?: (e: DragEvent<HTMLButtonElement>) => void; onDrop?: (e: DragEvent<HTMLButtonElement>) => void }
}) {
  const d = it ? ITEM_MAP[it.defId] : null
  const tip = tipHandlers(it)
  return (
    <button onClick={onClick} onDoubleClick={onDouble} onContextMenu={(e) => { e.preventDefault(); onContext?.() }}
      {...tip}
      draggable={!!(drag?.onStart && it)}
      onDragStart={(e) => { hideTip(); drag?.onStart?.(e) }}
      onDragEnd={() => drag?.onEnd?.()}
      onDragOver={(e) => { if (drag?.onOver) drag.onOver(e) }}
      onDrop={(e) => { if (drag?.onDrop) { e.preventDefault(); e.stopPropagation(); drag.onDrop(e) } }}
      title={d ? undefined : title ?? label ?? 'Empty'}
      className={`relative flex shrink-0 flex-col items-center justify-center rounded border-2 ${size} ${d ? rarityFrame(d.rarity) : 'border-dashed border-slate-700 bg-slate-950'} ${ring}`}>
      <span className="pointer-events-none text-2xl leading-none">{d?.icon ?? (icon ? <span className="opacity-25 grayscale">{icon}</span> : '')}</span>
      {!d && label && <span className="pointer-events-none text-[9px] uppercase leading-none text-slate-500">{label}</span>}
      {d && <Sparks rarity={d.rarity} />}
      {it && it.plus > 0 && <span className="absolute right-0.5 top-0 text-[10px] font-bold text-amber-300">+{it.plus}</span>}
    </button>
  )
}

/** Spreading cracks: level 1–3 from the 3rd, 4th and 5th life reroll. */
export function DiceCracks({ level }: { level: number }) {
  if (level <= 0) return null
  return (
    <svg className="pointer-events-none absolute inset-0" viewBox="0 0 48 48">
      <polyline points="6,4 18,18 13,26 26,34 22,46" fill="none" stroke="#dc2626" strokeWidth="2" />
      {level >= 2 && <polyline points="44,8 34,16 38,24 30,30" fill="none" stroke="#dc2626" strokeWidth="1.8" />}
      {level >= 3 && <polyline points="2,30 12,28 18,38 30,40 46,36" fill="none" stroke="#b91c1c" strokeWidth="2.2" />}
    </svg>
  )
}

/**
 * Compact die badge for result summary bars. Big pixel dice render only in the full-screen RollOverlay;
 * every panel shows rolled values with these small chips instead.
 */
export function DieBadge({ v, icon, title, onClick, held, cls = '', dim }: { v?: number | string; icon?: string; title?: string; onClick?: () => void; held?: boolean; cls?: string; dim?: boolean }) {
  const Tag = onClick ? 'button' : 'span'
  return (
    <Tag onClick={onClick} title={title}
      className={`inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-0.5 rounded-md border-2 bg-slate-100 px-1 text-sm font-black leading-none text-slate-900 shadow ${held ? 'border-amber-400 ring-2 ring-amber-300' : 'border-slate-400'} ${onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:brightness-110' : ''} ${dim ? 'opacity-40' : ''} ${cls}`}>
      {icon && <span className="text-base">{icon}</span>}{v !== undefined && <span>{v}</span>}
    </Tag>
  )
}

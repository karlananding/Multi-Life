import { useEffect, useRef, useState } from 'react'
import Sparks from './Sparks'
import type { CompanionState, ContainerInstance, PetState, Slots } from '../types/game'
import { RARITY_STYLE, itemStatLine, pct, rarityFrame } from '../utils/ui'
import { ITEM_MAP } from '../data/modernData'
import { planMerge, rarityIndex, sfx } from '../utils/engine'

interface Props {
  container: ContainerInstance
  inventory: Slots
  party: CompanionState[]
  pet: PetState | null
  onTake: (slot: number) => void
  onMerge: (slot: number, invIdx: number) => void
  onScrap: (slot: number) => void
  onUse: (slot: number) => void
  onStash: (slot: number, target: number | 'pet') => void
  onRevealed: () => void
  onClose: () => void
}

const CELL = 64
// Corpse grids (1×4 humanoid, 2×2 monster) reuse the same modal.

export default function LootGridModal(p: Props) {
  const { container: c } = p
  const total = c.slots.length
  const [shown, setShown] = useState(c.revealed ? total : 0)
  const [sel, setSel] = useState<number | null>(null)
  const [mergeTarget, setMergeTarget] = useState<number | null>(null)
  const count = useRef(c.revealed ? total : 0)
  const slotsRef = useRef(c.slots)
  useEffect(() => { slotsRef.current = c.slots }, [c.slots])
  const { onRevealed } = p

  // Sequential search: 0.85–1.1s per slot, 1.35s for Unique+ (telegraphed with sparks + rising synth).
  useEffect(() => {
    if (count.current >= total) return
    let timer = 0
    let alive = true
    const step = () => {
      const i = count.current
      if (!alive) return
      if (i >= total) { onRevealed(); return }
      const it = slotsRef.current[i]
      const r = it ? rarityIndex(ITEM_MAP[it.defId].rarity) : -1
      const dur = r >= 2 ? 1350 : 850 + Math.random() * 250
      if (r >= 2) sfx.buildup(dur / 1000)
      timer = window.setTimeout(() => {
        if (!alive) return
        if (r >= 2) sfx.chime(r)
        else if (r >= 0) sfx.click()
        count.current = i + 1
        setShown(i + 1)
        step()
      }, dur)
    }
    step()
    return () => { alive = false; window.clearTimeout(timer) }
  }, [c.id, total, onRevealed])

  const selItem = sel !== null ? c.slots[sel] : null
  const selDef = selItem ? ITEM_MAP[selItem.defId] : null
  const tgtItem = mergeTarget !== null ? p.inventory[mergeTarget] : null
  const plan = selDef && tgtItem ? planMerge(selDef, ITEM_MAP[tgtItem.defId]) : null
  const allDone = shown >= total

  const pick = (i: number) => { if (i < shown && c.slots[i]) { setSel(i); setMergeTarget(null); sfx.click() } }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={p.onClose}>
      <div className="flex max-h-[92vh] gap-4 rounded-xl border border-cyan-500/50 bg-slate-900 p-4 shadow-[0_0_40px_rgba(34,211,238,0.25)]" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-col items-center gap-2">
          <div className="text-sm font-bold tracking-wide text-cyan-300">{c.label} <span className="text-slate-500">{c.cols}×{c.rows}</span></div>
          <div className="text-[10px] uppercase text-slate-500">{c.table === 'secret' ? '★ Secret Room odds' : c.table === 'highRisk' ? 'High-Risk odds' : 'Standard odds'} · {Math.min(shown, total)}/{total} searched</div>
          <div className="grid gap-1 rounded bg-slate-950 p-2" style={{ gridTemplateColumns: `repeat(${c.cols}, ${CELL}px)` }}>
            {c.slots.map((s, i) => {
              const d = s ? ITEM_MAP[s.defId] : null
              const hidden = i >= shown
              const active = hidden && i === shown
              const hot = !!d && rarityIndex(d.rarity) >= 2
              const telegraph = active && hot && d
              return (
                <button key={i} onClick={() => pick(i)}
                  onContextMenu={(e) => { e.preventDefault(); if (!hidden && d?.category === 'consumable') p.onUse(i) }}
                  className={`relative flex items-center justify-center overflow-visible rounded border-2 text-3xl transition-colors duration-300
                    ${telegraph ? (d.rarity === 'unique' ? 'border-purple-400 text-purple-400 animate-sparkle shadow-[inset_0_0_18px_rgba(192,132,252,0.9)]' : 'border-amber-300 text-amber-300 animate-sparkle shadow-[inset_0_0_20px_rgba(251,191,36,0.95)]')
                      : hidden ? (active ? 'border-cyan-500/70 bg-cyan-950/30' : 'border-slate-700 bg-slate-900/60')
                      : d ? rarityFrame(d.rarity) : 'border-slate-800 bg-slate-900/50'}
                    ${sel === i ? 'ring-2 ring-white' : ''}`}
                  style={{ width: CELL, height: CELL }}>
                  {hidden ? (
                    <span className={`orbit-glass inline-block text-xl ${active ? 'fast' : 'opacity-40'}`}>🔍</span>
                  ) : d ? <span className={`animate-pop ${d.rarity === 'mythic' ? 'animate-pulse' : ''}`}>{d.icon}</span> : <span className="text-xs text-slate-700">empty</span>}
                  {telegraph && <Sparks rarity={d.rarity} intense />}
                  {!hidden && d && <Sparks rarity={d.rarity} />}
                  {!hidden && s && s.plus > 0 && <span className="absolute right-0.5 top-0 text-[10px] text-amber-300">+{s.plus}</span>}
                </button>
              )
            })}
          </div>
          <div className="flex gap-2">
            <button disabled={!allDone} onClick={() => c.slots.forEach((s, i) => s && p.onTake(i))}
              className="rounded bg-cyan-700 px-3 py-1 text-xs font-bold hover:bg-cyan-600 disabled:opacity-40">Take All</button>
            <button onClick={p.onClose} className="rounded bg-slate-700 px-3 py-1 text-xs hover:bg-slate-600">Close</button>
          </div>
          <div className="text-[10px] text-slate-500">Right-click a consumable to use it instantly.</div>
        </div>

        <div className="flex w-72 flex-col gap-2 overflow-y-auto">
          {selItem && selDef ? (
            <div className={`rounded border-2 p-2 ${RARITY_STYLE[selDef.rarity].border} ${RARITY_STYLE[selDef.rarity].bg}`}>
              <div className="flex items-center gap-2">
                <span className="text-3xl">{selDef.icon}</span>
                <div>
                  <div className={`font-bold ${RARITY_STYLE[selDef.rarity].text}`}>{selDef.name}{selItem.plus ? ` +${selItem.plus}` : ''}</div>
                  <div className="text-[10px] uppercase text-slate-400">{selDef.rarity} {selDef.category}</div>
                </div>
              </div>
              <div className="mt-1 text-xs text-slate-300">{selDef.desc}</div>
              <div className="text-xs text-emerald-300">{itemStatLine(selDef, selItem.plus)}</div>
              <div className="mt-2 flex flex-wrap gap-1">
                <button onClick={() => { p.onTake(sel!); setSel(null) }} className="rounded bg-emerald-700 px-2 py-0.5 text-xs hover:bg-emerald-600">Take</button>
                {selDef.category === 'consumable' && <button onClick={() => { p.onUse(sel!); setSel(null) }} className="rounded bg-pink-700 px-2 py-0.5 text-xs hover:bg-pink-600">Use</button>}
                <button onClick={() => { p.onScrap(sel!); setSel(null) }} className="rounded bg-orange-800 px-2 py-0.5 text-xs hover:bg-orange-700">Scrap (+{rarityIndex(selDef.rarity) * 2 + 1}◆)</button>
                {p.party.map((m, i) => m.pouch.some((x) => !x) && (
                  <button key={m.defId} onClick={() => { p.onStash(sel!, i); setSel(null) }} className="rounded bg-indigo-800 px-2 py-0.5 text-xs hover:bg-indigo-700">→ {m.name.split(' ')[0]}</button>
                ))}
                {p.pet?.alive && !p.pet.carry && <button onClick={() => { p.onStash(sel!, 'pet'); setSel(null) }} className="rounded bg-amber-800 px-2 py-0.5 text-xs hover:bg-amber-700">→ 🐕 Pet</button>}
              </div>
            </div>
          ) : <div className="rounded border border-dashed border-slate-700 p-3 text-xs text-slate-500">Select a revealed item. Pick a highlighted bag item below to merge directly — even when your bag is full.</div>}

          <div className="text-xs font-bold text-slate-400">Your bag (merge targets glow)</div>
          <div className="grid grid-cols-6 gap-1">
            {p.inventory.map((s, i) => {
              const d = s ? ITEM_MAP[s.defId] : null
              const ok = !!(d && selDef && planMerge(selDef, d))
              return (
                <button key={i} disabled={!ok} onClick={() => setMergeTarget(i)}
                  className={`relative flex h-10 w-10 items-center justify-center rounded border text-xl ${d ? `${RARITY_STYLE[d.rarity].border} ${RARITY_STYLE[d.rarity].glow}` : 'border-slate-800'}
                    ${ok ? 'animate-pulse ring-2 ring-fuchsia-400' : 'opacity-60'} ${mergeTarget === i ? 'bg-fuchsia-900' : 'bg-slate-950'}`}>
                  {d?.icon}
                </button>
              )
            })}
          </div>
          {plan && sel !== null && mergeTarget !== null && (
            <button onClick={() => { p.onMerge(sel, mergeTarget); setSel(null); setMergeTarget(null) }}
              className="rounded border border-fuchsia-400 bg-fuchsia-900 px-2 py-1 text-left text-xs hover:bg-fuchsia-800">
              <div className="font-bold">⚗️ Merge → {plan.category === 'relic' ? 'Relic' : plan.category}{plan.joker ? ' (Joker)' : ''}</div>
              <div>✦ Crit {pct(plan.odds.crit)} · ✓ {pct(plan.odds.success)} · ✗ Keep {pct(plan.odds.fail)} · ☠ {pct(plan.odds.critFail)}</div>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

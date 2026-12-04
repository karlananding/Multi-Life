import { useEffect, useRef, useState } from 'react'
import type { CompanionState, ContainerInstance, PetState, Slots } from '../types/game'
import { RARITY_STYLE, itemStatLine, pct } from '../utils/ui'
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

export default function LootGridModal(p: Props) {
  const { container: c } = p
  const total = c.slots.length
  const [shown, setShown] = useState(c.revealed ? total : 0)
  const [sel, setSel] = useState<number | null>(null)
  const [mergeTarget, setMergeTarget] = useState<number | null>(null)
  const count = useRef(c.revealed ? total : 0)
  const played = useRef(false)
  const { onRevealed } = p

  useEffect(() => {
    if (count.current >= total) return
    const rare = c.slots.some((s) => s && rarityIndex(ITEM_MAP[s.defId].rarity) >= 2)
    if (rare && !played.current) { played.current = true; sfx.buildup(Math.min(3, total * 0.35)) }
    const id = window.setInterval(() => {
      const i = count.current
      if (i >= total) { window.clearInterval(id); return }
      const it = c.slots[i]
      if (it) {
        const r = rarityIndex(ITEM_MAP[it.defId].rarity)
        if (r >= 2) sfx.chime(r)
        else sfx.click()
      }
      count.current = i + 1
      setShown(i + 1)
      if (i + 1 >= total) { window.clearInterval(id); onRevealed() }
    }, 350)
    return () => window.clearInterval(id)
  }, [c.id, c.slots, total, onRevealed])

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
          <div className="text-[10px] uppercase text-slate-500">{c.table === 'secret' ? '★ Secret Room odds' : c.table === 'highRisk' ? 'High-Risk odds' : 'Standard odds'}</div>
          <div className="grid gap-1 rounded bg-slate-950 p-2" style={{ gridTemplateColumns: `repeat(${c.cols}, ${CELL}px)` }}>
            {c.slots.map((s, i) => {
              const d = s ? ITEM_MAP[s.defId] : null
              const hidden = i >= shown
              const hot = d && rarityIndex(d.rarity) >= 2
              const st = d ? RARITY_STYLE[d.rarity] : null
              return (
                <button key={i} onClick={() => pick(i)}
                  onContextMenu={(e) => { e.preventDefault(); if (!hidden && d?.category === 'consumable') p.onUse(i) }}
                  className={`relative flex items-center justify-center rounded border-2 text-3xl transition
                    ${hidden ? (hot ? (d.rarity === 'unique' ? 'border-purple-400 text-purple-400 animate-sparkle' : 'border-amber-300 text-amber-300 animate-sparkle') : 'border-slate-700') : st ? `${st.border} ${st.bg}` : 'border-slate-800 bg-slate-900/50'}
                    ${sel === i ? 'ring-2 ring-white' : ''}`}
                  style={{ width: CELL, height: CELL }}>
                  {hidden ? <span className="inline-block animate-spin text-2xl [animation-duration:1.2s]">🔍</span>
                    : d ? <span className={d.rarity === 'mythic' ? 'animate-pulse' : ''}>{d.icon}</span> : <span className="text-xs text-slate-700">empty</span>}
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
                  className={`flex h-10 w-10 items-center justify-center rounded border text-xl ${d ? RARITY_STYLE[d.rarity].border : 'border-slate-800'}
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

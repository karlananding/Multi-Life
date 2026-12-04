import { useEffect, useRef, useState } from 'react'
import Sparks from './Sparks'
import type { CompanionState, ContainerInstance, PetState, Slots } from '../types/game'
import { CONTAINER_RARITY, EMPTY_REVEAL_SECONDS, RARITY_STYLE, REVEAL_SECONDS, itemStatLine, pct, propFor, rarityFrame } from '../utils/ui'
import { tipHandlers } from '../utils/stores'
import { scrapValue } from '../game/actions'
import { ITEM_MAP } from '../data/modernData'
import { planSynthesis, rarityIndex, sfx, synthCompatible } from '../utils/engine'

type Src = { where: 'inv' | 'loot'; idx: number }

interface Props {
  container: ContainerInstance
  inventory: Slots
  party: CompanionState[]
  pet: PetState | null
  synthesisUnlocked: boolean
  luckMult: number
  onTake: (slot: number) => void
  onTakeAll: () => void
  onEquip: (slot: number) => void
  onUse: (slot: number) => void
  onScrap: (slot: number) => void
  onStash: (slot: number, target: number | 'pet') => void
  onSynth: (sources: Src[]) => void
  onRevealed: () => void
  onClose: () => void
}

const CELL = 72
const EQUIPPABLE = ['weapon', 'helmet', 'armor', 'accessory', 'bag', 'relic']
const TABLE_LABEL: Record<string, string> = {
  standard: 'Standard odds', rareSafe: 'Rare Safe odds', highRarity: 'High-Rarity odds (Mythic 3.5% → 11.2% at LUCK S+)', secret: '★ Secret Room odds (Mythic 10%)', mythic: '✦ Mythic Box: 100% Mythic',
}

/** MW4 DMZ-style grid search: each slot takes 0.3s (Common) → 1.5s (Mythic), telegraphed by glow, particles and a rising chime. */
export default function LootGridModal(p: Props) {
  const { container: c, onRevealed } = p
  const total = c.slots.length
  const [shown, setShown] = useState(c.revealed ? total : 0)
  const [sel, setSel] = useState<number | null>(null)
  const [mats, setMats] = useState<Src[]>([])
  const count = useRef(c.revealed ? total : 0)
  const slotsRef = useRef(c.slots)
  useEffect(() => { slotsRef.current = c.slots }, [c.slots])

  useEffect(() => {
    if (count.current >= total) return
    let timer = 0
    let alive = true
    const step = () => {
      const i = count.current
      if (!alive) return
      if (i >= total) { onRevealed(); return }
      const it = slotsRef.current[i]
      const r = it ? ITEM_MAP[it.defId].rarity : null
      const ri = r ? rarityIndex(r) : -1
      const dur = (r ? REVEAL_SECONDS[r] : EMPTY_REVEAL_SECONDS) * 1000
      if (ri >= 1) sfx.buildup(dur / 1000, ri)
      timer = window.setTimeout(() => {
        if (!alive) return
        if (ri >= 1) sfx.chime(ri)
        else if (ri === 0) sfx.click()
        count.current = i + 1
        setShown(i + 1)
        step()
      }, dur)
    }
    step()
    return () => { alive = false; window.clearTimeout(timer) }
  }, [c.id, total, onRevealed])

  const allDone = shown >= total
  const cs = RARITY_STYLE[CONTAINER_RARITY[c.kind]]
  const selItem = sel !== null ? c.slots[sel] : null
  const selDef = selItem ? ITEM_MAP[selItem.defId] : null
  const matDefs = mats.map((m) => (m.where === 'inv' ? p.inventory[m.idx] : c.slots[m.idx])).map((i) => (i ? ITEM_MAP[i.defId] : null))
  const plan = selDef && mats.length && matDefs.every(Boolean) ? planSynthesis([selDef, ...matDefs.map((x) => x!)], p.luckMult) : null
  const canMat = (where: 'inv' | 'loot', idx: number) => {
    if (!selDef || !p.synthesisUnlocked) return false
    if (where === 'loot' && (idx === sel || idx >= shown)) return false
    const it = where === 'inv' ? p.inventory[idx] : c.slots[idx]
    return !!it && synthCompatible(selDef, ITEM_MAP[it.defId])
  }
  const toggleMat = (m: Src) => {
    const has = mats.some((x) => x.where === m.where && x.idx === m.idx)
    if (has) setMats(mats.filter((x) => !(x.where === m.where && x.idx === m.idx)))
    else if (mats.length < 2) setMats([...mats, m])
    sfx.click()
  }
  const pick = (i: number) => {
    if (i >= shown || !c.slots[i]) return
    if (sel !== null && sel !== i && canMat('loot', i)) { toggleMat({ where: 'loot', idx: i }); return }
    setSel(i); setMats([]); sfx.click()
  }
  const done = () => { setSel(null); setMats([]) }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={p.onClose}>
      <div className={`flex max-h-[808px] gap-5 overflow-y-auto rounded-xl border-[3px] bg-slate-900 p-5 ${cs.border}`} style={{ boxShadow: `0 0 40px ${cs.hex}55` }} onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-2 text-lg font-bold tracking-wide" style={{ color: cs.hex, textShadow: `0 0 8px ${cs.hex}88` }}>
            <img src={propFor(c.kind, c.label)} alt="" width={48} height={48} className="pixelated" />{c.label} <span className="text-slate-500">{c.cols}×{c.rows}</span>
            <span className={`rounded px-1.5 text-[10px] uppercase ${cs.text} ${cs.bg}`}>{cs.label}</span>
          </div>
          <div className="text-xs uppercase text-slate-400">{TABLE_LABEL[c.table] ?? c.table} · {Math.min(shown, total)}/{total} searched</div>
          <div className="grid gap-1.5 rounded bg-slate-950 p-2" style={{ gridTemplateColumns: `repeat(${c.cols}, ${CELL}px)` }}>
            {c.slots.map((s, i) => {
              const d = s ? ITEM_MAP[s.defId] : null
              const hidden = i >= shown
              const active = hidden && i === shown
              const ri = d ? rarityIndex(d.rarity) : -1
              const telegraph = active && d && ri >= 1
              const isMat = mats.some((m) => m.where === 'loot' && m.idx === i)
              return (
                <button key={i} onClick={() => pick(i)} {...(hidden ? {} : tipHandlers(s))}
                  onDoubleClick={() => { if (!hidden && d && EQUIPPABLE.includes(d.category)) { p.onEquip(i); done() } }}
                  onContextMenu={(e) => { e.preventDefault(); if (!hidden && d?.category === 'consumable') p.onUse(i) }}
                  className={`relative flex items-center justify-center overflow-visible rounded border-2 text-4xl transition-colors duration-300
                    ${telegraph ? `${RARITY_STYLE[d.rarity].border} ${RARITY_STYLE[d.rarity].text} animate-sparkle ${RARITY_STYLE[d.rarity].glow}`
                      : hidden ? (active ? 'border-cyan-500/70 bg-cyan-950/30' : 'border-slate-700 bg-slate-900/60')
                      : d ? rarityFrame(d.rarity) : 'border-slate-800 bg-slate-900/50'}
                    ${sel === i ? 'ring-2 ring-white' : ''} ${isMat ? 'ring-2 ring-fuchsia-400' : ''} ${!hidden && sel !== null && sel !== i && canMat('loot', i) && !isMat ? 'animate-pulse' : ''}`}
                  style={{ width: CELL, height: CELL }}>
                  {hidden ? <span className={`orbit-glass inline-block text-2xl ${active ? 'fast' : 'opacity-40'}`}>🔍</span>
                    : d ? <span className={`animate-pop ${d.rarity === 'mythic' ? 'animate-pulse' : ''}`}>{d.icon}</span> : <span className="text-xs text-slate-700">empty</span>}
                  {telegraph && <Sparks rarity={d.rarity} intense />}
                  {!hidden && d && <Sparks rarity={d.rarity} />}
                  {!hidden && s && s.plus > 0 && <span className="absolute right-0.5 top-0 text-xs text-amber-300">+{s.plus}</span>}
                </button>
              )
            })}
          </div>
          <div className="flex gap-2">
            <button disabled={!allDone} onClick={() => { p.onTakeAll(); done() }} className="rounded bg-cyan-700 px-4 py-1.5 text-sm font-bold hover:bg-cyan-600 disabled:opacity-40">Take All</button>
            <button onClick={p.onClose} className="rounded bg-slate-700 px-4 py-1.5 text-sm hover:bg-slate-600">Close</button>
          </div>
          <div className="max-w-xs text-center text-xs text-slate-500">Anything you leave stays here — closed containers move to <b>Left Behind</b> and can be reopened all life.</div>
        </div>

        <div className="flex w-80 flex-col gap-2">
          {selItem && selDef ? (
            <div className={`rounded border-2 p-3 ${RARITY_STYLE[selDef.rarity].border} ${RARITY_STYLE[selDef.rarity].bg}`}>
              <div className="flex items-center gap-2">
                <span className="text-4xl">{selDef.icon}</span>
                <div>
                  <div className={`text-base font-bold ${RARITY_STYLE[selDef.rarity].text}`}>{selDef.name}{selItem.plus ? ` +${selItem.plus}` : ''}</div>
                  <div className="text-xs uppercase text-slate-400">{RARITY_STYLE[selDef.rarity].label} {selDef.category}</div>
                </div>
              </div>
              <div className="mt-1 text-sm text-slate-300">{selDef.desc}</div>
              <div className="text-sm text-emerald-300">{itemStatLine(selDef, selItem.plus)}</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {EQUIPPABLE.includes(selDef.category) && <button onClick={() => { p.onEquip(sel!); done() }} className="rounded bg-amber-600 px-3 py-1 text-sm font-bold hover:bg-amber-500">⚡ Equip Now</button>}
                <button onClick={() => { p.onTake(sel!); done() }} className="rounded bg-emerald-700 px-3 py-1 text-sm hover:bg-emerald-600">Take</button>
                {selDef.category === 'consumable' && <button onClick={() => { p.onUse(sel!); done() }} className="rounded bg-pink-700 px-3 py-1 text-sm hover:bg-pink-600">Use</button>}
                <button onClick={() => { p.onScrap(sel!); done() }} className="rounded bg-orange-800 px-3 py-1 text-sm hover:bg-orange-700">Scrap +{scrapValue(selDef, { party: p.party })}🪙</button>
                {p.party.map((m, i) => m.pouch.some((x) => !x) && (
                  <button key={m.defId} onClick={() => { p.onStash(sel!, i); done() }} className="rounded bg-indigo-800 px-3 py-1 text-sm hover:bg-indigo-700">→ {m.name.split(' ')[0]}</button>
                ))}
                {p.pet?.alive && !p.pet.carry && <button onClick={() => { p.onStash(sel!, 'pet'); done() }} className="rounded bg-amber-800 px-3 py-1 text-sm hover:bg-amber-700">→ 🐕 Pet</button>}
              </div>
            </div>
          ) : <div className="rounded border border-dashed border-slate-700 p-3 text-sm text-slate-400">Hover for details, double-click to equip, or select a revealed item to Equip Now, take, use or stash it.{p.synthesisUnlocked ? ' Pick matching copies to synthesize — even with a full bag.' : ''}</div>}

          {p.synthesisUnlocked && selDef && (
            <>
              <div className="text-sm font-bold text-fuchsia-300">⚗️ Synthesis — pick 1–2 more copies of “{selDef.name}”</div>
              <div className="grid grid-cols-6 gap-1">
                {p.inventory.map((s, i) => {
                  const d = s ? ITEM_MAP[s.defId] : null
                  const ok = canMat('inv', i)
                  const on = mats.some((m) => m.where === 'inv' && m.idx === i)
                  return (
                    <button key={i} disabled={!ok} onClick={() => toggleMat({ where: 'inv', idx: i })} {...tipHandlers(s)}
                      className={`relative flex h-11 w-11 items-center justify-center rounded border text-2xl ${d ? `${RARITY_STYLE[d.rarity].border} ${RARITY_STYLE[d.rarity].glow}` : 'border-slate-800'}
                        ${ok ? 'ring-2 ring-fuchsia-400' : 'opacity-50'} ${on ? 'bg-fuchsia-900' : 'bg-slate-950'} ${ok && !on ? 'animate-pulse' : ''}`}>
                      {d?.icon}
                    </button>
                  )
                })}
              </div>
              {plan ? (
                <button onClick={() => { p.onSynth([{ where: 'loot', idx: sel! }, ...mats]); done() }}
                  className="rounded border border-fuchsia-400 bg-fuchsia-900 px-3 py-2 text-left text-sm hover:bg-fuchsia-800">
                  <div className="font-bold">⚗️ Synthesize {plan.count} copies → {plan.category === 'relic' ? 'Relic' : plan.category} (one tier up)</div>
                  <div>✦ Crit +2 tiers {pct(plan.odds.crit)} · ✓ {pct(plan.odds.success)} · ✗ Fail {pct(plan.odds.fail)} · ☠ Downgrade {pct(plan.odds.critFail)}</div>
                  {plan.luckBonus > 0 && <div className="text-xs text-emerald-300">LUK bonus: +{plan.luckBonus}% success</div>}
                </button>
              ) : <div className="text-xs text-slate-500">Exact-name copies only. 3 copies have much better odds than 2.</div>}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

import type { ReactNode } from 'react'
import type { EquipSlot, GameState } from '../types/game'
import type { Bound } from '../game/bind'
import { COMPANION_SLOT_ORDER, TRAIT_META, companionStats, defOf, spriteLayers, unlockedSlots } from '../game/rules'
import { PET_SPRITE } from '../data/modernData'
import { ELEMENT_META } from '../utils/engine'
import { COMPANION_DIE, RARITY_STYLE, SLOT_ICON } from '../utils/ui'
import { endDrag, readDrag, startDrag, useDrag } from '../utils/stores'
import { Bar, ItemSlot } from './common'
import PixelDie from './PixelDie'
import PixelSprite from './PixelSprite'
import SheetSprite from './SheetSprite'

/** Click-to-zoom inspector for a companion (index) or the pet. */
export default function InspectorModal({ g, act, target, onClose }: { g: GameState; act: Bound; target: number | 'pet'; onClose: () => void }) {
  const drag = useDrag()
  const shell = (body: ReactNode, title: string, border: string) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div className={`overlay-in max-h-[92vh] w-[720px] overflow-y-auto rounded-xl border-2 bg-slate-900 p-5 shadow-2xl ${border}`} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between"><div className="text-xl font-black text-cyan-300">{title}</div><button onClick={onClose} className="rounded bg-slate-700 px-3 py-1 text-sm hover:bg-slate-600">Close ✕</button></div>
        {body}
      </div>
    </div>
  )

  if (target === 'pet') {
    const p = g.pet
    if (!p) return null
    return shell(
      <div className="flex gap-5">
        <div className="flex w-40 shrink-0 flex-col items-center gap-2 rounded-lg border border-amber-800 bg-slate-950 p-3">
          <PixelSprite layers={spriteLayers(PET_SPRITE)} scale={6} className={p.alive ? 'animate-bob' : 'grayscale'} />
          <div className="text-lg font-black">{p.alive ? '🐕' : '🪦'} {p.name}</div>
          <div className="w-full"><Bar label="HP" v={p.hp} max={p.maxHp} cls="bg-amber-500" /></div>
          <div className={`text-sm ${p.sulking ? 'text-red-300' : 'text-emerald-300'}`}>{!p.alive ? 'Passed away' : p.sulking ? '💢 Sulking this room' : '😊 Happy & obedient'}</div>
        </div>
        <div className="flex-1 space-y-3 text-sm">
          <div>
            <div className="mb-1 font-bold uppercase text-slate-400">Behaviours</div>
            <ul className="list-disc space-y-0.5 pl-5 text-slate-300">
              <li>Each room it may <b>fetch</b> a random item for you — or sulk and ignore you.</li>
              <li>In combat it bites enemies (30% per turn) unless sulking.</li>
              <li>Carries <b>1 item</b> safely — but if it dies, that item is lost to a future life.</li>
            </ul>
          </div>
          <div>
            <div className="mb-1 font-bold uppercase text-slate-400">Carry slot</div>
            <ItemSlot it={p.carry} label="carry" icon="🦴" size="h-16 w-16" onClick={() => act.retrieve('pet')}
              ring={drag?.from === 'inv' && p.alive && !p.carry ? 'drop-ok' : ''}
              drag={{ onOver: (e) => e.preventDefault(), onDrop: (e) => { const s = readDrag(e); if (s?.from === 'inv') act.giveTo(s.idx, 'pet'); endDrag() } }} />
            <div className="mt-1 text-xs text-slate-500">Click to take it back · drag an item from your bag (or below) onto the slot.</div>
          </div>
          <div>
            <div className="mb-1 font-bold uppercase text-slate-400">Give from your bag</div>
            <div className="grid grid-cols-8 gap-1">
              {g.inventory.map((it, i) => <ItemSlot key={i} it={it} size="h-11 w-11" onClick={() => it && p.alive && !p.carry && act.giveTo(i, 'pet')}
                drag={{ onStart: (e) => startDrag(e, { from: 'inv', idx: i }), onEnd: endDrag }} />)}
            </div>
          </div>
        </div>
      </div>, `🐕 Pet — ${p.name}`, 'border-amber-600')
  }

  const m = g.party[target]
  if (!m) return null
  const st = companionStats(m)
  const open = unlockedSlots(m)
  const rs = RARITY_STYLE[m.rarity ?? 'common']
  const fits = (idx: number, slot: EquipSlot) => defOf(g.inventory[idx])?.category === slot && open.includes(slot)
  const validFor = (slot: EquipSlot) => drag?.from === 'inv' && fits(drag.idx, slot)
  return shell(
    <div className="flex gap-5">
      <div className={`flex w-48 shrink-0 flex-col items-center gap-2 rounded-lg border-2 bg-slate-950 p-3 ${rs.border}`}>
        <div className="flex h-[128px] items-end"><SheetSprite sheet={m.sprite.sheet} scale={2} fallback={<PixelSprite layers={spriteLayers(m.sprite)} scale={6} />} /></div>
        <div className="text-center text-lg font-black leading-tight">{m.name}</div>
        <div className="text-center text-xs text-slate-400">{m.title}</div>
        <span className={`rounded px-2 text-xs font-bold uppercase ${rs.text} ${rs.bg}`}>{rs.label}{m.homage ? ' · Legacy hero' : ''}</span>
        <div className="w-full"><Bar label="HP" v={m.hp} max={st.maxHp} cls="bg-emerald-500" /></div>
        <div className="flex flex-col items-center gap-1">
          <PixelDie value={6} size={64} tint={st.element} />
          <span className="text-[11px] text-slate-400">{ELEMENT_META[st.element].icon} {st.element} die · {COMPANION_DIE[st.element].ring.replace('ring-', '')}</span>
        </div>
      </div>
      <div className="flex-1 space-y-3 text-sm">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded border border-slate-700 bg-slate-950 p-2"><div className="text-xs text-slate-400">ATK</div><div className="text-2xl font-black text-rose-300">{st.atk}</div></div>
          <div className="rounded border border-slate-700 bg-slate-950 p-2"><div className="text-xs text-slate-400">ARMOR</div><div className="text-2xl font-black text-sky-300">{st.armor}</div></div>
          <div className="rounded border border-slate-700 bg-slate-950 p-2"><div className="text-xs text-slate-400">MAX HP</div><div className="text-2xl font-black text-emerald-300">{st.maxHp}</div></div>
        </div>
        <div>
          <div className="mb-1 font-bold uppercase text-slate-400">Traits & Curses</div>
          <div className="rounded border border-slate-800 bg-slate-950 p-2"><b>{TRAIT_META[m.trait].icon} {m.trait}</b> — <span className="text-slate-300">{TRAIT_META[m.trait].desc}</span></div>
          <div className="mt-1 text-xs text-slate-500">Curses: none</div>
          <div className="mt-1 text-xs text-slate-400">Combat: follow-up attacks on your chains, shields, heals and stuns (scales with ATK/ARMOR).</div>
        </div>
        <div>
          <div className="mb-1 font-bold uppercase text-slate-400">Equipment — {open.length} of 4 slots unlocked ({rs.label})</div>
          <div className="flex gap-2">
            {COMPANION_SLOT_ORDER.map((slot) => {
              const locked = !open.includes(slot)
              const it = m.gear?.[slot] ?? null
              return locked ? (
                <div key={slot} title={`Locked — ${slot} unlocks at a higher companion rarity`} className="relative flex h-16 w-16 flex-col items-center justify-center rounded border-2 border-slate-800 bg-slate-950/80">
                  <span className="text-2xl opacity-15 grayscale">{SLOT_ICON[slot]}</span>
                  <span className="absolute text-xl">🔒</span>
                  <span className="absolute bottom-0.5 text-[9px] uppercase text-slate-600">{slot}</span>
                </div>
              ) : (
                <div key={slot} className="flex flex-col items-center">
                  <ItemSlot it={it} label={slot} icon={SLOT_ICON[slot]} size="h-16 w-16" onClick={() => it && act.unequipCompanion(target, slot)}
                    ring={validFor(slot) ? 'drop-ok' : ''}
                    drag={{
                      onStart: (e) => startDrag(e, { from: 'cgear', member: target, slot }), onEnd: endDrag,
                      onOver: (e) => e.preventDefault(),
                      onDrop: (e) => { const s = readDrag(e); if (s?.from === 'inv') act.equipCompanion(target, s.idx); endDrag() },
                    }} />
                  <span className="text-[10px] uppercase text-slate-500">{slot}</span>
                </div>
              )
            })}
          </div>
          <div className="mt-1 text-xs text-slate-500">One item per slot type (e.g. 1 Weapon + 1 Armor, never 2 Weapons). Click or drag a bag item to equip · click gear to unequip.</div>
        </div>
        <div>
          <div className="mb-1 font-bold uppercase text-slate-400">Your bag</div>
          <div className="grid grid-cols-8 gap-1">
            {g.inventory.map((it, i) => {
              const cat = defOf(it)?.category as EquipSlot | undefined
              const ok = !!cat && open.includes(cat)
              return <ItemSlot key={i} it={it} size="h-11 w-11" onClick={() => ok && act.equipCompanion(target, i)} onDouble={() => ok && act.equipCompanion(target, i)}
                ring={it ? (ok ? 'ring-2 ring-emerald-400' : 'opacity-40') : ''}
                drag={{
                  onStart: (e) => startDrag(e, { from: 'inv', idx: i }), onEnd: endDrag,
                  onOver: (e) => { if (drag?.from === 'cgear') e.preventDefault() },
                  onDrop: (e) => { const s = readDrag(e); if (s?.from === 'cgear') act.unequipCompanion(s.member, s.slot); endDrag() },
                }} />
            })}
          </div>
        </div>
        <div>
          <div className="mb-1 font-bold uppercase text-slate-400">Pouch (carried items)</div>
          <div className="flex gap-1">
            {m.pouch.map((p, j) => <ItemSlot key={j} it={p} label="pouch" onClick={() => act.retrieve(target, j)} />)}
          </div>
        </div>
      </div>
    </div>, `🔍 ${m.name}`, rs.border)
}

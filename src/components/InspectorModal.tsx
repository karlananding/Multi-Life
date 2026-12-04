import type { ReactNode } from 'react'
import type { GameState } from '../types/game'
import type { Bound } from '../game/bind'
import { ABILITY_META, TRAIT_META, spriteLayers } from '../game/rules'
import { PET_SPRITE } from '../data/modernData'
import { ELEMENT_META } from '../utils/engine'
import { COMPANION_DIE, RARITY_STYLE } from '../utils/ui'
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
      <div className={`overlay-in max-h-[790px] w-[720px] overflow-y-auto rounded-xl border-2 bg-slate-900 p-5 shadow-2xl ${border}`} onClick={(e) => e.stopPropagation()}>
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
  const ab = ABILITY_META[m.ability]
  const rs = RARITY_STYLE[m.rarity ?? 'common']
  const em = ELEMENT_META[m.element]
  return shell(
    <div className="flex gap-5">
      <div className={`flex w-52 shrink-0 flex-col items-center gap-2 rounded-lg border-2 bg-slate-950 p-3 ${rs.border}`} style={{ boxShadow: `0 0 18px ${rs.hex}55` }}>
        <div className="flex h-[128px] items-end"><SheetSprite sheet={m.sprite.sheet} scale={2} fallback={<PixelSprite layers={spriteLayers(m.sprite)} scale={6} />} /></div>
        <div className="text-center text-lg font-black leading-tight">{m.name}</div>
        <div className="text-center text-xs text-slate-400">{m.title}</div>
        <span className={`rounded px-2 text-xs font-bold uppercase ${rs.text} ${rs.bg}`}>{rs.label}{m.homage ? ' · Legend' : ''}</span>
        <div className="w-full"><Bar label="HP" v={m.hp} max={m.maxHp} cls="bg-emerald-500" /></div>
      </div>
      <div className="flex-1 space-y-3 text-sm">
        <div className={`rounded-lg border-[3px] bg-slate-950 p-3 ${rs.border}`} style={{ boxShadow: `0 0 16px ${rs.hex}66` }}>
          <div className="flex items-center gap-2">
            <span className="text-4xl">{ab.icon}</span>
            <div><div className={`text-lg font-black ${rs.text}`}>{ab.role}</div><div className="text-[11px] uppercase text-slate-500">{rs.label} passive · relic-style</div></div>
          </div>
          <div className="mt-2 text-base text-slate-100">{ab.passive}</div>
        </div>
        <div className="rounded-lg border-2 border-dashed border-orange-700 bg-orange-950/30 p-3">
          <div className="text-xs font-bold uppercase text-orange-300">🎲 Quirk / side-effect</div>
          <div className="mt-1 text-slate-200">{ab.quirk}</div>
        </div>
        <div className="flex items-center gap-4 rounded-lg border border-slate-800 bg-slate-950 p-3">
          <PixelDie value={6} size={64} tint={m.element} />
          <div>
            <div className="text-xs font-bold uppercase text-slate-400">Die style</div>
            <div className={em.color}>{em.icon} {m.element} palette · {COMPANION_DIE[m.element].ring.replace('ring-', '')} rim</div>
            <div className="text-xs text-slate-500">Rolled each room as the swappable companion die.</div>
          </div>
        </div>
        <div className="text-xs text-slate-400">Personality: <b>{TRAIT_META[m.trait].icon} {m.trait}</b> (sways route votes and roll-offs). Companions don't attack each turn — their power is the passive above.</div>
        <div>
          <div className="mb-1 font-bold uppercase text-slate-400">Pouch (carried items)</div>
          <div className="flex gap-1">
            {m.pouch.map((p, j) => <ItemSlot key={j} it={p} label="pouch" onClick={() => act.retrieve(target, j)} />)}
          </div>
        </div>
      </div>
    </div>, `🔍 ${m.name}`, rs.border)
}

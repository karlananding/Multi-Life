import type { ReactNode } from 'react'
import type { GameState } from '../types/game'
import type { Bound } from '../game/bind'
import { defOf } from '../game/rules'
import { sellPrice } from '../game/actions'
import { ITEM_MAP, MERCHANT_SHEET } from '../data/modernData'
import { RARITY_STYLE, itemStatLine } from '../utils/ui'
import { BigBtn, ItemSlot } from './common'
import SheetSprite from './SheetSprite'

function Shell({ children, title, wide }: { children: ReactNode; title: string; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className={`overlay-in max-h-[90vh] overflow-y-auto rounded-xl border border-cyan-500/50 bg-slate-900 p-5 shadow-[0_0_40px_rgba(34,211,238,0.25)] ${wide ? 'w-[820px]' : 'w-[640px]'}`}>
        <div className="mb-3 text-xl font-black text-cyan-300">{title}</div>
        {children}
      </div>
    </div>
  )
}

export function MerchantModal({ g, act }: { g: GameState; act: Bound }) {
  const m = g.merchant!
  return (
    <Shell title="🧑‍💼 Dungeon Merchant" wide>
      <div className="flex gap-4">
        <div className="flex w-24 shrink-0 flex-col items-center"><SheetSprite sheet={MERCHANT_SHEET} scale={2} fallback={<span className="text-6xl">🧑‍💼</span>} /><div className="mt-1 text-lg text-yellow-300">🪙 {g.coins}</div></div>
        <div className="flex-1">
          <div className="mb-1 text-sm font-bold text-slate-300">Buy</div>
          <div className="grid grid-cols-2 gap-2">
            {m.stock.map((s, i) => {
              const d = ITEM_MAP[s.item.defId]
              return (
                <button key={s.item.uid} onClick={() => act.buyItem(i)} disabled={g.coins < s.price}
                  className={`flex items-center gap-2 rounded border-2 p-2 text-left disabled:opacity-40 ${RARITY_STYLE[d.rarity].border} ${RARITY_STYLE[d.rarity].bg}`}>
                  <span className="text-3xl">{d.icon}</span>
                  <span className="flex-1"><span className={`block font-bold ${RARITY_STYLE[d.rarity].text}`}>{d.name}</span><span className="text-xs text-slate-400">{itemStatLine(d) || d.desc}</span></span>
                  <span className="text-yellow-300">{s.price}🪙</span>
                </button>
              )
            })}
            {!m.stock.length && <div className="text-sm text-slate-500">Sold out.</div>}
          </div>
          <div className="mb-1 mt-3 text-sm font-bold text-slate-300">Sell (click an item)</div>
          <div className="flex flex-wrap gap-1">
            {g.inventory.map((it, i) => it && (
              <div key={it.uid} className="flex flex-col items-center">
                <ItemSlot it={it} onClick={() => act.sellItem(i)} />
                <span className="text-xs text-yellow-300">{sellPrice(defOf(it)!)}🪙</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-4 text-right"><BigBtn onClick={act.closeMerchant} cls="bg-slate-700 hover:bg-slate-600">Leave shop</BigBtn></div>
    </Shell>
  )
}

export function PerkModal({ g, act }: { g: GameState; act: Bound }) {
  return (
    <Shell title="★ Choose a Perk">
      <div className="grid grid-cols-3 gap-3">
        {g.perkChoices!.map((p, i) => (
          <button key={p.id} onClick={() => act.choosePerk(p.id)} style={{ animationDelay: `${i * 0.08}s` }}
            className="flex animate-pop flex-col items-center rounded-xl border-2 border-indigo-400 bg-indigo-950/60 p-4 text-center transition hover:-translate-y-1 hover:shadow-[0_0_16px_rgba(129,140,248,0.6)]">
            <span className="text-5xl">{p.icon}</span>
            <span className="mt-2 text-lg font-bold">{p.name}</span>
            <span className="text-sm text-slate-300">{p.desc}</span>
          </button>
        ))}
      </div>
    </Shell>
  )
}

export function RouteModal({ g, act }: { g: GameState; act: Bound }) {
  const ro = g.rollOff
  if (ro) return (
    <Shell title="🎲 Party Roll-off">
      <p className="text-base text-slate-300"><b>{ro.companion}</b> insists on the <b>{ro.wanted.icon} {ro.wanted.name}</b>. You chose the <b>{ro.chosen.icon} {ro.chosen.name}</b>. One d6 each — ties go to you.</p>
      <div className="my-4 flex items-center justify-center gap-10 text-center">
        <div><div className="text-sm text-slate-400">You</div><div className="flex h-20 w-20 animate-dice-roll items-center justify-center rounded-xl border-4 border-cyan-400 bg-slate-100 text-5xl font-black text-slate-900">{ro.hero ?? '?'}</div></div>
        <div className="text-3xl font-black text-slate-500">VS</div>
        <div><div className="text-sm text-slate-400">{ro.companion.split(' ')[0]}</div><div className="flex h-20 w-20 animate-dice-roll items-center justify-center rounded-xl border-4 border-indigo-400 bg-slate-100 text-5xl font-black text-slate-900">{ro.ally ?? '?'}</div></div>
      </div>
      <div className="text-center">
        {ro.hero === null ? <BigBtn onClick={act.rollRouteOff} cls="bg-amber-600 hover:bg-amber-500">🎲 Roll!</BigBtn>
          : <BigBtn onClick={act.finishRollOff} cls="bg-cyan-600 hover:bg-cyan-500">{ro.hero >= (ro.ally ?? 0) ? `Take the ${ro.chosen.name}` : `Follow ${ro.companion.split(' ')[0]} → ${ro.wanted.name}`}</BigBtn>}
      </div>
    </Shell>
  )
  return (
    <Shell title="🔀 The path forks">
      <p className="mb-3 text-sm text-slate-400">Your party votes. If a companion disagrees, you settle it with a 1v1 roll-off.</p>
      <div className="grid grid-cols-3 gap-3">
        {g.dungeon!.routes!.map((r) => {
          const fans = g.party.filter((m) => (m.trait === 'reckless' || m.trait === 'loud' ? 'dark' : m.trait === 'steady' || m.trait === 'lucky' ? 'lit' : 'vents') === r.id)
          return (
            <button key={r.id} onClick={() => act.chooseRoute(r.id)} className="flex flex-col items-center rounded-xl border-2 border-slate-600 bg-slate-800 p-4 text-center transition hover:-translate-y-1 hover:border-cyan-300">
              <span className="text-5xl">{r.icon}</span>
              <span className="mt-1 text-lg font-bold">{r.name}</span>
              <span className="text-sm text-slate-300">{r.desc}</span>
              <span className={`mt-1 text-xs ${r.danger > 0 ? 'text-red-300' : r.danger < 0 ? 'text-emerald-300' : 'text-slate-400'}`}>Danger {r.danger > 0 ? '+' : ''}{r.danger}</span>
              {fans.length > 0 && <span className="mt-1 text-xs text-indigo-300">Wanted by {fans.map((f) => f.name.split(' ')[0]).join(', ')}</span>}
            </button>
          )
        })}
      </div>
    </Shell>
  )
}

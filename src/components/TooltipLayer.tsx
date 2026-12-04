import type { GameState } from '../types/game'
import { ITEM_MAP } from '../data/modernData'
import { sellPrice, scrapValue } from '../game/actions'
import { RARITY_STYLE, itemStatLine } from '../utils/ui'
import { useTip } from '../utils/stores'
import { FRAME_H, FRAME_W } from '../utils/frame'

const W = 280

/** One fixed-position item tooltip for every slot in the game (inventory, gear, relics, loot, merchant, companions). */
export default function TooltipLayer({ g }: { g: GameState }) {
  const tip = useTip()
  if (!tip) return null
  const d = ITEM_MAP[tip.item.defId]
  if (!d) return null
  const st = RARITY_STYLE[d.rarity]
  const owned = g.inventory.filter((i) => i?.defId === d.id).length
  const right = tip.x + W < FRAME_W
  const left = right ? tip.x : Math.max(4, tip.left - W)
  const top = Math.max(4, Math.min(tip.y, FRAME_H - 260))
  const synth = d.rarity === 'mythic' ? 'Mythic — cannot be synthesized'
    : !g.synthesisUnlocked ? '🔒 Synthesis locked (find the Workshop encounter)'
    : owned >= 3 ? `✓ ${owned} copies owned — ready (3-copy odds)`
    : owned === 2 ? '✓ 2 copies owned — ready'
    : `${owned || 0} cop${owned === 1 ? 'y' : 'ies'} owned — need 2+`
  const effects: string[] = []
  if (d.relic) effects.push('Relic power while equipped')
  if (d.desc) effects.push(d.desc)
  return (
    <div className={`pointer-events-none fixed z-[70] rounded-lg border-2 bg-slate-950/95 p-2.5 text-sm shadow-2xl ${st.border}`}
      style={{ left, top, width: W, boxShadow: `0 0 18px ${st.hex}55` }}>
      <div className="flex items-center gap-2">
        <span className="text-3xl">{d.icon}</span>
        <div className="min-w-0">
          <div className={`font-black leading-tight ${st.text}`}>{d.name}{tip.item.plus ? ` +${tip.item.plus}` : ''}</div>
          <div className="text-[11px] uppercase tracking-wide text-slate-400"><span className={st.text}>{st.label}</span> · {d.category}</div>
        </div>
      </div>
      {itemStatLine(d, tip.item.plus) && <div className="mt-1 font-bold text-emerald-300">{itemStatLine(d, tip.item.plus)}</div>}
      {effects.map((e) => <div key={e} className="mt-0.5 text-xs text-slate-300">{e}</div>)}
      <div className="mt-1.5 space-y-0.5 border-t border-slate-800 pt-1 text-xs">
        <div className="text-fuchsia-300">⚗️ {synth}</div>
        <div className="text-yellow-300">🪙 Sells for {sellPrice(d)} · scraps for {scrapValue(d, g)}</div>
      </div>
    </div>
  )
}

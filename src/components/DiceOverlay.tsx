import type { DungeonRun, HybridDie } from '../types/game'
import type { Bound } from '../game/bind'
import { SYMBOL_META } from '../utils/engine'
import PixelDie from './PixelDie'

const SOURCE_TAG: Record<HybridDie['source'], string> = { hero: '', companion: '🤝', relic: '🎲' }

/** Hybrid die: 64×64 pixel die showing the pips, with the symbol as a corner badge. Companion dice use their element palette. */
export function HybridDieView({ die, size = 192, onClick, glow, crack }: { die: HybridDie; size?: 64 | 128 | 192; onClick?: () => void; glow?: boolean; crack: number }) {
  const m = SYMBOL_META[die.symbol]
  return (
    <div className="flex flex-col items-center gap-2">
      <PixelDie value={die.pip} size={size} onClick={onClick} crack={crack} tint={die.source === 'companion' ? die.tint ?? 'water' : undefined}
        ring={die.source === 'relic' ? 'rounded-2xl ring-4 ring-violet-400' : ''}
        glow={glow ? '#fbbf24' : undefined} badge={<span>{m.icon}</span>} rollKey={`${die.symbol}-${die.pip}`} />
      <span className={`text-sm font-bold ${m.color}`}>{m.icon} {m.label}{SOURCE_TAG[die.source] ? ` ${SOURCE_TAG[die.source]}` : ''}</span>
    </div>
  )
}

/** Stage 1 overlay: hybrid dice fade in over the stage, synergy banner, companion swap, push-your-luck. */
export default function DiceOverlay({ run, act, crack, gambler }: { run: DungeonRun; act: Bound; crack: number; gambler?: string | null }) {
  const dice = run.dice ?? []
  const syn = run.synergy
  const canSwap = !!run.companionDie && !run.swapUsed
  const used = new Set(dice.map((_, i) => i).sort((a, b) => dice[b].pip - dice[a].pip || a - b).slice(0, 3))
  // 4+ dice (relic bonus die, companion die) shrink to 128px and wrap so nothing clips inside the stage
  const many = dice.length + (run.companionDie ? 1 : 0) >= 4
  const size = many ? 128 : 192
  return (
    <div className="overlay-in absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 overflow-y-auto bg-black/70 py-2 backdrop-blur-[2px]">
      <div className="text-sm font-bold uppercase tracking-[0.3em] text-slate-300">Stage 1 · Symbol Synergy</div>
      <div className={`flex max-w-full flex-wrap items-end justify-center px-6 py-1 ${many ? 'gap-6' : 'gap-12'}`}>
        {dice.map((d, i) => (
          <div key={`${i}-${d.symbol}-${d.pip}`} className="flex flex-col items-center gap-1">
            <HybridDieView die={d} crack={crack} size={size} glow={!!syn?.symbol && d.symbol === syn.symbol}
              onClick={canSwap ? () => act.swapCompanionDie(i) : undefined} />
            <span className={`text-[11px] font-bold ${used.has(i) ? 'text-amber-300' : 'text-slate-500'}`}>{used.has(i) ? '→ card' : 'not used'}</span>
            {gambler && !run.nudgeUsed && (
              <div className="flex gap-1">
                <button disabled={d.pip <= 1} onClick={() => act.nudgePip(i, -1)} className="rounded border border-purple-400 bg-purple-950 px-2 text-sm font-black text-purple-200 hover:bg-purple-900 disabled:opacity-30">−1</button>
                <button disabled={d.pip >= 6} onClick={() => act.nudgePip(i, 1)} className="rounded border border-purple-400 bg-purple-950 px-2 text-sm font-black text-purple-200 hover:bg-purple-900 disabled:opacity-30">+1</button>
              </div>
            )}
          </div>
        ))}
        {run.companionDie && (
          <div className="ml-4 flex flex-col items-center gap-1 border-l border-slate-600 pl-4">
            <span className="text-xs text-indigo-300">Companion die (own palette)</span>
            <HybridDieView die={run.companionDie} size={128} crack={0} />
            <span className="text-xs text-slate-400">{canSwap ? 'Click a die to swap' : 'Swapped'}</span>
          </div>
        )}
      </div>
      <div className={`min-h-10 text-center text-2xl font-black ${syn?.count && syn.count >= 3 ? 'animate-jackpot text-amber-300 glow-4' : syn?.symbol === 'misfortune' ? 'text-fuchsia-300' : syn?.symbol ? 'text-cyan-200 glow-2' : 'text-slate-400'}`}>
        {syn?.symbol ? `${SYMBOL_META[syn.symbol].icon} ×${syn.count} — ${syn.label}` : 'No matching symbols'}
      </div>
      {gambler && <div className="text-xs text-purple-300">🎰 {gambler}: {run.nudgeUsed ? 'nudge spent this dungeon' : 'one free ±1 pip nudge this dungeon (20% risk of being caught)'}</div>}
      <div className="px-6 text-center text-sm text-slate-300">Your 3 cards follow the highest-pip dice: <b className="text-white">{[...used].sort((a, b) => a - b).map((i) => SYMBOL_META[dice[i].symbol].icon).join(' ')}</b> · Pips for Stage 2: <b className="text-white">{[...dice].map((d) => d.pip).sort((a, b) => b - a).slice(0, 3).join(' · ')}</b> <span className="text-slate-500">(666 crit · 111 fumble · 222–555 jackpots)</span></div>
      <div className="flex gap-3">
        <button onClick={act.pushLuck} disabled={run.rerollsLeft <= 0} className="rounded-lg border border-amber-500 bg-amber-950 px-4 py-2 font-bold text-amber-200 hover:bg-amber-900 disabled:opacity-30">🎲 Push your luck — reroll all ({run.rerollsLeft}/3 left · 💀💀 = trap)</button>
        <button onClick={act.confirmDice} className="rounded-lg bg-cyan-600 px-6 py-2 text-lg font-black hover:bg-cyan-500">Draw Cards →</button>
      </div>
    </div>
  )
}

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
export default function DiceOverlay({ run, act, crack }: { run: DungeonRun; act: Bound; crack: number }) {
  const dice = run.dice ?? []
  const syn = run.synergy
  const canSwap = !!run.companionDie && !run.swapUsed
  return (
    <div className="overlay-in absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/70 backdrop-blur-[2px]">
      <div className="text-sm font-bold uppercase tracking-[0.3em] text-slate-300">Stage 1 · Symbol Synergy</div>
      <div className="flex items-end gap-12 px-16 py-2">
        {dice.map((d, i) => (
          <HybridDieView key={`${i}-${d.symbol}-${d.pip}`} die={d} crack={crack} glow={!!syn?.symbol && d.symbol === syn.symbol}
            onClick={canSwap ? () => act.swapCompanionDie(i) : undefined} />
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
      <div className="text-sm text-slate-300">Pips for Stage 2: <b className="text-white">{[...dice].map((d) => d.pip).sort((a, b) => b - a).slice(0, 3).join(' · ')}</b> <span className="text-slate-500">(666 crit · 111 fumble · 222–555 jackpots)</span></div>
      <div className="flex gap-3">
        <button onClick={act.pushLuck} disabled={run.rerollsLeft <= 0} className="rounded-lg border border-amber-500 bg-amber-950 px-4 py-2 font-bold text-amber-200 hover:bg-amber-900 disabled:opacity-30">🎲 Push your luck — reroll all ({run.rerollsLeft}/3 left · 💀💀 = trap)</button>
        <button onClick={act.confirmDice} className="rounded-lg bg-cyan-600 px-6 py-2 text-lg font-black hover:bg-cyan-500">Draw Cards →</button>
      </div>
    </div>
  )
}

import type { DungeonRun, HybridDie } from '../types/game'
import type { Bound } from '../game/bind'
import { SYMBOL_META } from '../utils/engine'
import { DiceCracks } from './common'

const SOURCE_TAG: Record<HybridDie['source'], string> = { hero: '', companion: '🤝', relic: '🎲' }

export function HybridDieView({ die, big, onClick, glow, crack }: { die: HybridDie; big?: boolean; onClick?: () => void; glow?: boolean; crack: number }) {
  const m = SYMBOL_META[die.symbol]
  return (
    <button onClick={onClick} disabled={!onClick}
      className={`relative flex animate-dice-roll flex-col items-center justify-center rounded-xl border-4 bg-slate-100 text-slate-900 ${big ? 'h-24 w-24' : 'h-16 w-16'}
        ${glow ? 'border-amber-300 shadow-[0_0_24px_#fbbf24]' : die.source === 'companion' ? 'border-indigo-400' : die.source === 'relic' ? 'border-violet-400' : 'border-slate-400'} ${onClick ? 'cursor-pointer hover:-translate-y-1' : ''}`}>
      <span className={big ? 'text-4xl' : 'text-2xl'}>{m.icon}</span>
      <span className={`font-black ${big ? 'text-2xl' : 'text-lg'} leading-none`}>{die.pip}</span>
      {SOURCE_TAG[die.source] && <span className="absolute -right-2 -top-2 rounded-full bg-slate-900 px-1 text-sm">{SOURCE_TAG[die.source]}</span>}
      <DiceCracks level={crack} />
    </button>
  )
}

/** Stage 1 overlay: hybrid dice fade in over the stage, synergy banner, companion swap, push-your-luck. */
export default function DiceOverlay({ run, act, crack }: { run: DungeonRun; act: Bound; crack: number }) {
  const dice = run.dice ?? []
  const syn = run.synergy
  const canSwap = !!run.companionDie && !run.swapUsed
  return (
    <div className="overlay-in absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/65 backdrop-blur-[2px]">
      <div className="text-sm font-bold uppercase tracking-[0.3em] text-slate-300">Stage 1 · Symbol Synergy</div>
      <div className="flex items-end gap-4">
        {dice.map((d, i) => (
          <HybridDieView key={`${i}-${d.symbol}-${d.pip}`} die={d} big crack={crack} glow={!!syn?.symbol && d.symbol === syn.symbol}
            onClick={canSwap ? () => act.swapCompanionDie(i) : undefined} />
        ))}
        {run.companionDie && (
          <div className="ml-4 flex flex-col items-center gap-1 border-l border-slate-600 pl-4">
            <span className="text-xs text-indigo-300">Companion die</span>
            <HybridDieView die={run.companionDie} crack={0} />
            <span className="text-xs text-slate-400">{canSwap ? 'Click a die to swap' : 'Swapped'}</span>
          </div>
        )}
      </div>
      <div className={`min-h-10 text-center text-2xl font-black ${syn?.count && syn.count >= 3 ? 'animate-jackpot text-amber-300 glow-4' : syn?.symbol === 'misfortune' ? 'text-fuchsia-300' : syn?.symbol ? 'text-cyan-200 glow-2' : 'text-slate-400'}`}>
        {syn?.symbol ? `${SYMBOL_META[syn.symbol].icon} ×${syn.count} — ${syn.label}` : 'No matching symbols'}
      </div>
      <div className="text-sm text-slate-300">Pips for Stage 2: <b className="text-white">{[...dice].map((d) => d.pip).sort((a, b) => b - a).slice(0, 3).join(' · ')}</b> <span className="text-slate-500">(666 crit · 111 fumble · 222–555 jackpots)</span></div>
      <div className="flex gap-3">
        <button onClick={act.pushLuck} disabled={run.pushUsed} className="rounded-lg border border-amber-500 bg-amber-950 px-4 py-2 font-bold text-amber-200 hover:bg-amber-900 disabled:opacity-30">🎲 Push your luck (reroll all · 💀💀 = trap)</button>
        <button onClick={act.confirmDice} className="rounded-lg bg-cyan-600 px-6 py-2 text-lg font-black hover:bg-cyan-500">Draw Cards →</button>
      </div>
    </div>
  )
}

import type { DungeonRun, HybridDie } from '../types/game'
import type { Bound } from '../game/bind'
import { SYMBOL_META } from '../utils/engine'
import { stageIdx } from '../game/actions'
import { DieBadge } from './common'

const SOURCE_TAG: Record<HybridDie['source'], string> = { hero: 'Hero die', companion: 'Companion die', relic: 'Relic bonus die' }

/**
 * Stage 1 result summary (bottom panel). The dice themselves only render in the full-screen RollOverlay;
 * here each die is a small symbol+pip chip (click to swap with the companion die, ±1 for the Gambler),
 * followed by the synergy, the 3 cards it will deal, and the Push-luck / Draw Cards buttons.
 */
export default function RolledBar({ run, act, gambler }: { run: DungeonRun; act: Bound; gambler?: string | null }) {
  const dice = run.dice ?? []
  const syn = run.synergy
  const canSwap = !!run.companionDie && !run.swapUsed
  const used = new Set(stageIdx(dice))
  const pips = [...used].map((i) => dice[i].pip)
  const chip = (d: HybridDie, i?: number) => (
    <DieBadge key={i ?? 'ally'} icon={SYMBOL_META[d.symbol].icon} v={d.pip}
      title={`${SOURCE_TAG[d.source]}: ${SYMBOL_META[d.symbol].label} · pip ${d.pip}${i !== undefined && !used.has(i) ? ' (lowest pip: deals no card)' : ''}${i !== undefined && canSwap ? ' · click to swap with the companion die' : ''}`}
      onClick={i !== undefined && canSwap ? () => act.swapCompanionDie(i) : undefined}
      held={!!syn?.symbol && d.symbol === syn.symbol} dim={i !== undefined && !used.has(i)}
      cls={d.source === 'relic' ? 'border-violet-400' : d.source === 'companion' ? 'border-indigo-400 bg-indigo-100' : ''} />
  )
  return (
    <div className="flex h-full flex-col justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950/80 p-3" aria-label="Rolled result">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Rolled</span>
        {dice.map((d, i) => (
          <span key={`${i}-${d.symbol}-${d.pip}`} className="flex items-center gap-0.5">
            {chip(d, i)}
            {gambler && !run.nudgeUsed && (
              <span className="flex flex-col">
                <button disabled={d.pip >= 6} onClick={() => act.nudgePip(i, 1)} className="rounded-t border border-purple-400 bg-purple-950 px-1 text-[10px] font-black leading-3 text-purple-200 disabled:opacity-30" aria-label="Nudge +1">+</button>
                <button disabled={d.pip <= 1} onClick={() => act.nudgePip(i, -1)} className="rounded-b border border-purple-400 bg-purple-950 px-1 text-[10px] font-black leading-3 text-purple-200 disabled:opacity-30" aria-label="Nudge −1">−</button>
              </span>
            )}
          </span>
        ))}
        {run.companionDie && <span className="flex items-center gap-1 border-l border-slate-700 pl-2 text-xs text-indigo-300">🤝 {chip(run.companionDie)} {canSwap ? 'click a die to swap' : 'swapped'}</span>}
        <span className="ml-auto text-sm text-slate-300">Stage 2: <b className="text-white">{pips.join(' + ')} = {pips.reduce((a, b) => a + b, 0)}</b></span>
      </div>
      <div className={`text-lg font-black ${syn?.count && syn.count >= 3 ? 'text-amber-300' : syn?.symbol === 'misfortune' ? 'text-fuchsia-300' : syn?.symbol ? 'text-cyan-200' : 'text-slate-400'}`}>
        {syn?.symbol ? `${SYMBOL_META[syn.symbol].icon} ×${syn.count} — ${syn.label}` : 'No matching symbols'}
      </div>
      <div className="text-sm text-slate-300">Cards (one per die): <b className="text-white">{[...used].map((i) => SYMBOL_META[dice[i].symbol].icon).join(' ')}</b> <span className="text-slate-500">· 666 crit · 111 fumble · 222–555 jackpots</span></div>
      {gambler && <div className="text-xs text-purple-300">🎰 {gambler}: {run.nudgeUsed ? 'nudge spent this dungeon' : 'one free ±1 pip nudge this dungeon (20% risk of being caught)'}</div>}
      <div className="flex gap-3">
        <button onClick={act.pushLuck} disabled={run.rerollsLeft <= 0} className="rounded-lg border border-amber-500 bg-amber-950 px-4 py-2 font-bold text-amber-200 hover:bg-amber-900 disabled:opacity-30">🎲 Push your luck ({run.rerollsLeft}/3 · 💀💀 = trap)</button>
        <button onClick={act.confirmDice} className="rounded-lg bg-cyan-600 px-6 py-2 text-lg font-black hover:bg-cyan-500">Draw Cards →</button>
      </div>
    </div>
  )
}

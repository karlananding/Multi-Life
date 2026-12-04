import type { GameState } from '../types/game'
import type { Derived } from '../game/rules'
import { DUNGEON_MAP, PERKS } from '../data/modernData'
import { COL_SIDE } from '../utils/frame'
import { setSynthOpen } from '../utils/stores'
import { BookmarkTabs, type BookmarkTab } from './Bookmarks'

/**
 * Right wing of the 1440×860 frame (340px, mirrors the left panel): run status, active blessings & curses,
 * the adventure log, and the bookmark tabs on the frame's right edge.
 */
export default function RightWing({ g, dv, onTab }: { g: GameState; dv: Derived; onTab: (t: BookmarkTab) => void }) {
  const run = g.dungeon
  const dungeon = run ? DUNGEON_MAP[run.id] : null
  const lines = g.log.slice(-40)
  const open = (t: BookmarkTab) => (t === 'synth' ? setSynthOpen(true) : onTab(t))
  const curses = g.hero.badges.filter((b) => b.kind === 'curse')
  const others = g.hero.badges.filter((b) => b.kind !== 'curse')
  return (
    <aside className="flex h-full shrink-0 gap-1.5 overflow-hidden border-l border-slate-800 bg-slate-900/60 py-1.5 pl-1.5 text-sm" style={{ width: COL_SIDE }}>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {/* Run status */}
        <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-1.5" aria-label="Run status">
          <div className="mb-0.5 text-[11px] font-bold uppercase text-slate-400">Status</div>
          <div className="truncate font-bold">{dungeon ? `${dungeon.icon} ${dungeon.name}` : '🏙️ Safehouse'}</div>
          <div className="mt-0.5 grid grid-cols-2 gap-x-2 text-xs text-slate-300">
            <span>Expeditions <b className="text-amber-300">{g.runsLeft}/5</b></span>
            <span>{run && run.maxSteps > 0 ? <>Room <b className="text-white">{Math.min(run.step + 1, run.maxSteps)}/{run.maxSteps}</b></> : 'In town'}</span>
            <span title="Loot luck multiplier (cap 1.8×)">🍀 Luck <b className="text-emerald-300">×{dv.luckMult.toFixed(2)}</b></span>
            <span>🎲 Dice <b className="text-white">{dv.diceCount}</b>{run ? <> · rerolls <b className={run.rerollsLeft ? 'text-amber-300' : 'text-red-400'}>{run.rerollsLeft}/3</b></> : null}</span>
          </div>
          {(run?.modifier || run?.route) && (
            <div className="mt-1 flex flex-wrap gap-1 text-[11px]">
              {run.modifier && <span title={run.modifier.desc} className="rounded bg-slate-800 px-1.5">{run.modifier.icon} {run.modifier.name}</span>}
              {run.route && <span className="rounded bg-slate-800 px-1.5">{run.route.icon} {run.route.name}</span>}
            </div>
          )}
        </section>

        {/* Blessings & curses */}
        <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-1.5" aria-label="Blessings & Curses">
          <div className="mb-0.5 text-[11px] font-bold uppercase text-slate-400">Blessings & Curses</div>
          {g.perks.length + g.hero.badges.length === 0 ? <div className="text-xs text-slate-600">None active.</div> : (
            <div className="flex max-h-[132px] flex-wrap gap-0.5 overflow-hidden">
              {g.perks.map((p) => { const pk = PERKS.find((x) => x.id === p); return <span key={p} title={`${pk?.name ?? p}: ${pk?.desc ?? ''}`} className="rounded border border-amber-500/60 bg-amber-950/60 px-1 text-[11px] text-amber-200">✨{pk?.icon} {pk?.name}</span> })}
              {[...others, ...curses].map((b) => (
                <span key={b.id} title={`${b.name}: ${b.desc}${b.kind === 'curse' ? (b.deep ? '\nDeep curse: only a Blessing encounter or a Legendary+ potion cleanses it.' : `\nTemporary: lifts in ${b.turns ?? '?'} rooms or when you leave the dungeon.`) : ''}`}
                  className={`rounded px-1 text-[11px] ${b.kind === 'curse' ? (b.deep ? 'border border-red-500 bg-red-950 text-red-200' : 'bg-red-900/50 text-red-200') : b.kind === 'injury' ? 'bg-orange-900/70 text-orange-200' : 'bg-emerald-900/70 text-emerald-200'}`}>
                  {b.kind === 'curse' ? '☠' : b.kind === 'injury' ? '🩼' : '✦'} {b.name}
                  {b.kind === 'curse' && (b.deep ? <b className="ml-0.5 text-[9px] text-red-400">DEEP</b> : <span className="ml-0.5 text-[9px] text-red-300">⏳{b.turns ?? '?'}</span>)}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Adventure log: newest at the bottom, older lines clipped off the top (no scrollbar) */}
        <section className="flex min-h-0 flex-1 flex-col rounded-lg border border-slate-800 bg-slate-950/70 p-1.5" aria-label="Log">
          <div className="mb-0.5 text-[11px] font-bold uppercase text-slate-400">Log</div>
          <div className="flex min-h-0 flex-1 flex-col justify-end gap-0.5 overflow-hidden text-xs leading-snug text-slate-300">
            {lines.map((l, i) => <div key={`${g.log.length}-${i}`} className={i === lines.length - 1 ? 'text-slate-50' : i >= lines.length - 4 ? '' : 'opacity-60'}>{l}</div>)}
          </div>
        </section>
      </div>
      <BookmarkTabs onOpen={open} />
    </aside>
  )
}

import type { GameState } from '../types/game'
import type { Bound } from '../game/bind'
import { DUNGEON_TURNS, REROLLS_PER_DUNGEON } from '../game/rules'
import { DUNGEON_MAP, ENEMY_MAP } from '../data/modernData'
import { RISK_STYLE, dungeonRisk } from '../utils/ui'
import PixelDie from './PixelDie'

const STAT_ICON = { STR: '💪', VIT: '❤️', INT: '🧠', AGI: '💨', LUK: '🍀' } as const

/** Hub center stage: roll 3D6, then pick one of 3 dice-drawn expedition cards (or spend a reroll). */
export default function DungeonDraw({ g, act }: { g: GameState; act: Bound }) {
  const draw = g.dungeonDraw
  const runsDone = 5 - g.runsLeft
  if (!draw) return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/45 backdrop-blur-[1px]">
      <div className="text-center">
        <div className="text-2xl font-black text-cyan-200">Expedition {runsDone + 1} of 5</div>
        <div className="text-sm text-slate-300">Roll 3D6 — the dice and your progress deal 3 expeditions to choose from.</div>
      </div>
      <button onClick={act.rollDungeonCards} className="flex gap-4 rounded-2xl p-2 transition hover:-translate-y-1" aria-label="Roll expedition dice">
        {[0, 1, 2].map((i) => <PixelDie key={i} icon="?" size={128} />)}
      </button>
      <button onClick={act.rollDungeonCards} className="rounded-xl border-2 border-amber-300 bg-amber-600 px-8 py-3 text-xl font-black text-white shadow-[0_0_24px_rgba(251,191,36,0.6)] hover:bg-amber-500">🎲 Roll for Expeditions</button>
    </div>
  )
  const sum = draw.dice.reduce((a, b) => a + b, 0)
  const left = REROLLS_PER_DUNGEON - draw.spent
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/50 px-6 pb-4 pt-16">
      <div className="flex items-center gap-4">
        <div className="flex gap-2">{draw.dice.map((v, i) => <PixelDie key={i} value={v} size={64} delay={i * 0.06} rollKey={`${draw.rollId}-${i}`} />)}</div>
        <div className="text-left">
          <div className="text-xl font-black text-white">Rolled {sum}</div>
          <div className="text-xs text-slate-300">{runsDone < 2 ? 'High-Risk zones unlock from expedition 3' : sum >= 16 ? 'High roll: two High-Risk zones' : sum >= (runsDone >= 4 ? 9 : 12) ? 'High-Risk zone in the draw' : 'Standard zones only'}</div>
        </div>
      </div>
      <div className="flex w-full max-w-[980px] gap-3">
        {draw.cards.map((c, i) => {
          const dun = DUNGEON_MAP[c.id]
          const risk = dungeonRisk(dun.level, dun.highRisk, c.anomaly, runsDone)
          const st = RISK_STYLE[risk]
          const threat = 1 + 0.4 * runsDone + (dun.highRisk ? 0.45 : 0) + (c.anomaly ? 0.12 : 0)
          return (
            <button key={`${draw.rollId}-${c.id}`} onClick={() => act.chooseDungeon(c.id)}
              className={`flex flex-1 animate-pop flex-col rounded-xl border-[3px] bg-gradient-to-b p-3 text-left transition hover:-translate-y-1 hover:brightness-110 ${dun.backdrop} ${st.border} ${st.glow}`}
              style={{ animationDelay: `${i * 0.08}s` }}>
              <div className="flex items-center justify-between text-xs font-bold uppercase">
                <span className="rounded bg-black/50 px-1.5 text-slate-200">Tier {dun.level}</span>
                <span className={`rounded px-1.5 ${st.badge} ${risk === 'Anomaly' || risk === 'High Risk' ? 'animate-pulse' : ''}`}>{risk === 'Anomaly' ? '🌀 Anomaly' : risk}</span>
              </div>
              <div className="my-1 text-center text-5xl leading-none">{dun.icon}</div>
              <div className="text-lg font-black leading-tight text-white">{dun.name}</div>
              <div className="text-sm font-bold text-amber-200">⏳ {DUNGEON_TURNS} Turns</div>
              <div className="mt-1 text-xs text-slate-200">🎁 <b>Loot:</b> {dun.focus?.label ?? 'Mixed'}</div>
              {dun.focus && <div className="text-xs text-slate-200">{STAT_ICON[dun.focus.stat]} <b>Stat:</b> {dun.focus.stat} (+25% XP)</div>}
              <div className="mt-1 flex-1 rounded bg-black/40 p-1.5 text-xs text-red-200">⚠ {dun.hazard ?? dun.blurb} <span className="text-slate-400">Foes: {dun.enemies.map((e) => ENEMY_MAP[e].name).join(', ')} · threat ×{threat.toFixed(2)}</span>
                {c.anomaly && <div className="mt-0.5 text-fuchsia-200">🌀 Anomaly: danger +1 (more fights, bigger containers), loot luck ×1.25</div>}
                {dun.highRisk && <div className="mt-0.5 text-red-300">Every container rolls on the High-Rarity table.</div>}
              </div>
            </button>
          )
        })}
      </div>
      <button onClick={act.rerollDungeonCards} disabled={left <= 0}
        className="rounded-lg border-2 border-amber-400 bg-slate-900/90 px-5 py-1.5 text-sm font-bold text-amber-200 hover:bg-slate-800 disabled:border-slate-700 disabled:text-slate-500">
        🎲 Reroll cards ({left}/{REROLLS_PER_DUNGEON}) <span className="font-normal text-slate-400">— spends one of the next dungeon's rerolls</span>
      </button>
    </div>
  )
}

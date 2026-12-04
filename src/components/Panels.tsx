import type { GameState } from '../types/game'
import type { Bound } from '../game/bind'
import type { Derived } from '../game/rules'
import { defOf } from '../game/rules'
import { CARDS, CONTAINERS, DUNGEONS, DUNGEON_MAP, ENEMY_MAP, MODIFIERS } from '../data/modernData'
import { CURRENT_ERA, ERAS } from '../data/eras'
import { FACE_META, OUTCOME_COLOR, OUTCOME_LABEL, SYMBOL_META, adjustedTable, RARITIES } from '../utils/engine'
import { CARD_RARITY_STYLE, RARITY_STYLE, pct } from '../utils/ui'
import { BigBtn, Btn, Panel } from './common'
import PixelDie from './PixelDie'

const FACE_RING = { attack: 'ring-red-400', defend: 'ring-sky-400', skill: 'ring-violet-400', crit: 'ring-amber-300', element: 'ring-emerald-400', miss: 'ring-slate-600' } as const

interface Props { g: GameState; dv: Derived; act: Bound; metaReady: boolean; onLetMeGo: () => void }

function OddsLine({ table, luck }: { table: 'standard' | 'highRarity' | 'secret'; luck: number }) {
  const t = adjustedTable(table, luck)
  return (
    <div className="mt-1 flex flex-wrap gap-x-3 text-sm">
      <span className="text-slate-500">Drop odds (LUCK ×{luck.toFixed(2)}, 1.0× at F → 3.2× cap at S+):</span>
      {RARITIES.map((r) => <span key={r} className={RARITY_STYLE[r].text}>{RARITY_STYLE[r].label} {pct(Math.round(t[r] * 10) / 10)}</span>)}
    </div>
  )
}

export default function BottomPanel({ g, dv, act, metaReady, onLetMeGo }: Props) {
  const run = g.dungeon
  const dungeon = run ? DUNGEON_MAP[run.id] : null

  if (g.phase === 'tutorial') return (
    <Panel title="Tutorial — Your Bedroom">
      <p className="text-base text-slate-300">Click the glowing <b className="text-cyan-300">Desk</b>, <b className="text-cyan-300">Closet</b> and <b className="text-cyan-300">Bed</b> to practise grid looting — rarer items take longer to reveal. Use <b>⚡ Equip Now</b> on the Backpack to grow from 4 pocket slots to 8, then equip the bat and cap: your 5 humanoid slots are Helmet, Weapon, Accessory, Bag and Armor, plus 3 relic slots. Hover any item for its full tooltip. <b>Double-click</b> to equip, <b>drag</b> items to reorder, equip, unequip or drop them onto a matching copy to synthesize. Right-click consumables to use them.</p>
      <p className="mt-1 text-sm text-slate-400">In dungeons you roll 3 hybrid dice: matching <b>symbols</b> trigger a synergy (Stage 1), then you pick one of 3 cards and the <b>pips</b> resolve it (Stage 2). Combat uses its own dice. Each dungeon is <b>7 rooms</b> and you get <b>3 rerolls</b> per dungeon (only Unique+ potions restore them). Spend gold in town between dungeons or at wandering merchants.</p>
      <div className="mt-3 flex items-center gap-3">
        <BigBtn onClick={act.startExpeditions} cls="bg-cyan-600 hover:bg-cyan-500">Begin Expeditions →</BigBtn>
        <span className="text-sm text-slate-500">Anything you leave behind stays retrievable from the Left Behind list.</span>
      </div>
    </Panel>
  )

  if (g.phase === 'hub') {
    const runsDone = 5 - g.runsLeft
    return (
      <Panel title={g.runsLeft > 0 ? `Choose an expedition (${g.runsLeft} of 5 left)` : 'All expeditions spent — the Fortress awaits'}>
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
          <button onClick={act.openTownMerchant} className="rounded-lg border-2 border-yellow-500 bg-yellow-950 px-3 py-1 text-sm font-bold text-yellow-200 hover:bg-yellow-900">🏪 Town Merchant{g.townVisited ? '' : ' — new stock'}</button>
          {[...ERAS].sort((a, b) => a.order - b.order).map((e) => (
            <span key={e.id} className={`rounded px-2 py-0.5 ${e.id === CURRENT_ERA ? 'bg-cyan-800 text-cyan-100' : 'bg-slate-800 text-slate-600'}`}>{e.id === CURRENT_ERA ? `${e.icon} ${e.name} · Boss: ${e.boss}` : '🔒 ???'}</span>
          ))}
        </div>
        {g.runsLeft > 0 ? (
          <div className="grid grid-cols-3 gap-2 xl:grid-cols-4">
            {DUNGEONS.filter((d) => !d.tutorial && !d.boss).map((d) => {
              const rec = d.level <= runsDone + 1 ? 'Suitable' : d.level <= runsDone + 3 ? 'Risky' : 'Deadly'
              return (
                <button key={d.id} onClick={() => act.chooseDungeon(d.id)}
                  className={`flex flex-col rounded-lg border-2 bg-gradient-to-br p-2 text-left transition hover:-translate-y-0.5 hover:scale-[1.02] ${d.backdrop} ${d.highRisk ? 'border-red-600' : 'border-slate-600'}`}>
                  <div className="flex items-center justify-between"><span className="text-3xl">{d.icon}</span><span className={`rounded px-1.5 text-xs font-bold ${rec === 'Suitable' ? 'bg-emerald-800' : rec === 'Risky' ? 'bg-amber-800' : 'bg-red-800'}`}>{rec}</span></div>
                  <div className="text-base font-bold">{d.name}</div>
                  <div className="text-xs text-slate-300">Lv {d.level} · {d.blurb}</div>
                  <div className="mt-1 text-xs text-slate-400">Foes: {d.enemies.map((e) => ENEMY_MAP[e].name).join(', ')}</div>
                  <div className="text-xs text-slate-400">Loot: {[...new Set(d.objectPool.map((o) => CONTAINERS[o.kind].label))].join(', ')}</div>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="text-base text-red-300">Dungeon selection is locked. There is only one path left.</div>
            <button onClick={() => act.chooseDungeon('fortress')} className="animate-pulse rounded-lg border-2 border-red-500 bg-red-900 px-8 py-3 text-xl font-black hover:bg-red-800">🏯 Assault the Secret Fortress</button>
          </div>
        )}
      </Panel>
    )
  }

  if (g.phase === 'entry' && dungeon && run) return (
    <Panel title={`Entering ${dungeon.name}`}>
      <div className="flex items-start gap-6">
        <div className="flex-1 text-base text-slate-300">
          <p>Roll 3D6 at the threshold — the total sets this dungeon's modifier. <b className="text-fuchsia-300">6-6-6</b> also opens a hidden Secret Room vault (Mythic 10%).</p>
          <div className="mt-1 flex flex-wrap gap-2 text-xs">{MODIFIERS.map((m) => <span key={m.mod.id} className={`rounded px-1.5 py-0.5 ${run.modifier?.id === m.mod.id ? 'bg-cyan-700' : 'bg-slate-800'}`}>{m.min}–{m.max}: {m.mod.icon} {m.mod.name}</span>)}</div>
          <OddsLine table={dungeon.highRisk ? 'highRarity' : 'standard'} luck={dv.luckMult} />{dungeon.highRisk && <div className="text-xs text-red-300">HIGH RISK: every container and corpse here rolls on the High-Rarity table.</div>}
          <div className="text-sm text-slate-500">{run.maxSteps} rooms, then the guardian. Early extraction unlocks after room 4. Rerolls this dungeon: {run.rerollsLeft}/3.</div>
        </div>
        <div className="flex shrink-0 flex-col gap-2">
          {!run.entryDice ? <BigBtn onClick={act.rollEntryDice} cls="bg-amber-600 hover:bg-amber-500">🎲 Roll Entry Dice</BigBtn>
            : <BigBtn onClick={act.enterDungeon} cls="bg-cyan-600 hover:bg-cyan-500">Enter ({run.entryDice.join('-')}) →</BigBtn>}
          {!run.entryDice && <Btn onClick={act.backToHub} cls="bg-slate-700">← Back</Btn>}
        </div>
      </div>
    </Panel>
  )

  if (g.phase === 'explore' && run && dungeon) {
    const atExit = run.step >= run.maxSteps
    const r = run.lastResult
    const canExtract = run.nodesCleared >= 4 && !atExit
    return (
      <div className="flex h-full gap-3">
        <div className="flex w-64 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-950 p-2 text-center">
          {atExit ? (
            <>
              <div className="text-base text-red-200">The exit is guarded.</div>
              <BigBtn onClick={act.confrontGuardian} cls="w-full bg-red-700 hover:bg-red-600">⚠️ Confront Guardian</BigBtn>
            </>
          ) : run.stage === 'roll' ? (
            <>
              <div className="text-xs uppercase text-slate-500">Room {run.step + 1}/{run.maxSteps}</div>
              <BigBtn onClick={act.rollNodeDice} cls="w-full bg-amber-600 hover:bg-amber-500 text-lg">🎲 Roll {dv.diceCount} Dice</BigBtn>
              <div className="text-xs text-slate-400">6 symbols ⚔️🔍🏋️🍀💤💀 + pips 1–6{run.companionDie === null && g.party.length ? ' · companion die included' : ''}</div>
              <div className={`text-xs font-bold ${run.rerollsLeft ? 'text-amber-300' : 'text-red-400'}`}>🎲 Rerolls {run.rerollsLeft}/3</div>
            </>
          ) : r ? (
            <>
              <div className="text-sm text-slate-400">{r.card.icon} {r.card.title}</div>
              <div className="flex gap-1">{r.check.dice.map((v, i) => <PixelDie key={i} value={v} size={64} rollKey={`${run.step}-${i}-${v}`} />)}</div>
              <div className="text-sm text-slate-400">{r.check.mod >= 0 ? '+' : '−'}{Math.abs(r.check.mod)} = <b>{r.check.total}</b> vs DC {r.check.dc}</div>
              <div className={`text-xl font-black ${OUTCOME_COLOR[r.check.tier]}`}>{OUTCOME_LABEL[r.check.tier]}{r.check.triple ? ` (${r.check.triple}${r.check.triple}${r.check.triple})` : ''}</div>
              <div className="max-h-16 overflow-y-auto text-xs text-slate-300">{r.lines.join(' · ') || 'Nothing happens.'}</div>
            </>
          ) : <div className="text-sm text-slate-400">Read your dice…</div>}
          {canExtract && <Btn onClick={act.extractEarly} cls="mt-1 w-full bg-slate-700">🏃 Extract early (no clear bonus)</Btn>}
        </div>
        <div className="flex flex-1 gap-2">
          {run.stage === 'cards' && run.cards ? run.cards.map((c, i) => {
            const st = CARD_RARITY_STYLE[c.rarity]
            return (
              <button key={`${run.step}-${c.id}-${i}`} onClick={() => act.chooseCard(i)}
                className={`flex flex-1 animate-pop flex-col rounded-xl border-[3px] bg-gradient-to-b from-slate-800 to-slate-950 p-3 text-left transition hover:-translate-y-1 hover:border-cyan-300 ${st.border} ${st.glow}`}
                style={{ animationDelay: `${i * 0.08}s` }}>
                <div className="flex justify-between text-xs uppercase"><span className={SYMBOL_META[c.symbol].color}>{SYMBOL_META[c.symbol].icon} {SYMBOL_META[c.symbol].label}</span><span className={st.text}>{st.label}</span></div>
                <div className="my-1 text-center text-5xl">{c.icon}</div>
                <div className="text-lg font-bold leading-tight">{c.title}</div>
                <div className="flex-1 text-sm text-slate-400">{c.text}</div>
                <div className="mt-1 text-sm text-cyan-300">🎲 pips + {c.stat} vs DC {c.dc}</div>
              </button>
            )
          }) : run.stage === 'result' ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 p-3 text-center">
              <div className="text-base text-slate-300">Loot the lit containers and corpses, then move on. Dim objects blended into the dark need a Scout success to light up.</div>
              {!atExit && <BigBtn onClick={act.nextNode} cls="bg-cyan-600 hover:bg-cyan-500 text-lg">Next Room →</BigBtn>}
              <div className="text-xs text-slate-500">Unfinished containers move to Left Behind — nothing is lost.</div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-center gap-1 rounded-xl border border-dashed border-slate-700 p-3 text-sm text-slate-400">
              <div><b className="text-slate-200">Stage 1:</b> 2 matching symbols (≈41.6%) upgrade the room — e.g. 🔍🔍 spawns a Rare Safe; 3 matching (≈2.8%) is a major upgrade — 🔍🔍🔍 a High-Tier Vault.</div>
              <div><b className="text-slate-200">Stage 2:</b> 6-6-6 Critical Success · 1-1-1 Critical Fail · 2-2-2…5-5-5 Jackpots · otherwise pips + stat vs DC (Crit / Success / Normal / Fail).</div>
              <div className="text-xs">Card pool: {CARDS.length} encounters across 6 symbols. LUK raises Rare & Epic card odds.</div>
            </div>
          )}
        </div>
      </div>
    )
  }

  if (g.phase === 'combat' && g.combat) {
    const c = g.combat
    const boss = c.enemies.some((e) => e.boss && e.hp > 0)
    return (
      <div className="flex h-full gap-3">
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <span className="font-bold uppercase text-slate-300">Turn {c.turn}</span>
            {c.kind !== 'normal' && <span className="rounded bg-red-800 px-1.5 text-xs uppercase text-red-100">{c.kind}</span>}
            {c.preemptiveCrit && <span className="text-amber-300">Bloodlust: first hit crits</span>}
            {c.awakened && <span className="font-bold text-amber-300">AWAKENED ×1.5</span>}
            {c.chain >= 2 && <span className="font-bold text-orange-300">Chain ×{c.chain}</span>}
            <span>Click a die to hold it, then reroll — <b className={c.rerollsLeft ? 'text-amber-300' : 'text-red-400'}>Rerolls {c.rerollsLeft}/3</b> (shared dungeon pool).</span>
          </div>
          {boss && c.turn % 3 === 0 && <div className="animate-pulse rounded bg-red-900/70 px-2 py-1 text-base font-bold text-red-200">⚠️ ORBITAL DECREE this turn — Defend faces build block!</div>}
          <div className="flex items-center gap-3">
            {c.dice.map((die, i) => (
              <div key={`${c.turn}-${i}-${die.face}`} className="flex flex-col items-center gap-1">
                <PixelDie size={128} icon={FACE_META[die.face].icon} onClick={() => act.toggleHold(i)} held={die.held} ring={die.held ? 'rounded-2xl ring-4 ring-amber-300' : `rounded-2xl ring-2 ${FACE_RING[die.face]}`} rollKey={`${c.turn}-${i}-${die.face}`} />
                <span className="text-xs font-bold text-slate-300">{FACE_META[die.face].label.split(' ')[0]}</span>
              </div>
            ))}
            <div className="ml-2 flex flex-col gap-2">
              <BigBtn onClick={act.rerollCombat} disabled={c.rerollsLeft <= 0} cls="bg-slate-700 hover:bg-slate-600">🎲 Reroll unheld</BigBtn>
              <BigBtn onClick={act.executeTurn} cls="bg-rose-700 hover:bg-rose-600 text-lg">⚔️ Execute</BigBtn>
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            {g.inventory.map((it, i) => { const d = defOf(it); return d?.category === 'consumable' ? <Btn key={i} onClick={() => act.useInv(i)} cls="bg-pink-800">{d.icon} {d.name}</Btn> : null })}
          </div>
        </div>
        <div className="w-72 shrink-0 rounded-lg border border-slate-800 bg-slate-950 p-2 text-xs text-slate-400">
          <div className="mb-1 font-bold text-slate-300">Faces</div>
          <div>⚔️ Attack (STR) · 🔮 Skill (INT, 3 MP) · 🌀 Element ({dv.element}) · 🛡️ Defend → block · 💥 Crit ×2/×4/×10 · · Miss</div>
          <div className="mt-1">Matching faces chain: pair ×2, triple ×4, four ×10 (per die).</div>
          <div className="mt-1">🔥+🌪️ Firestorm AoE · 💧+⚡ Electrocute stun+crit · 🔥+💧 Steam armor-shred</div>
        </div>
      </div>
    )
  }

  if (g.phase === 'offer') return (
    <Panel title="📨 The Dictator's Envoy">
      <p className="text-base italic text-fuchsia-200">“You have fought well. Too well. Join the World Dictator and your power will double. The people you fight are monsters anyway… aren't they?”</p>
      <div className="mt-3 flex gap-3">
        <BigBtn onClick={() => act.answerOffer(true)} cls="border border-fuchsia-500 bg-fuchsia-950 hover:bg-fuchsia-900">Accept the offer (+1 tier to every stat)</BigBtn>
        <BigBtn onClick={() => act.answerOffer(false)} cls="bg-emerald-700 hover:bg-emerald-600">Refuse (VIT +1 tier)</BigBtn>
      </div>
    </Panel>
  )

  if (g.phase === 'bossIntro') return (
    <Panel title="🏯 The Throne Room">
      <p className="text-base italic text-red-200">“So. Another hero. Another life. You roll, you die, you roll again. Kneel — or be erased.”</p>
      <p className="mt-1 text-sm text-slate-400">Balance target: an average of A-rank stats (32× F). Your average power: <b className="text-white">{(Object.values(dv.power).reduce((a, b) => a + b, 0) / 5).toFixed(1)}×</b></p>
      <div className="mt-3 flex gap-3">
        <BigBtn onClick={act.fightBoss} cls="bg-red-700 hover:bg-red-600">⚔️ Fight</BigBtn>
        {metaReady && <BigBtn onClick={onLetMeGo} cls="border border-cyan-300 bg-cyan-950 text-cyan-200 hover:bg-cyan-900">🗝️ “Let me go.”</BigBtn>}
      </div>
    </Panel>
  )

  if (g.phase === 'throne') return (
    <Panel title="👑 The Empty Throne">
      <p className="text-base italic text-violet-200">The Dictator lies still. The throne hums with psychic power. With it, you could make the world safe — your way. Forever.</p>
      <div className="mt-3 flex gap-3">
        <BigBtn onClick={() => act.throneChoice(true)} cls="border border-violet-400 bg-violet-950 hover:bg-violet-900">Sit on the throne</BigBtn>
        <BigBtn onClick={() => act.throneChoice(false)} cls="bg-emerald-700 hover:bg-emerald-600">Walk away</BigBtn>
      </div>
    </Panel>
  )

  return null
}

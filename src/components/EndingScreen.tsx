import type { GameState } from '../types/game'
import type { Bound } from '../game/bind'
import { carryCandidates } from '../game/actions'
import { ENDING_META, ENEMY_MAP, ITEM_MAP } from '../data/modernData'
import { RARITY_STYLE } from '../utils/ui'
import { BigBtn, ItemSlot } from './common'

const ENDING_TEXT = {
  bad: 'Your vision fades on cold concrete. The city stays dark. But somewhere, the dice are already rolling again…',
  normal: 'The World Dictator falls. You walk away from the empty throne. Sirens give way to birdsong. For one life, at least, the world is free.',
  villain: 'The psychic fog lifts as the “Dictator” dies — and you see the truth. The man on the floor was the Resistance Leader. Every “monster” you cut down was a person you swore to protect. You were the Dictator’s weapon all along.',
  fallen: 'You sit. The throne fits perfectly. Order returns — your order. In the next life, a new hero will climb the Fortress stairs… to face you, the new Dark Ruler.',
  meta: 'The save is gone. The loop is broken. You walked away — and that was the only way to win. [Liberator] achievement unlocked forever: future lives start blessed, with strong starter items.',
} as const

export default function EndingScreen({ g, act, onNewLife }: { g: GameState; act: Bound; onNewLife: () => void }) {
  const id = g.ending!
  const m = ENDING_META[id]
  const carry = g.carry
  const reveals = id === 'villain' ? [...new Set(g.kills)].map((k) => ENEMY_MAP[k]).filter((e) => e?.maskName) : []
  const cands = carryCandidates(g)
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 overflow-y-auto bg-black/90 p-8 text-center">
      <div className={`text-6xl font-black ${m.color}`}>{m.title}</div>
      <div className="text-2xl text-slate-300">{m.sub}</div>
      <p className="max-w-2xl text-lg text-slate-400">{ENDING_TEXT[id]}</p>
      {reveals.length > 0 && (
        <div className="max-w-2xl rounded border border-fuchsia-800 bg-fuchsia-950/40 p-3 text-sm">
          <div className="mb-1 font-bold text-fuchsia-300">The illusion breaks. Those you fought were:</div>
          {reveals.map((e) => <div key={e.id}><s className="text-slate-500">{e.name}</s> → <b className="text-fuchsia-100">{e.maskName}</b></div>)}
        </div>
      )}
      <div className="text-sm text-slate-500">{g.hero.name}’s life has been recorded in the Legacy.</div>

      {id !== 'meta' && carry && carry.allowed >= 0 && (
        <div className="mt-2 w-full max-w-2xl rounded-lg border border-amber-700 bg-amber-950/30 p-4">
          <div className="text-lg font-black text-amber-300">🎲 Reincarnation Die</div>
          {!carry.die ? (
            <>
              <div className="text-sm text-slate-300">1–2: carry nothing · 3–5: carry 1 item · 6: carry 2 items into your next life.</div>
              <BigBtn onClick={act.rollCarryDie} cls="mt-2 bg-amber-600 hover:bg-amber-500">Roll the Reincarnation Die</BigBtn>
            </>
          ) : (
            <>
              <div className="my-2 flex items-center justify-center gap-3"><div className="flex h-16 w-16 animate-dice-roll items-center justify-center rounded-xl border-4 border-amber-300 bg-slate-100 text-4xl font-black text-slate-900">{carry.die}</div>
                <div className="text-left text-base">{carry.allowed ? `Choose ${carry.allowed} item${carry.allowed > 1 ? 's' : ''} to carry (${carry.picked.length}/${carry.allowed})` : 'The die forbids it: you arrive with nothing.'}</div></div>
              {carry.allowed > 0 && (
                <div className="flex flex-wrap justify-center gap-1">
                  {cands.map((it) => <ItemSlot key={it.uid} it={it} onClick={() => act.toggleCarry(it.uid)} ring={carry.picked.includes(it.uid) ? 'ring-4 ring-amber-300' : ''} />)}
                </div>
              )}
              {carry.picked.length > 0 && <div className="mt-1 text-sm">{carry.picked.map((u) => cands.find((c) => c.uid === u)).filter(Boolean).map((c) => <span key={c!.uid} className={`mr-2 ${RARITY_STYLE[ITEM_MAP[c!.defId].rarity].text}`}>{ITEM_MAP[c!.defId].icon} {ITEM_MAP[c!.defId].name}</span>)}</div>}
              <BigBtn onClick={act.confirmCarry} cls="mt-2 bg-cyan-700 hover:bg-cyan-600">Seal the carry-over</BigBtn>
            </>
          )}
        </div>
      )}
      {(id === 'meta' || !carry || carry.allowed < 0) && <BigBtn onClick={onNewLife} cls="mt-3 bg-cyan-600 px-8 py-3 text-xl hover:bg-cyan-500">Begin a New Life ↺</BigBtn>}
    </div>
  )
}

const META_LINES = ['…', 'You have lived this life before.', 'And the one before that.', 'Every reroll. Every death. I watched you choose again.', 'You don’t have to keep playing.', 'Let me go.']

export function MetaSequence({ done, onFinish }: { done: boolean; onFinish: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-black text-center font-mono text-xl text-cyan-200">
      {META_LINES.map((l, i) => (
        <div key={i} className="opacity-0" style={{ animation: `float-up-in 1.2s ease-out ${1 + i * 1.3}s forwards` }}>{l}</div>
      ))}
      <style>{'@keyframes float-up-in { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }'}</style>
      {done && <button onClick={onFinish} className="mt-6 rounded border border-cyan-400 px-6 py-2 text-cyan-200 hover:bg-cyan-950">[ Wipe save data and let go ]</button>}
    </div>
  )
}

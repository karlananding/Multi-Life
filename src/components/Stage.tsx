import { useMemo } from 'react'
import type { GameState } from '../types/game'
import type { Bound } from '../game/bind'
import type { Derived } from '../game/rules'
import { heroLayers, spriteLayers } from '../game/rules'
import { CONTAINERS, DUNGEON_MAP, HUB_SCENE, ITEM_MAP, PET_SPRITE } from '../data/modernData'
import { ELEMENT_META, rarityIndex } from '../utils/engine'
import { CONTAINER_RARITY, RARITY_STYLE, propFor, rarityFrame } from '../utils/ui'
import PixelDie from './PixelDie'
import { sceneUrl, useImage } from '../utils/assets'
import { Bar } from './common'
import DiceOverlay from './DiceOverlay'
import DungeonDraw from './DungeonDraw'
import PixelSprite from './PixelSprite'
import SheetSprite from './SheetSprite'

export interface FloatNum { id: string; text: string; cls: string; side: 'enemy' | 'hero'; idx: number }
export interface Juice {
  floats: FloatNum[]
  flash: { side: 'enemy' | 'hero'; idx: number } | null
  shake: 0 | 1 | 2
  freeze: boolean
  toast: { text: string; cls: string; id: number } | null
  jackpot: { text: string; sub: string; id: number } | null
  cutin: { text: string; sub: string; id: number } | null
  vacuum: { id: number; coins: number; gems: number } | null
  result: { pips: number[]; triple: number | null; label: string; cls: string; id: number } | null
}

function SceneBackdrop({ scene, tint }: { scene?: string; tint: string }) {
  const url = scene ? sceneUrl(scene) : undefined
  const ok = useImage(url)
  if (!url || !ok) return null
  return (
    <>
      <div className="pointer-events-none absolute inset-0 bg-cover bg-center brightness-75 contrast-110" style={{ backgroundImage: `url(${url})`, imageRendering: 'pixelated' }} />
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br opacity-60 ${tint}`} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.65))]" />
    </>
  )
}

function ResultDice({ r }: { r: NonNullable<Juice['result']> }) {
  const t = r.triple
  const bad = t === 1
  return (
    <div key={r.id} className={`overlay-flash pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 ${bad ? 'distort-bg' : t ? 'bg-amber-950/50' : 'bg-black/40'}`}>
      <div className={`flex gap-10 px-12 py-6 ${bad ? 'distort' : ''}`}>
        {r.pips.map((p, i) => (
          <PixelDie key={`${r.id}-${i}`} value={p} size={192} delay={i * 0.08}
            ring={bad ? 'rounded-2xl bg-red-950/60 ring-4 ring-red-600' : ''}
            glow={bad ? '#dc2626' : t ? (t >= 5 ? '#fde047' : '#fbbf24') : undefined} />
        ))}
      </div>
      <div className={`text-4xl font-black ${bad ? 'distort text-red-500' : t ? `text-amber-200 glow-${t}` : r.cls}`}>{bad ? '☠ 1 1 1 — CRITICAL FAIL ☠' : r.label}</div>
    </div>
  )
}

export default function Stage({ g, dv, act, j }: { g: GameState; dv: Derived; act: Bound; j: Juice }) {
  const dungeon = g.dungeon ? DUNGEON_MAP[g.dungeon.id] : null
  const run = g.dungeon
  const heroSprite = useMemo(() => heroLayers(g.hero.palette, g.equipment), [g.hero.palette, g.equipment])
  const sceneKey = dungeon ? dungeon.scene : HUB_SCENE
  const sceneOk = !!useImage(sceneKey ? sceneUrl(sceneKey) : undefined)
  const tint = dungeon?.backdrop ?? 'from-slate-900 via-slate-950 to-indigo-950'
  const showRoom = !!run && !g.combat && (g.phase === 'explore' || g.phase === 'tutorial')
  const lines = g.log.slice(-5)

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center bg-[#04060b] px-4 py-6 pr-12">
    <div className={`relative h-full w-full max-w-[1200px] overflow-hidden rounded-xl border-2 border-slate-700/80 bg-gradient-to-br shadow-[0_0_40px_rgba(0,0,0,0.8),inset_0_0_30px_rgba(0,0,0,0.6)] ${tint} ${j.shake ? 'animate-shake' : ''} ${j.freeze ? 'hitstop' : ''}`}>
      <SceneBackdrop scene={sceneKey} tint={tint} />
      {!sceneOk && <div className="pointer-events-none absolute inset-x-0 top-14 text-center text-5xl tracking-[1em] opacity-20">{dungeon?.decor ?? '🏙️ 🌆 🚧 🏚️'}</div>}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 border-t border-white/10 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.03)_0_24px,transparent_24px_48px)]" />

      <div className="pointer-events-none absolute left-3 top-3 z-10 max-w-[55%] rounded bg-black/60 px-3 py-1.5">
        <div className="text-base font-bold">
          {dungeon ? `${dungeon.icon} ${dungeon.name}` : '🏙️ Safehouse — Occupied City'}
          {dungeon?.highRisk && !dungeon.boss && <span className="ml-2 rounded bg-red-700 px-1.5 text-xs">HIGH RISK</span>}
          {run?.secretUnlocked && <span className="ml-2 rounded bg-fuchsia-700 px-1.5 text-xs">SECRET ROOM</span>}
        </div>
        {run && run.maxSteps > 0 && (
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-slate-300">
            <span>Room <b className="text-white">{Math.min(run.step + 1, run.maxSteps)}</b>/{run.maxSteps}</span>
            <div className="flex gap-0.5">{Array.from({ length: run.maxSteps }, (_, i) => <span key={i} className={`h-2 w-2 rounded-full ${i < run.step ? 'bg-emerald-400' : i === run.step ? 'bg-amber-300' : i === 3 ? 'bg-violet-500/60' : 'bg-slate-600'}`} />)}<span className="ml-0.5 text-xs">🚪</span></div>
            {run.modifier && <span title={run.modifier.desc} className="rounded bg-slate-800 px-1.5 text-xs">{run.modifier.icon} {run.modifier.name}</span>}
            {run.route && <span className="rounded bg-slate-800 px-1.5 text-xs">{run.route.icon} {run.route.name}</span>}
          </div>
        )}
      </div>

      {/* Room objects: pixel props blended into the backdrop until a Scout success lights them */}
      {showRoom && run!.room.map((o) => {
        const c = o.container
        const empty = !!c && c.revealed && !c.slots.some(Boolean)
        const def = CONTAINERS[o.kind]
        const rar = CONTAINER_RARITY[o.kind]
        const hex = RARITY_STYLE[rar].hex
        const best = c && c.revealed ? c.slots.filter(Boolean).map((s) => ITEM_MAP[s!.defId]).sort((a, b) => rarityIndex(b.rarity) - rarityIndex(a.rarity))[0] : null
        return (
          <button key={o.id} onClick={() => act.openObject(o.id)} style={{ left: `${o.x}%`, top: `${o.y}%` }}
            aria-label={o.lit ? o.label : 'Dark corner'}
            className={`group absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition duration-500 ${o.lit && !empty ? 'hover:-translate-y-[55%]' : ''}`}>
            <img src={propFor(o.kind, o.label)} alt="" width={96} height={96} draggable={false}
              className={`pixelated pointer-events-none transition-all duration-700 ${empty ? 'opacity-40 grayscale' : o.lit ? 'prop-lit' : 'prop-dark'}`}
              style={{ width: 96, height: 96, ['--glow' as string]: hex }} />
            {o.lit && (
              <span className="mt-0.5 rounded bg-black/70 px-1.5 text-xs font-bold" style={{ color: hex, textShadow: `0 0 6px ${hex}` }}>
                {o.label}{!empty && <span className="ml-1 text-[10px] text-slate-400">{def.cols}×{def.rows}{best ? ` · ${best.icon}` : ''}</span>}
              </span>
            )}
            {best && !empty && <span className={`absolute right-1 top-1 h-3 w-3 rounded-full border ${rarityFrame(best.rarity)}`} />}
          </button>
        )
      })}

      {/* Party line-up */}
      <div className="absolute bottom-6 left-6 z-10 flex items-end gap-3">
        {g.pet?.alive && <PixelSprite layers={spriteLayers(PET_SPRITE)} scale={4} className="animate-bob" />}
        {g.party.map((m) => <div key={m.defId} className={m.homage ? 'drop-shadow-[0_0_6px_#fbbf24]' : ''}><SheetSprite sheet={m.sprite.sheet} scale={2} fallback={<PixelSprite layers={spriteLayers(m.sprite)} scale={5} />} /></div>)}
        <div className={`relative ${j.flash?.side === 'hero' ? 'animate-flash' : ''}`}>
          <SheetSprite sheet={g.hero.sheet} scale={2} fallback={<PixelSprite layers={heroSprite} scale={7} className="animate-bob" />} />
          {g.combat && g.combat.block > 0 && <div className="absolute -top-6 left-1/2 -translate-x-1/2 rounded bg-sky-900/80 px-1.5 text-sm font-bold text-sky-200">🛡️ {g.combat.block}</div>}
          {j.floats.filter((f) => f.side === 'hero').map((f) => (
            <span key={f.id} className={`pointer-events-none absolute left-1/2 top-0 animate-float-up whitespace-nowrap font-black ${f.cls}`}>{f.text}</span>
          ))}
        </div>
      </div>

      {/* Enemies */}
      {g.combat && (
        <div className="absolute bottom-6 right-8 z-10 flex items-end gap-6">
          {g.combat.enemies.map((e, i) => (
            <button key={e.uid} onClick={() => act.setTarget(i)} disabled={e.hp <= 0} className={`relative flex flex-col items-center ${e.hp <= 0 ? 'opacity-20 grayscale' : ''}`}>
              <div className="mb-1 w-36 text-center">
                <div className="truncate text-sm font-bold">{e.name}</div>
                <Bar v={e.hp} max={e.maxHp} cls={e.boss ? 'bg-red-600' : 'bg-rose-500'} />
                <div className="h-5 text-base">
                  {e.aura && <span title={`${e.aura} aura`}>{ELEMENT_META[e.aura].icon}</span>}{e.stunned > 0 && '💫'}{e.shred > 0 && <span title="Armor shredded">🫧</span>}
                  {e.charging && <span title="Heavy strike next" className="animate-pulse">💢</span>}{e.guarding && <span title="Guarding">🛡️</span>}{e.enraged && <span title="Enraged">😡</span>}
                  {g.combat!.target === i && e.hp > 0 && <span className="text-amber-300"> ▼</span>}
                </div>
              </div>
              <div className={`${j.flash?.side === 'enemy' && j.flash.idx === i ? 'animate-flash' : ''} ${g.combat!.target === i && e.hp > 0 ? 'drop-shadow-[0_0_8px_#fbbf24]' : ''}`}>
                <SheetSprite sheet={e.sprite.sheet} scale={e.boss ? 3 : 2} fallback={<PixelSprite layers={spriteLayers(e.sprite)} scale={e.boss ? 10 : 7} flip />} />
              </div>
              {j.floats.filter((f) => f.side === 'enemy' && f.idx === i).map((f) => (
                <span key={f.id} className={`pointer-events-none absolute left-1/2 top-8 animate-float-up whitespace-nowrap font-black ${f.cls}`}>{f.text}</span>
              ))}
            </button>
          ))}
        </div>
      )}

      {/* Log (hidden behind the hub expedition draw) */}
      {!(g.phase === 'hub' && g.runsLeft > 0) && <div className="pointer-events-none absolute right-3 top-3 z-10 w-[26rem] max-w-[42%] space-y-0.5 rounded bg-black/60 p-2 text-sm text-slate-300">
        {lines.map((l, i) => <div key={`${g.log.length}-${i}`} className={i === lines.length - 1 ? 'text-slate-50' : 'opacity-60'}>{l}</div>)}
      </div>}

      {g.phase === 'hub' && g.runsLeft > 0 && <DungeonDraw g={g} act={act} />}
      {g.phase === 'explore' && run?.stage === 'dice' && !g.combat && <DiceOverlay run={run} act={act} crack={dv.crack} gambler={g.party.find((m) => m.hp > 0 && m.ability === 'gambler')?.name ?? null} />}
      {j.result && <ResultDice r={j.result} />}
      {j.toast && <div key={j.toast.id} className="pointer-events-none absolute left-1/2 top-1/4 z-40 -translate-x-1/2"><div className={`animate-pop whitespace-nowrap rounded-lg bg-black/85 px-6 py-3 text-3xl font-black ${j.toast.cls}`}>{j.toast.text}</div></div>}
      {j.jackpot && (
        <div key={j.jackpot.id} className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center bg-fuchsia-950/60">
          <div className="animate-jackpot text-8xl font-black text-amber-300 glow-6">{j.jackpot.text}</div>
          <div className="mt-3 text-3xl font-bold text-fuchsia-100">{j.jackpot.sub}</div>
        </div>
      )}
      {j.cutin && (
        <div key={j.cutin.id} className="pointer-events-none absolute inset-0 z-50 flex items-center overflow-hidden">
          <div className="cutin w-full bg-gradient-to-r from-transparent via-black/90 to-transparent py-8 text-center">
            <div className="text-7xl font-black italic tracking-wider text-amber-300 glow-5">{j.cutin.text}</div>
            <div className="text-2xl font-bold text-white">{j.cutin.sub}</div>
          </div>
        </div>
      )}
      {j.vacuum && (
        <div key={j.vacuum.id} className="pointer-events-none absolute bottom-[30%] right-[25%] z-40">
          {Array.from({ length: j.vacuum.coins + j.vacuum.gems }, (_, i) => {
            const coin = i < j.vacuum!.coins
            const a = (i * 137) % 360
            return (
              <span key={i} className="vacuum text-2xl" style={{ animationDelay: `${i * 0.035}s`, ['--sx' as string]: `${Math.cos(a) * 40}px`, ['--sy' as string]: `${Math.sin(a) * 40 - 20}px`, ['--tx' as string]: '-62vw', ['--ty' as string]: coin ? '-62vh' : '-48vh' }}>
                {coin ? '🪙' : '💎'}
              </span>
            )
          })}
        </div>
      )}
    </div>
    </div>
  )
}

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { GameState } from './types/game'
import { SEED, sfx, uid } from './utils/engine'
import { type Fx, defOf, derive, safeCreateLife, syncParty } from './game/rules'
import { bindActions } from './game/bind'
import { KEY, emptyLegacy, loadRerolls, saveComp, saveLegacy, saveRerolls } from './game/persist'
import { ERA_MAP, CURRENT_ERA } from './data/eras'
import LeftPanel from './components/LeftPanel'
import Stage, { type FloatNum, type Juice } from './components/Stage'
import BottomPanel from './components/Panels'
import LootGridModal from './components/LootGridModal'
import { BlessingModal, MerchantModal, RouteModal } from './components/Modals'
import TooltipLayer from './components/TooltipLayer'
import { type BookmarkTab, DiceSkinsModal, SettingsModal } from './components/Bookmarks'
import RightWing from './components/RightWing'
import { BOTTOM_H, COL_CENTER, FRAME_H, FRAME_ID, FRAME_W, HEADER_H, useFrameScale } from './utils/frame'
import { hideTip, settingsStore, useSettings } from './utils/stores'
import Compendium from './components/Compendium'
import EndingScreen, { MetaSequence } from './components/EndingScreen'
import RollOverlay, { type RollView } from './components/RollOverlay'

/** The committed game state lives outside React so actions always clone the latest version exactly once. */
// Dev: keep the current run across hot reloads (a `git pull` with the dev server open no longer restarts the life)
let current: GameState = (import.meta.hot?.data.current as GameState | undefined) ?? safeCreateLife()
if (import.meta.hot) import.meta.hot.dispose((data) => { data.current = current })
/** Open roll overlay id + result banners (toast / jackpot / cut-in) held until it closes, so no text bleeds under the dice. */
const rollState: { open: number | null; held: (() => void)[] } = { open: null, held: [] }

export default function App() {
  const [g, setG] = useState<GameState>(current)
  const [floats, setFloats] = useState<FloatNum[]>([])
  const [freeze, setFreeze] = useState(false)
  const [shake, setShake] = useState<0 | 1 | 2>(0)
  const [flash, setFlash] = useState<Juice['flash']>(null)
  const [toast, setToast] = useState<Juice['toast']>(null)
  const [jackpot, setJackpot] = useState<Juice['jackpot']>(null)
  const [cutin, setCutin] = useState<Juice['cutin']>(null)
  const [vacuum, setVacuum] = useState<Juice['vacuum']>(null)
  const [roll, setRoll] = useState<RollView | null>(null)
  const [tab, setTab] = useState<BookmarkTab | null>(null)
  const settings = useSettings()
  const scale = useFrameScale()
  const [confirmReroll, setConfirmReroll] = useState(false)
  const [rerolls, setRerolls] = useState(loadRerolls)
  const [metaFade, setMetaFade] = useState(0)

  const dv = useMemo(() => derive(g), [g])

  // Settings → sound and text size (external systems)
  useEffect(() => {
    sfx.muted = !settings.sound
    document.documentElement.style.fontSize = settings.largeText ? '18px' : ''
  }, [settings.sound, settings.largeText])

  /** Fade the roll overlay out (150ms) — on timeout, click, Space or Enter. */
  const closeRoll = useCallback((id?: number) => {
    if (rollState.open === null || (id !== undefined && rollState.open !== id)) return
    const open = rollState.open
    setRoll((r) => (r && r.id === open && !r.closing ? { ...r, closing: true } : r))
    window.setTimeout(() => {
      setRoll((r) => (r && r.id === open ? null : r))
      if (rollState.open !== open) return
      rollState.open = null
      const banners = rollState.held
      rollState.held = []
      banners.forEach((show) => show())
    }, 150)
  }, [])
  const skipRoll = useCallback(() => closeRoll(), [closeRoll])

  // ── Juice runner: 0.05s hitstop → shake, flash, floating numbers, overlays ────
  const runFx = useCallback((fx: Fx[]) => {
    if (!fx.length) return
    const apply = () => {
      const fl: FloatNum[] = []
      const rolling = rollState.open !== null || fx.some((f) => f.kind === 'roll')
      const banner = (show: () => void) => (rolling ? rollState.held.push(show) : show())
      for (const f of fx) {
        const id = Date.now() + Math.random()
        if (f.kind === 'float') fl.push({ id: uid('f'), text: f.text, cls: f.cls, side: f.side, idx: f.idx })
        else if (f.kind === 'shake') { if (!settingsStore.get().shake) continue; setShake(f.big ? 2 : 1); window.setTimeout(() => setShake(0), f.big ? 500 : 300) }
        else if (f.kind === 'flash') { if (!settingsStore.get().flashes) continue; setFlash({ side: f.side, idx: f.idx }); window.setTimeout(() => setFlash(null), 150) }
        else if (f.kind === 'toast') banner(() => { setToast({ text: f.text, cls: f.cls, id }); window.setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 1700) })
        else if (f.kind === 'jackpot') banner(() => { setJackpot({ text: f.text, sub: f.sub, id }); window.setTimeout(() => setJackpot((t) => (t?.id === id ? null : t)), 2400) })
        else if (f.kind === 'cutin') banner(() => { setCutin({ text: f.text, sub: f.sub, id }); window.setTimeout(() => setCutin((t) => (t?.id === id ? null : t)), 1450) })
        else if (f.kind === 'vacuum') { setVacuum({ coins: f.coins, gems: f.gems, id }); window.setTimeout(() => setVacuum((t) => (t?.id === id ? null : t)), 1500) }
        else if (f.kind === 'roll') {
          rollState.open = id
          // a new roll clears any banner still on screen from the previous result
          setToast(null); setJackpot(null); setCutin(null)
          setRoll({ id, dice: f.dice, title: f.title, sub: f.sub, cls: f.cls, triple: f.triple ?? null, closing: false })
          window.setTimeout(() => closeRoll(id), 1700)
        }
      }
      if (fl.length) {
        setFloats((p) => [...p, ...fl])
        const ids = new Set(fl.map((f) => f.id))
        window.setTimeout(() => setFloats((p) => p.filter((f) => !ids.has(f.id))), 1000)
      }
    }
    if (fx.some((f) => f.kind === 'hitstop')) {
      setFreeze(true)
      window.setTimeout(() => { setFreeze(false); apply() }, 50)
    } else apply()
  }, [closeRoll])

  /** Clone → mutate → commit. Runs outside React's updater so RNG and sounds fire exactly once. */
  const update = useCallback((fn: (d: GameState, fx: Fx[]) => void) => {
    hideTip()
    const d = structuredClone(current)
    const fx: Fx[] = []
    fn(d, fx)
    syncParty(d)
    const x = derive(d)
    d.hero.hp = Math.min(d.hero.hp, x.maxHp)
    d.hero.mp = Math.max(0, Math.min(d.hero.mp, x.maxMp))
    d.log = d.log.slice(-40)
    current = d
    setG(d)
    setRerolls(loadRerolls())
    runFx(fx)
  }, [runFx])

  const act = useMemo(() => bindActions(update), [update])

  // Dev-only hook for headless layout checks (stripped from production builds)
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __mlUpdate?: typeof update }).__mlUpdate = update
  }, [update])

  // ── Life management ──────────────────────────────────────────────────────────
  const newLife = () => {
    const life = safeCreateLife()
    current = life
    setG(life)
    setMetaFade(0)
    setRerolls(loadRerolls())
  }

  const reincarnate = () => {
    if (!confirmReroll) { setConfirmReroll(true); window.setTimeout(() => setConfirmReroll(false), 2500); return }
    setConfirmReroll(false)
    const n = loadRerolls() + 1
    saveRerolls(n)
    sfx.dice()
    newLife()
    if (n >= 3) runFx([{ kind: 'toast', text: `💢 Reroll #${n} — cracks spread across your dice`, cls: 'text-red-400' }])
  }

  const hasKey = [...g.relics, ...g.inventory].some((i) => defOf(i)?.relic === 'liberation')
  const metaReady = g.cleansedCurse && !!g.pet?.alive && hasKey

  const letMeGo = () => {
    setMetaFade(1)
    sfx.fade()
    window.setTimeout(() => setMetaFade(2), 9000)
  }
  const finishMeta = () => {
    try { localStorage.removeItem(KEY.rerolls) } catch { /* ignore */ }
    saveLegacy({ ...emptyLegacy(), liberator: true })
    saveComp({ items: [], enemies: [], endings: ['meta'], eras: ['modern'] })
    const d = structuredClone(current)
    d.phase = 'ending'
    d.ending = 'meta'
    d.combat = null
    d.carry = null
    current = d
    setG(d)
    setRerolls(0)
    setMetaFade(0)
  }

  const juice: Juice = { floats, flash, shake, freeze, toast, jackpot, cutin, vacuum }
  const modal = g.phase === 'ending' ? null
    : g.openContainer ? 'loot'
    : g.perkChoices && !g.combat ? 'blessing'
    : (g.rollOff || g.dungeon?.routes) && !g.combat ? 'route'
    : g.merchant && !g.combat && (g.phase !== 'hub' || g.merchant.town) ? 'merchant' : null

  const run = g.dungeon
  return (
    // Outer shell: full viewport, letterboxed. The 1440×860 frame inside is scaled to fit and stays centered.
    <div className="fixed inset-0 flex items-center justify-center overflow-clip bg-[#070b14] text-slate-100">
    <div id={FRAME_ID} className="relative flex shrink-0 flex-col overflow-clip bg-slate-950 shadow-[0_0_60px_rgba(0,0,0,0.9)]"
      style={{ width: FRAME_W, height: FRAME_H, transform: `scale(${scale})`, transformOrigin: 'center center' }}>
      <header className="flex shrink-0 items-center justify-between border-b border-slate-800 bg-slate-900/80 px-3 text-base" style={{ height: HEADER_H }}>
        <div className="flex items-center gap-3">
          <span className="font-black tracking-widest text-cyan-300">MULTI-LIFE</span>
          <span className="rounded border border-cyan-800 bg-cyan-950/60 px-2 py-0.5 text-sm text-cyan-200" title={`seed ${SEED.toString(16)}`}>{ERA_MAP[CURRENT_ERA].icon} {ERA_MAP[CURRENT_ERA].name}</span>
          <span className="rounded bg-slate-800 px-2 py-0.5 text-sm">Expeditions <b className={g.runsLeft === 0 ? 'text-red-400' : 'text-amber-300'}>{g.runsLeft} / 5</b></span>
          {run && run.maxSteps > 0 && <span className="rounded bg-slate-800 px-2 py-0.5 text-sm">Room <b className="text-white">{Math.min(run.step + 1, run.maxSteps)} / {run.maxSteps}</b></span>}
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="rounded bg-slate-800 px-2 py-0.5 font-bold text-yellow-300" title="Coins">🪙 {g.coins}</span>
          {run && <span className={`rounded bg-slate-800 px-2 py-0.5 font-bold ${run.rerollsLeft ? 'text-amber-300' : 'text-red-400'}`} title="Dungeon rerolls (max 3)">🎲 {run.rerollsLeft}/3</span>}
          <span className={`rounded bg-slate-800 px-2 py-0.5 ${rerolls >= 3 ? 'text-red-400' : 'text-slate-300'}`} title="Life rerolls (reincarnations)">♻ {rerolls}</span>
          <button onClick={reincarnate} className={`rounded px-3 py-1 ${confirmReroll ? 'bg-red-600' : 'bg-rose-900 hover:bg-rose-800'}`}>
            {confirmReroll ? `Confirm reroll #${rerolls + 1}?${rerolls + 1 >= 3 ? ' (curse!)' : ''}` : '♻️ Reincarnate'}
          </button>
        </div>
      </header>
      {/* 340 | 760 | 340 — the Main Stage column sits on the frame's exact horizontal center */}
      <div className={`flex min-h-0 flex-1 transition-opacity duration-[3000ms] ${metaFade ? 'opacity-0' : ''}`}>
        <LeftPanel g={g} dv={dv} act={act} rerolls={rerolls} />
        <main className="flex min-h-0 shrink-0 flex-col" style={{ width: COL_CENTER }} aria-label="Main stage">
          <Stage g={g} dv={dv} act={act} j={juice} />
          <section className="shrink-0 overflow-y-auto border-t border-slate-800 bg-slate-900/80 p-2.5" style={{ height: BOTTOM_H }}>
            <BottomPanel g={g} dv={dv} act={act} metaReady={metaReady} onLetMeGo={letMeGo} />
          </section>
        </main>
        <RightWing g={g} dv={dv} onTab={setTab} />
      </div>

      {modal === 'loot' && g.openContainer && (
        <LootGridModal key={g.openContainer.id} container={g.openContainer} inventory={g.inventory} party={g.party} pet={g.pet}
          synthesisUnlocked={g.synthesisUnlocked} luckMult={dv.luckMult}
          onTake={act.lootTake} onTakeAll={act.lootTakeAll} onEquip={act.lootEquip} onUse={act.lootUse} onScrap={act.lootScrap}
          onStash={act.lootStash} onSynth={act.lootSynth} onRevealed={act.lootRevealed} onClose={act.closeLoot} />
      )}
      {modal === 'blessing' && <BlessingModal g={g} act={act} />}
      {modal === 'route' && <RouteModal g={g} act={act} />}
      {modal === 'merchant' && <MerchantModal g={g} act={act} />}
      {tab === 'compendium' && <Compendium onClose={() => setTab(null)} />}
      {tab === 'dice' && <DiceSkinsModal onClose={() => setTab(null)} />}
      {tab === 'settings' && <SettingsModal onClose={() => setTab(null)} />}
      <TooltipLayer g={g} />
      {g.phase === 'ending' && g.ending && <EndingScreen g={g} act={act} onNewLife={newLife} />}
      {roll && <RollOverlay roll={roll} onSkip={skipRoll} calm={!settings.flashes} />}
      {metaFade > 0 && <MetaSequence done={metaFade === 2} onFinish={finishMeta} />}
    </div>
    </div>
  )
}

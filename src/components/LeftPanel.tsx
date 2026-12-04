import { type DragEvent, useState } from 'react'
import type { EquipSlot, GameState, Rarity } from '../types/game'
import type { Bound } from '../game/bind'
import type { Derived } from '../game/rules'
import { TRAIT_META, companionStats, defOf, firstFree, heroLayers, spriteLayers, unlockedSlots } from '../game/rules'
import { STAT_KEYS } from '../game/persist'
import { scrapValue, sellPrice } from '../game/actions'
import { ELEMENT_META, effectiveGrade, effectivePower, gradeColor, gradeLabel, gradeOf, planSynthesis, rarityIndex, synthCompatible } from '../utils/engine'
import { ITEM_MAP, PERKS, PET_SPRITE } from '../data/modernData'
import { RARITY_STYLE, SLOT_ICON, itemStatLine, pct } from '../utils/ui'
import { endDrag, readDrag, startDrag, useDrag } from '../utils/stores'
import { Bar, Btn, ItemSlot } from './common'
import PixelDie from './PixelDie'
import PixelSprite from './PixelSprite'
import SheetSprite from './SheetSprite'
import InspectorModal from './InspectorModal'

interface Props { g: GameState; dv: Derived; act: Bound; rerolls: number }

const EQUIPPABLE = ['weapon', 'helmet', 'armor', 'accessory', 'bag', 'relic']
const STAT_NAME: Record<string, string> = { STR: 'STR', VIT: 'VIT', AGI: 'AGI', INT: 'INT', LUK: 'LUCK' }
const LUK_BADGE: Record<string, string> = {
  S: 'bg-fuchsia-500 text-white shadow-[0_0_10px_#e879f9]', A: 'bg-amber-400 text-slate-900 shadow-[0_0_8px_#fcd34d]', B: 'bg-violet-500 text-white',
  C: 'bg-sky-500 text-white', D: 'bg-emerald-600 text-white', E: 'bg-slate-500 text-white', F: 'bg-slate-700 text-slate-300',
}
const AURA_GLOW: Record<string, string> = { mythic: '#fb7185', gold: '#fbbf24', psychic: '#a78bfa' }
const SCRAP_TIERS: { max: Rarity; label: string }[] = [
  { max: 'common', label: 'Common only' }, { max: 'rare', label: 'Up to Rare (Green)' }, { max: 'epic', label: 'Up to Epic (Blue)' }, { max: 'unique', label: 'Up to Unique' },
]

export default function LeftPanel({ g, dv, act, rerolls }: Props) {
  const [sel, setSel] = useState<number | null>(null)
  const [mats, setMats] = useState<number[]>([])
  const [inspect, setInspect] = useState<number | 'pet' | null>(null)
  const [synthOpen, setSynthOpen] = useState(false)
  const [scrapMax, setScrapMax] = useState<Rarity>('common')
  const [scrapConfirm, setScrapConfirm] = useState(false)
  const drag = useDrag()
  const selIt = sel !== null ? g.inventory[sel] : null
  const selDef = defOf(selIt)
  const matDefs = mats.map((i) => defOf(g.inventory[i]))
  const plan = selDef && mats.length && matDefs.every(Boolean) ? planSynthesis([selDef, ...matDefs.map((x) => x!)], dv.luckMult) : null
  const canMat = (i: number) => !!selDef && g.synthesisUnlocked && i !== sel && !!g.inventory[i] && synthCompatible(selDef, ITEM_MAP[g.inventory[i]!.defId])
  const clear = () => { setSel(null); setMats([]) }
  const click = (i: number) => {
    if (!g.inventory[i]) { clear(); return }
    if (sel !== null && canMat(i)) { setMats(mats.includes(i) ? mats.filter((x) => x !== i) : mats.length < 2 ? [...mats, i] : mats); return }
    setSel(i); setMats([])
  }
  const lukGrade = effectiveGrade(g.hero.stats.LUK, dv.bonus.LUK)
  const doll: (EquipSlot | null)[] = [null, 'helmet', null, 'weapon', 'armor', 'accessory', null, 'bag', null]
  const shopOpen = !!g.merchant && (g.phase !== 'hub' || g.merchant.town)
  const runRerolls = g.dungeon?.rerollsLeft

  // ── Drag-and-drop helpers ──────────────────────────────────────────────────
  const synthOK = (a: number, b: number) => {
    if (!g.synthesisUnlocked || a === b) return false
    const A = defOf(g.inventory[a]), B = defOf(g.inventory[b])
    return !!A && !!B && synthCompatible(A, B)
  }
  const dragCat = drag?.from === 'inv' ? defOf(g.inventory[drag.idx])?.category : undefined
  const invRing = (i: number) => {
    if (!drag) return ''
    if (drag.from === 'inv') return synthOK(drag.idx, i) ? 'drop-synth' : ''
    const it = g.inventory[i]
    const need = drag.from === 'relic' ? 'relic' : drag.slot
    return !it || defOf(it)?.category === need ? 'drop-ok' : ''
  }
  const allow = (e: DragEvent) => e.preventDefault()
  const dropOnInv = (to: number) => (e: DragEvent) => {
    const s = readDrag(e)
    endDrag()
    if (!s) return
    if (s.from === 'inv') {
      if (s.idx === to) return
      if (synthOK(s.idx, to)) act.synthesize([{ where: 'inv', idx: to }, { where: 'inv', idx: s.idx }])
      else act.moveInv(s.idx, to)
      clear()
    } else if (s.from === 'equip') act.unequipTo(s.slot, to)
    else if (s.from === 'relic') act.unequipRelicTo(s.idx, to)
    else act.unequipCompanion(s.member, s.slot)
  }
  const dropOnBag = (e: DragEvent) => {
    e.preventDefault()
    const s = readDrag(e)
    endDrag()
    if (s?.from === 'equip') act.unequip(s.slot)
    else if (s?.from === 'relic') act.unequipRelic(s.idx)
    else if (s?.from === 'cgear') act.unequipCompanion(s.member, s.slot)
  }

  // ── Synthesis & scrap previews ─────────────────────────────────────────────
  const groups = new Map<string, number[]>()
  g.inventory.forEach((it, i) => {
    const d = defOf(it)
    if (d && d.rarity !== 'mythic' && !d.isJoker) groups.set(d.id, [...(groups.get(d.id) ?? []), i])
  })
  const sets = [...groups.entries()].filter(([, v]) => v.length >= 2)
  const scrapList = g.inventory.map((it) => defOf(it)).filter((d) => d && rarityIndex(d.rarity) <= rarityIndex(scrapMax))
  const scrapCoins = scrapList.reduce((s, d) => s + scrapValue(d!), 0)

  return (
    <aside className="flex w-[23%] min-w-[270px] max-w-[360px] shrink-0 flex-col gap-2 overflow-y-auto border-r border-slate-800 bg-slate-900/60 p-2 text-sm">
      {/* Hero */}
      <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
        <div className="flex items-center gap-2">
          <div className="flex h-[72px] w-[40px] shrink-0 items-end justify-center overflow-hidden rounded bg-slate-900">
            <SheetSprite sheet={g.hero.sheet} scale={1} fallback={<PixelSprite layers={heroLayers(g.hero.palette, g.equipment)} scale={3} />} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-base font-black leading-tight">{g.hero.name}</div>
            <span className={`rounded px-1.5 text-[10px] font-bold uppercase ${RARITY_STYLE[g.hero.birth].text} ${RARITY_STYLE[g.hero.birth].bg}`} title="Birth rarity">{g.hero.birth} birth</span>
            <div className="flex gap-2 text-xs"><span className="text-yellow-300">🪙 {g.coins}</span><span className={ELEMENT_META[g.hero.element].color}>{ELEMENT_META[g.hero.element].icon} {ELEMENT_META[g.hero.element].psychic}</span></div>
          </div>
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          <Bar label="HP" v={g.hero.hp} max={dv.maxHp} cls="bg-rose-500" tall />
          <Bar label="MP" v={g.hero.mp} max={dv.maxMp} cls="bg-sky-500" tall />
        </div>
        <div className="mt-1 text-[11px] text-slate-400">ATK {dv.atk} · DEF {dv.def} · SKL {dv.skill} · EVA {Math.round(dv.evade)}%</div>
      </section>

      {/* Stats (1×5 vertical) + the single compact die */}
      <section className="flex gap-2 rounded-lg border border-slate-800 bg-slate-950/70 p-2">
        <div className="flex flex-1 flex-col gap-0.5">
          {STAT_KEYS.map((k) => {
            const s = g.hero.stats[k]
            const label = gradeLabel(s, dv.bonus[k])
            const eg = effectiveGrade(s, dv.bonus[k])
            return (
              <div key={k} className={`flex items-center gap-1.5 rounded border px-1.5 py-0.5 ${s.cursed ? 'border-red-700 bg-red-950/40' : s.mult > 1 ? 'border-fuchsia-600 bg-fuchsia-950/30' : 'border-slate-800'}`}
                title={`Base ${gradeOf(s.tier)}${dv.bonus[k] ? ` +${dv.bonus[k]} gear` : ''}${s.mult > 1 ? ' · ×2 mutation' : ''}${s.cursed ? ' · ×0.5 curse' : ''} · performs at ${eg} (power ${effectivePower(s, dv.bonus[k]).toFixed(1)})`}>
                <span className="w-9 text-xs font-bold text-slate-400">{STAT_NAME[k]}</span>
                <span className={`w-9 text-base font-black leading-none ${gradeColor(label)}`}>{label.replace(' (Cursed)', '')}</span>
                <div className="h-1.5 flex-1 rounded bg-slate-800"><div className="h-full rounded bg-emerald-400" style={{ width: `${s.xp}%` }} /></div>
                <span className="w-10 text-right text-[10px] leading-tight">{s.cursed ? <span className="text-red-400">→{eg}</span> : s.mult > 1 ? <span className="text-fuchsia-300">×2</span> : ''}</span>
              </div>
            )
          })}
        </div>
        <div className="flex w-[76px] shrink-0 flex-col items-center gap-1 border-l border-slate-800 pl-2">
          <PixelDie value={g.lastDice[0] ?? 6} size={64} crack={dv.crack} glow={dv.diceAura ? AURA_GLOW[dv.diceAura] : undefined} rollKey={g.lastDice.join('-')} />
          <span className={`rounded px-1 text-[10px] ${LUK_BADGE[lukGrade[0]]}`} title="Your LUK grade colours your dice">LUK {lukGrade}</span>
          <span className="text-[10px] text-slate-400">×{dv.diceCount} dice</span>
          {runRerolls !== undefined && <span className={`text-[10px] font-bold ${runRerolls ? 'text-amber-300' : 'text-red-400'}`} title="Dungeon rerolls (max 3; only Unique+ potions restore them)">🎲 {runRerolls}/3</span>}
          <span className={`text-[10px] ${rerolls >= 3 ? 'text-red-400' : 'text-slate-500'}`} title="Life rerolls (reincarnations)">♻ {rerolls}{dv.crack ? ` · ${dv.crack}/3` : ''}</span>
        </div>
      </section>

      {/* Blessings & Curses */}
      <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
        <div className="mb-1 text-xs font-bold uppercase text-slate-400">Blessings & Curses</div>
        {g.hero.badges.length === 0 && g.perks.length === 0 ? <div className="text-xs text-slate-600">None yet. Blessings appear rarely (0.5%).</div> : (
          <div className="flex flex-wrap gap-1">
            {g.perks.map((p) => { const pk = PERKS.find((x) => x.id === p); return <span key={p} title={pk?.desc} className="rounded border border-amber-500/60 bg-amber-950/60 px-1.5 py-0.5 text-xs text-amber-200">✨ {pk?.icon} {pk?.name ?? p}</span> })}
            {g.hero.badges.map((b) => (
              <span key={b.id} title={`${b.desc}${b.kind === 'curse' ? (b.deep ? '\nDeep curse: only a Blessing encounter or a Legendary+ potion cleanses it.' : `\nTemporary: lifts in ${b.turns ?? '?'} rooms or when you leave the dungeon.`) : ''}`}
                className={`rounded px-1.5 py-0.5 text-xs ${b.kind === 'curse' ? (b.deep ? 'border border-red-500 bg-red-950 text-red-200' : 'bg-red-900/50 text-red-200') : b.kind === 'injury' ? 'bg-orange-900/70 text-orange-200' : 'bg-emerald-900/70 text-emerald-200'}`}>
                {b.kind === 'curse' ? '☠' : b.kind === 'injury' ? '🩼' : '✦'} {b.name}
                {b.kind === 'curse' && (b.deep ? <b className="ml-1 text-[10px] text-red-400">DEEP</b> : <span className="ml-1 text-[10px] text-red-300">⏳{b.turns ?? '?'}</span>)}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Equipment doll + 3 relics directly underneath */}
      <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
        <div className="mb-1 text-xs font-bold uppercase text-slate-400">Equipment</div>
        <div className="relative mx-auto grid w-fit grid-cols-3 gap-1">
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[96px] leading-none text-slate-800/60">🧍</div>
          {doll.map((s, i) => s ? (
            <ItemSlot key={i} it={g.equipment[s]} label={s === 'accessory' ? 'acc.' : s} icon={SLOT_ICON[s]} onClick={() => act.unequip(s)}
              ring={dragCat === s ? 'drop-ok' : ''}
              drag={{
                onStart: (e) => startDrag(e, { from: 'equip', slot: s }), onEnd: endDrag, onOver: allow,
                onDrop: (e) => { const src = readDrag(e); endDrag(); if (src?.from === 'inv') act.equipToSlot(src.idx, s) },
              }} />
          ) : <div key={i} className="h-12 w-12" />)}
        </div>
        <div className="mb-1 mt-2 text-xs font-bold uppercase text-slate-400">Relics (3)</div>
        <div className="flex justify-center gap-1">
          {g.relics.map((r, i) => (
            <ItemSlot key={i} it={r} label="relic" icon="🔮" onClick={() => act.unequipRelic(i)} ring={dragCat === 'relic' ? 'drop-ok' : ''}
              drag={{
                onStart: (e) => startDrag(e, { from: 'relic', idx: i }), onEnd: endDrag, onOver: allow,
                onDrop: (e) => { const src = readDrag(e); endDrag(); if (src?.from === 'inv') act.equipRelicAt(src.idx, i) },
              }} />
          ))}
        </div>
      </section>

      {/* Party & pet (click to inspect, drop items to equip) */}
      <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
        <div className="mb-1 text-xs font-bold uppercase text-slate-400">Party ({g.party.length}/{g.partyCap}) & Pet <span className="font-normal normal-case text-slate-600">— click to inspect</span></div>
        <div className="flex flex-wrap gap-1">
          {g.party.map((m, i) => {
            const st = companionStats(m)
            const ok = drag?.from === 'inv' && !!dragCat && unlockedSlots(m).includes(dragCat as EquipSlot)
            return (
              <button key={m.defId} onClick={() => setInspect(i)} onDragOver={(e) => ok && e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); const s = readDrag(e); endDrag(); if (s?.from === 'inv') act.equipCompanion(i, s.idx) }}
                className={`flex w-[76px] flex-col items-center rounded border-2 p-1 hover:bg-slate-800 ${RARITY_STYLE[m.rarity ?? 'common'].border} ${ok ? 'drop-ok' : ''}`}
                title={`${m.name} — ${m.title}\n${TRAIT_META[m.trait].icon} ${m.trait}: ${TRAIT_META[m.trait].desc}\nATK ${st.atk} · ARMOR ${st.armor} · ${st.element}`}>
                <div className="flex h-[34px] items-start overflow-hidden"><SheetSprite sheet={m.sprite.sheet} scale={1} fallback={<PixelSprite layers={spriteLayers(m.sprite)} scale={2} />} /></div>
                <div className="w-full truncate text-center text-[11px]">{ELEMENT_META[m.element].icon}{TRAIT_META[m.trait].icon} {m.name.split(' ')[0]}</div>
                <Bar v={m.hp} max={st.maxHp} cls="bg-emerald-500" thin />
                <div className="mt-0.5 flex gap-0.5 text-xs">{unlockedSlots(m).map((s) => <span key={s} className={m.gear?.[s] ? '' : 'opacity-25 grayscale'}>{m.gear?.[s] ? ITEM_MAP[m.gear[s]!.defId].icon : SLOT_ICON[s]}</span>)}</div>
              </button>
            )
          })}
          {g.party.length === 0 && <div className="py-2 text-xs text-slate-500">No companions yet — rescue strangers to recruit them.</div>}
          {g.pet && (
            <button onClick={() => setInspect('pet')} onDragOver={(e) => drag?.from === 'inv' && g.pet?.alive && !g.pet.carry && e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); const s = readDrag(e); endDrag(); if (s?.from === 'inv') act.giveTo(s.idx, 'pet') }}
              className={`flex w-[76px] flex-col items-center rounded border-2 p-1 hover:bg-slate-800 ${g.pet.alive ? 'border-amber-700' : 'border-slate-800 opacity-50'}`}>
              <PixelSprite layers={spriteLayers(PET_SPRITE)} scale={2} className={g.pet.alive ? 'animate-bob' : 'grayscale'} />
              <div className="text-[11px]">{g.pet.alive ? `🐕 ${g.pet.name}${g.pet.sulking ? ' 💢' : ''}` : `🪦 ${g.pet.name}`}</div>
              <Bar v={g.pet.hp} max={g.pet.maxHp} cls="bg-amber-500" thin />
              <span className="text-xs">{g.pet.carry ? ITEM_MAP[g.pet.carry.defId].icon : <span className="opacity-25">🦴</span>}</span>
            </button>
          )}
        </div>
      </section>

      {/* Backpack 4×6 */}
      <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-2" onDragOver={(e) => drag && drag.from !== 'inv' && e.preventDefault()} onDrop={dropOnBag}>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs font-bold uppercase text-slate-400">{defOf(g.equipment.bag)?.name ?? 'Pocket'} ({g.inventory.filter(Boolean).length}/{g.inventory.length})</span>
          <button onClick={() => { act.autoSort(); clear() }} className="rounded bg-slate-700 px-2 py-0.5 text-xs hover:bg-slate-600">Auto-Sort</button>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {g.inventory.slice(0, 24).map((it, i) => (
            <ItemSlot key={i} it={it} size="h-14 w-full" onClick={() => click(i)}
              onDouble={() => { const d = defOf(it); if (d && EQUIPPABLE.includes(d.category)) { act.equipInv(i); clear() } }}
              onContext={() => { if (defOf(it)?.category === 'consumable') { act.useInv(i); clear() } }}
              ring={`${sel === i ? 'ring-2 ring-white' : ''} ${mats.includes(i) ? 'ring-2 ring-fuchsia-400' : ''} ${canMat(i) && !mats.includes(i) ? 'animate-pulse' : ''} ${invRing(i)}`}
              drag={{ onStart: (e) => startDrag(e, { from: 'inv', idx: i }), onEnd: endDrag, onOver: allow, onDrop: dropOnInv(i) }} />
          ))}
        </div>
        <div className="mt-1 text-[10px] text-slate-500">Drag to move / equip · drop onto a matching copy to synthesize · double-click to equip · right-click to use</div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <button onClick={() => setSynthOpen(true)} className="rounded border border-fuchsia-500 bg-fuchsia-950 px-2 py-1 text-xs font-bold text-fuchsia-200 hover:bg-fuchsia-900">⚗️ Synthesis{sets.length ? ` (${sets.length})` : ''}</button>
          <select value={scrapMax} onChange={(e) => { setScrapMax(e.target.value as Rarity); setScrapConfirm(false) }} className="rounded border border-slate-700 bg-slate-900 px-1 py-1 text-xs">
            {SCRAP_TIERS.map((t) => <option key={t.max} value={t.max}>{t.label}</option>)}
          </select>
          <button disabled={!scrapList.length} onClick={() => { if (!scrapConfirm) { setScrapConfirm(true); return } act.scrapAll(scrapMax); setScrapConfirm(false); clear() }}
            className={`rounded px-2 py-1 text-xs font-bold disabled:opacity-30 ${scrapConfirm ? 'bg-red-600' : 'bg-orange-800 hover:bg-orange-700'}`}>
            {scrapConfirm ? `Confirm: ${scrapList.length} → +${scrapCoins}🪙` : `♻️ Scrap All (${scrapList.length})`}
          </button>
        </div>
        {selDef && sel !== null && (
          <div className="mt-2 rounded border border-slate-700 bg-slate-900 p-2">
            <div className={`font-bold ${RARITY_STYLE[selDef.rarity].text}`}>{selDef.icon} {selDef.name} <span className="text-xs uppercase text-slate-500">{RARITY_STYLE[selDef.rarity].label} {selDef.category}</span></div>
            <div className="text-xs text-slate-400">{selDef.desc} <span className="text-emerald-300">{itemStatLine(selDef, selIt?.plus)}</span></div>
            <div className="mt-1 flex flex-wrap gap-1">
              {EQUIPPABLE.includes(selDef.category) && <Btn onClick={() => { act.equipInv(sel); clear() }} cls="bg-emerald-700">Equip</Btn>}
              {selDef.category === 'consumable' && <Btn onClick={() => { act.useInv(sel); clear() }} cls="bg-pink-700">Use</Btn>}
              {shopOpen && <Btn onClick={() => { act.sellItem(sel); clear() }} cls="bg-yellow-700">Sell {sellPrice(selDef)}🪙</Btn>}
              <Btn onClick={() => { act.scrapInv(sel); clear() }} cls="bg-orange-800">Scrap +{scrapValue(selDef)}🪙</Btn>
              <Btn onClick={() => { act.dropInv(sel); clear() }} cls="bg-slate-700">Drop</Btn>
              {g.party.map((m, i) => firstFree(m.pouch) >= 0 && <Btn key={m.defId} onClick={() => { act.giveTo(sel, i); clear() }} cls="bg-indigo-800">→ {m.name.split(' ')[0]}</Btn>)}
              {g.pet?.alive && !g.pet.carry && <Btn onClick={() => { act.giveTo(sel, 'pet'); clear() }} cls="bg-amber-800">→ 🐕</Btn>}
            </div>
            {g.synthesisUnlocked && (plan ? (
              <button onClick={() => { act.synthesize([{ where: 'inv', idx: sel }, ...mats.map((idx) => ({ where: 'inv' as const, idx }))]); clear() }}
                className="mt-1.5 w-full rounded border border-fuchsia-400 bg-fuchsia-900 px-2 py-1 text-left hover:bg-fuchsia-800">
                <div className="font-bold">⚗️ Synthesize ×{plan.count} → {plan.category === 'relic' ? 'Relic' : plan.category}</div>
                <div className="text-xs">✦ +2 tiers {pct(plan.odds.crit)} · ✓ {pct(plan.odds.success)} · ✗ {pct(plan.odds.fail)} · ☠ {pct(plan.odds.critFail)}</div>
              </button>
            ) : <div className="mt-1 text-xs text-slate-500">⚗️ Pulsing items are exact-name copies — pick 1–2 to synthesize.</div>)}
          </div>
        )}
      </section>

      {/* Left Behind (zero-loss overflow) */}
      {g.leftBehind.length > 0 && (
        <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
          <div className="mb-1 text-xs font-bold uppercase text-slate-400">📦 Left Behind ({g.leftBehind.length}) — reopen any time</div>
          <div className="flex max-h-40 flex-col gap-1 overflow-y-auto">
            {g.leftBehind.map((c) => (
              <button key={c.id} onClick={() => act.openLeftBehind(c.id)} disabled={!!g.combat} className="flex items-center justify-between rounded border border-slate-800 px-2 py-1 text-left text-xs hover:bg-slate-800 disabled:opacity-40">
                <span className="truncate">{c.label}</span>
                <span className="shrink-0 text-slate-400">{c.slots.filter(Boolean).map((s) => ITEM_MAP[s!.defId].icon).slice(0, 6).join('')}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {inspect !== null && <InspectorModal g={g} act={act} target={inspect} onClose={() => setInspect(null)} />}
      {synthOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={() => setSynthOpen(false)}>
          <div className="overlay-in max-h-[88vh] w-[560px] overflow-y-auto rounded-xl border-2 border-fuchsia-500 bg-slate-900 p-5 shadow-[0_0_40px_rgba(232,121,249,0.35)]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between">
              <div className="text-xl font-black text-fuchsia-300">⚗️ Synthesis</div>
              <button onClick={() => setSynthOpen(false)} className="rounded bg-slate-700 px-3 py-1 text-sm hover:bg-slate-600">Close ✕</button>
            </div>
            {!g.synthesisUnlocked ? (
              <div className="rounded border border-dashed border-slate-700 p-4 text-sm text-slate-300">🔒 Synthesis is locked. Find the <b>Workshop</b> encounter card in a dungeon to learn it — once learned, every future life keeps it.</div>
            ) : (
              <>
                <p className="mb-2 text-sm text-slate-400">Merge 2–3 exact-name copies (same tier) into one item a tier higher. 3 copies have much better odds. You can also drag one item onto a matching copy in your bag.</p>
                <div className="flex flex-col gap-2">
                  {sets.map(([id, idxs]) => {
                    const d = ITEM_MAP[id]
                    const take = idxs.slice(0, Math.min(3, idxs.length))
                    const pl = planSynthesis(take.map(() => d), dv.luckMult)
                    return (
                      <div key={id} className={`flex items-center gap-3 rounded border-2 p-2 ${RARITY_STYLE[d.rarity].border} ${RARITY_STYLE[d.rarity].bg}`}>
                        <span className="text-3xl">{d.icon}</span>
                        <div className="flex-1">
                          <div className={`font-bold ${RARITY_STYLE[d.rarity].text}`}>{d.name} ×{idxs.length}</div>
                          {pl && <div className="text-xs text-slate-300">Using {pl.count}: ✦ {pct(pl.odds.crit)} · ✓ {pct(pl.odds.success)} · ✗ {pct(pl.odds.fail)} · ☠ {pct(pl.odds.critFail)}</div>}
                        </div>
                        <Btn onClick={() => act.synthesize(take.map((idx) => ({ where: 'inv' as const, idx })))} cls="bg-fuchsia-700 font-bold">Synthesize</Btn>
                      </div>
                    )
                  })}
                  {!sets.length && <div className="text-sm text-slate-500">No duplicate sets in your bag right now.</div>}
                </div>
                <div className="mt-3 text-right"><Btn onClick={() => act.synthesizeAll()} disabled={!sets.length} cls="bg-fuchsia-600 px-4 py-2 text-base font-black">⚗️ Synthesize All</Btn></div>
              </>
            )}
          </div>
        </div>
      )}
    </aside>
  )
}

import { useState } from 'react'
import type { EquipSlot, GameState } from '../types/game'
import type { Bound } from '../game/bind'
import type { Derived } from '../game/rules'
import { TRAIT_META, defOf, firstFree, heroLayers, spriteLayers } from '../game/rules'
import { STAT_KEYS } from '../game/persist'
import { sellPrice } from '../game/actions'
import { ELEMENT_META, effectiveGrade, effectivePower, gradeColor, gradeLabel, gradeOf, planSynthesis, rarityIndex, synthCompatible } from '../utils/engine'
import { ITEM_MAP, PET_SPRITE } from '../data/modernData'
import { RARITY_STYLE, itemStatLine, pct } from '../utils/ui'
import { Bar, Btn, DiceCracks, ItemSlot } from './common'
import PixelSprite from './PixelSprite'
import SheetSprite from './SheetSprite'

interface Props { g: GameState; dv: Derived; act: Bound; rerolls: number }

const EQUIPPABLE = ['weapon', 'helmet', 'armor', 'accessory', 'bag', 'relic']
const LUK_BADGE: Record<string, string> = {
  S: 'bg-fuchsia-500 text-white shadow-[0_0_10px_#e879f9]', A: 'bg-amber-400 text-slate-900 shadow-[0_0_8px_#fcd34d]', B: 'bg-violet-500 text-white',
  C: 'bg-sky-500 text-white', D: 'bg-emerald-600 text-white', E: 'bg-slate-500 text-white', F: 'bg-slate-700 text-slate-300',
}

export default function LeftPanel({ g, dv, act, rerolls }: Props) {
  const [sel, setSel] = useState<number | null>(null)
  const [mats, setMats] = useState<number[]>([])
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

  return (
    <aside className="flex w-[34%] min-w-[400px] max-w-[540px] flex-col gap-2 overflow-y-auto border-r border-slate-800 bg-slate-900/60 p-2 text-sm">
      {/* Hero */}
      <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
        <div className="flex items-center gap-2">
          <div className="flex h-[96px] w-[52px] shrink-0 items-end justify-center overflow-hidden rounded bg-slate-900">
            <SheetSprite sheet={g.hero.sheet} scale={1} fallback={<PixelSprite layers={heroLayers(g.hero.palette, g.equipment)} scale={4} />} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-1">
              <span className="truncate text-lg font-black">{g.hero.name}</span>
              <span className={`rounded px-1.5 text-xs font-bold uppercase ${RARITY_STYLE[g.hero.birth].text} ${RARITY_STYLE[g.hero.birth].bg}`} title="Birth rarity">{g.hero.birth} birth</span>
            </div>
            <div className="flex gap-3 text-sm"><span className="text-yellow-300">🪙 {g.coins}</span><span className="text-amber-300">◆ {g.shards}</span><span className={ELEMENT_META[g.hero.element].color}>{ELEMENT_META[g.hero.element].icon} {ELEMENT_META[g.hero.element].psychic}</span></div>
            <Bar label="HP" v={g.hero.hp} max={dv.maxHp} cls="bg-rose-500" />
            <div className="mt-0.5"><Bar label="MP" v={g.hero.mp} max={dv.maxMp} cls="bg-sky-500" /></div>
            <div className="mt-0.5 text-xs text-slate-400">ATK {dv.atk} · DEF {dv.def} · SKL {dv.skill} · EVA {Math.round(dv.evade)}%</div>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-5 gap-1">
          {STAT_KEYS.map((k) => {
            const s = g.hero.stats[k]
            const label = gradeLabel(s, dv.bonus[k])
            const eg = effectiveGrade(s, dv.bonus[k])
            return (
              <div key={k} className={`rounded border p-1 text-center ${s.cursed ? 'border-red-700 bg-red-950/40' : s.mult > 1 ? 'border-fuchsia-600 bg-fuchsia-950/30' : 'border-slate-800'}`}
                title={`Base ${gradeOf(s.tier)}${dv.bonus[k] ? ` +${dv.bonus[k]} gear` : ''}${s.mult > 1 ? ' · ×2 mutation' : ''}${s.cursed ? ' · ×0.5 curse' : ''} · performs at ${eg} (power ${effectivePower(s, dv.bonus[k]).toFixed(1)})`}>
                <div className="text-xs font-bold text-slate-400">{k}</div>
                <div className={`text-xl font-black leading-none ${gradeColor(label)}`}>{label.replace(' (Cursed)', '')}</div>
                <div className="text-[10px] leading-tight text-slate-500">{s.cursed ? <span className="text-red-400">Cursed→{eg}</span> : s.mult > 1 ? <span className="text-fuchsia-300">×2</span> : <>&nbsp;</>}</div>
                <div className="mt-0.5 h-1 bg-slate-800"><div className="h-full bg-emerald-400" style={{ width: `${s.xp}%` }} /></div>
              </div>
            )
          })}
        </div>
        {(g.hero.badges.length > 0 || g.perks.length > 0) && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {g.hero.badges.map((b) => (
              <span key={b.id} title={b.desc} className={`rounded px-1.5 py-0.5 text-xs ${b.kind === 'curse' ? 'bg-red-900/70 text-red-200' : b.kind === 'injury' ? 'bg-orange-900/70 text-orange-200' : 'bg-emerald-900/70 text-emerald-200'}`}>{b.kind === 'curse' ? '☠' : b.kind === 'injury' ? '🩼' : '✦'} {b.name}</span>
            ))}
            {g.perks.map((p) => <span key={p} className="rounded bg-indigo-900/70 px-1.5 py-0.5 text-xs text-indigo-200">★ {p}</span>)}
          </div>
        )}
      </section>

      {/* Equipment doll, relics, compact dice */}
      <section className="flex gap-2 rounded-lg border border-slate-800 bg-slate-950/70 p-2">
        <div>
          <div className="mb-1 text-xs font-bold uppercase text-slate-400">Equipment</div>
          <div className="relative grid grid-cols-3 gap-1">
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[110px] leading-none text-slate-800/60">🧍</div>
            {doll.map((s, i) => s ? (
              <ItemSlot key={i} it={g.equipment[s]} label={s === 'accessory' ? 'acc.' : s} onClick={() => act.unequip(s)} title={g.equipment[s] ? `${defOf(g.equipment[s])!.name} — ${itemStatLine(defOf(g.equipment[s])!, g.equipment[s]!.plus)} (click to unequip)` : `${s} slot`} />
            ) : <div key={i} className="h-12 w-12" />)}
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <div>
            <div className="mb-1 text-xs font-bold uppercase text-slate-400">Relics (3)</div>
            <div className="flex gap-1">{g.relics.map((r, i) => <ItemSlot key={i} it={r} label="relic" onClick={() => act.unequipRelic(i)} />)}</div>
          </div>
          <div>
            <div className="mb-1 flex items-center gap-1 text-xs font-bold uppercase text-slate-400">Dice <span className={`rounded px-1.5 text-[11px] ${LUK_BADGE[lukGrade[0]]}`} title="Your LUK grade colours your dice">LUK {lukGrade}</span><span className="text-slate-500">×{dv.diceCount}</span></div>
            <div className="flex items-center gap-1">
              {g.lastDice.slice(0, 4).map((v, i) => (
                <div key={i} className={`relative flex h-9 w-9 items-center justify-center rounded-md border-2 bg-slate-100 text-lg font-black text-slate-900 ${dv.diceAura === 'mythic' ? 'border-rose-400 shadow-[0_0_10px_#fb7185]' : dv.diceAura === 'gold' ? 'border-amber-400 shadow-[0_0_8px_#fbbf24]' : dv.diceAura === 'psychic' ? 'border-violet-400 shadow-[0_0_8px_#a78bfa]' : 'border-slate-400'}`}>
                  {v}<DiceCracks level={dv.crack} />
                </div>
              ))}
            </div>
            <div className={`mt-0.5 text-xs ${rerolls >= 3 ? 'text-red-400' : 'text-slate-500'}`}>Life rerolls: {rerolls}{dv.crack ? ` · cracks ${dv.crack}/3` : ''}</div>
          </div>
          {(['weapon', 'armor', 'helmet'] as const).some((s) => g.equipment[s]) && (
            <div className="flex flex-wrap gap-1">
              {(['weapon', 'armor', 'helmet'] as const).map((s) => g.equipment[s] && (
                <Btn key={s} onClick={() => act.enhance(s)} cls="bg-slate-700 text-xs">🔨 {s} +1 ({((g.equipment[s]?.plus ?? 0) + 1) * 5}◆)</Btn>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Party & pet */}
      <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
        <div className="mb-1 text-xs font-bold uppercase text-slate-400">Party ({g.party.length}/{g.partyCap}) & Pet</div>
        <div className="flex flex-wrap gap-1">
          {g.party.map((m, i) => (
            <div key={m.defId} className={`flex w-[84px] flex-col items-center rounded border p-1 ${m.homage ? 'border-amber-500' : 'border-slate-800'}`} title={`${m.name} — ${m.title}\n${TRAIT_META[m.trait].icon} ${m.trait}: ${TRAIT_META[m.trait].desc}\nATK ${m.atk} · ${m.element}`}>
              <div className="flex h-[34px] items-start overflow-hidden"><SheetSprite sheet={m.sprite.sheet} scale={1} fallback={<PixelSprite layers={spriteLayers(m.sprite)} scale={2} />} /></div>
              <div className="w-full truncate text-center text-xs">{ELEMENT_META[m.element].icon}{TRAIT_META[m.trait].icon} {m.name.split(' ')[0]}</div>
              <Bar v={m.hp} max={m.maxHp} cls="bg-emerald-500" thin />
              <div className="mt-0.5 flex gap-0.5">
                {m.pouch.map((p, j) => (
                  <button key={j} onClick={() => act.retrieve(i, j)} title={p ? `Retrieve ${ITEM_MAP[p.defId].name}` : 'Empty pouch slot'}
                    className={`flex h-6 w-6 items-center justify-center rounded border text-sm ${p ? RARITY_STYLE[ITEM_MAP[p.defId].rarity].border : 'border-slate-800'}`}>{p ? ITEM_MAP[p.defId].icon : ''}</button>
                ))}
              </div>
            </div>
          ))}
          {g.party.length === 0 && <div className="py-2 text-xs text-slate-500">No companions yet — rescue strangers to recruit them.</div>}
          {g.pet && (
            <div className={`flex w-[84px] flex-col items-center rounded border p-1 ${g.pet.alive ? 'border-amber-700' : 'border-slate-800 opacity-50'}`}>
              <PixelSprite layers={spriteLayers(PET_SPRITE)} scale={2} className={g.pet.alive ? 'animate-bob' : 'grayscale'} />
              <div className="text-xs">{g.pet.alive ? `🐕 Bori${g.pet.sulking ? ' 💢' : ''}` : '🪦 Bori'}</div>
              <Bar v={g.pet.hp} max={g.pet.maxHp} cls="bg-amber-500" thin />
              <button onClick={() => act.retrieve('pet')} title="Pet storage (1 slot)" className={`mt-0.5 flex h-6 w-6 items-center justify-center rounded border text-sm ${g.pet.carry ? RARITY_STYLE[ITEM_MAP[g.pet.carry.defId].rarity].border : 'border-slate-800'}`}>
                {g.pet.carry ? ITEM_MAP[g.pet.carry.defId].icon : ''}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Inventory */}
      <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs font-bold uppercase text-slate-400">{defOf(g.equipment.bag)?.name ?? 'Pocket'} ({g.inventory.filter(Boolean).length}/{g.inventory.length})</span>
          <button onClick={() => { act.autoSort(); clear() }} className="rounded bg-slate-700 px-2 py-0.5 text-xs hover:bg-slate-600">Auto-Sort</button>
        </div>
        <div className="grid grid-cols-6 gap-1">
          {g.inventory.map((it, i) => (
            <ItemSlot key={i} it={it} size="h-12 w-full" onClick={() => click(i)} onContext={() => { if (defOf(it)?.category === 'consumable') { act.useInv(i); clear() } }}
              ring={`${sel === i ? 'ring-2 ring-white' : ''} ${mats.includes(i) ? 'ring-2 ring-fuchsia-400' : ''} ${canMat(i) && !mats.includes(i) ? 'animate-pulse' : ''}`} />
          ))}
        </div>
        {selDef && sel !== null && (
          <div className="mt-2 rounded border border-slate-700 bg-slate-900 p-2">
            <div className={`font-bold ${RARITY_STYLE[selDef.rarity].text}`}>{selDef.icon} {selDef.name} <span className="text-xs uppercase text-slate-500">{RARITY_STYLE[selDef.rarity].label} {selDef.category}</span></div>
            <div className="text-xs text-slate-400">{selDef.desc} <span className="text-emerald-300">{itemStatLine(selDef, selIt?.plus)}</span></div>
            <div className="mt-1 flex flex-wrap gap-1">
              {EQUIPPABLE.includes(selDef.category) && <Btn onClick={() => { act.equipInv(sel); clear() }} cls="bg-emerald-700">Equip</Btn>}
              {selDef.category === 'consumable' && <Btn onClick={() => { act.useInv(sel); clear() }} cls="bg-pink-700">Use</Btn>}
              {g.merchant && <Btn onClick={() => { act.sellItem(sel); clear() }} cls="bg-yellow-700">Sell {sellPrice(selDef)}🪙</Btn>}
              <Btn onClick={() => { act.scrapInv(sel); clear() }} cls="bg-orange-800">Scrap +{rarityIndex(selDef.rarity) * 2 + 1}◆</Btn>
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
    </aside>
  )
}

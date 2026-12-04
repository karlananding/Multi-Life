import { useState } from 'react'
import type { EndingId, ItemDef } from '../types/game'
import { COMPENDIUM_SETS, DISHES, ENDING_META, ENEMIES, FISH, ITEMS, ITEM_MAP, RELICS } from '../data/modernData'
import { CURRENT_ERA, ERAS } from '../data/eras'
import { ELEMENT_META, gradeOf } from '../utils/engine'
import { RARITY_STYLE, rarityFrame } from '../utils/ui'
import { spriteLayers } from '../game/rules'
import { editLegacy, loadComp, loadLegacy } from '../game/persist'
import PixelSprite from './PixelSprite'
import SheetSprite from './SheetSprite'

type Tab = 'Monsters' | 'Relics' | 'Dishes' | 'Fish' | 'Items' | 'Endings' | 'Legacy'
const TABS: Tab[] = ['Monsters', 'Relics', 'Dishes', 'Fish', 'Items', 'Endings', 'Legacy']
const MONSTERS = ENEMIES.filter((e) => e.monster)

function ItemGrid({ list, seen }: { list: ItemDef[]; seen: string[] }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {list.map((i) => {
        const s = seen.includes(i.id)
        return (
          <div key={i.id} className={`rounded border-2 p-2 text-sm ${s ? rarityFrame(i.rarity) : 'border-slate-800'}`}>
            <div className="text-3xl">{s ? i.icon : '❔'}</div>
            <div className={s ? RARITY_STYLE[i.rarity].text : 'text-slate-600'}>{s ? i.name : '???'}</div>
            <div className="text-xs text-slate-500">{RARITY_STYLE[i.rarity].label}{s ? ` ${i.category}` : ''}</div>
          </div>
        )
      })}
    </div>
  )
}

export default function Compendium({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('Monsters')
  const [, setBump] = useState(0)
  const comp = loadComp()
  const legacy = loadLegacy()
  const progress: Record<string, [number, number]> = {
    hunter: [MONSTERS.filter((e) => comp.enemies.includes(e.id)).length, MONSTERS.length],
    curator: [RELICS.filter((i) => comp.items.includes(i.id)).length, RELICS.length],
    gourmet: [DISHES.filter((i) => comp.items.includes(i.id)).length, DISHES.length],
    angler: [FISH.filter((i) => comp.items.includes(i.id)).length, FISH.length],
  }
  const set = COMPENDIUM_SETS.find((s) => s.tab === tab)
  const claim = (title: string) => { editLegacy((l) => { if (!l.titles.includes(title)) l.titles.push(title) }); setBump((b) => b + 1) }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70" onClick={onClose}>
      <div className="flex h-[740px] w-[900px] flex-col rounded-xl border border-indigo-500 bg-slate-900 p-4" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <div className="text-xl font-black text-indigo-300">📖 Compendium</div>
          <button onClick={onClose} className="rounded bg-slate-700 px-3 py-1">Close</button>
        </div>
        {/* Era tabs: only the current era is visible in the demo */}
        <div className="mb-2 flex gap-1 text-sm">
          {ERAS.filter((e) => e.id === CURRENT_ERA).map((e) => <span key={e.id} className="rounded-t border-b-2 border-cyan-400 bg-cyan-950 px-3 py-1 font-bold text-cyan-200">{e.icon} {e.name}</span>)}
        </div>
        <div className="mb-3 flex flex-wrap gap-1">
          {TABS.map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded px-3 py-1 ${tab === t ? 'bg-indigo-700' : 'bg-slate-800'}`}>{t}</button>
          ))}
        </div>
        {set && (
          <div className="mb-3 flex items-center justify-between rounded border border-amber-700 bg-amber-950/40 px-3 py-2 text-sm">
            <span>Set: <b className="text-amber-300">{set.title}</b> — {set.desc} Reward: permanent title + {set.stat} +1 tier every life. ({progress[set.id][0]}/{progress[set.id][1]})</span>
            {legacy.titles.includes(set.title) ? <span className="font-bold text-emerald-300">✓ Claimed</span>
              : progress[set.id][0] >= progress[set.id][1] ? <button onClick={() => claim(set.title)} className="animate-pulse rounded bg-amber-600 px-3 py-1 font-bold">Claim title</button>
              : <span className="text-slate-500">Incomplete</span>}
          </div>
        )}
        <div className="flex-1 overflow-y-auto">
          {tab === 'Monsters' && (
            <div className="grid grid-cols-4 gap-2">
              {ENEMIES.map((e) => {
                const seen = comp.enemies.includes(e.id)
                return (
                  <div key={e.id} className={`flex flex-col items-center rounded border p-2 text-sm ${e.monster ? 'border-amber-900' : 'border-slate-800'}`}>
                    <div className={`flex h-24 items-end ${seen ? '' : 'brightness-0'}`}><SheetSprite sheet={e.sprite.sheet} scale={1} fallback={<PixelSprite layers={spriteLayers(e.sprite)} scale={4} />} /></div>
                    <div className="mt-1 text-center">{seen ? e.name : '???'}</div>
                    {seen && <div className="text-xs text-slate-500">HP {e.hp} · ATK {e.atk}{e.element ? ` · ${ELEMENT_META[e.element].icon}` : ''}{e.monster ? ' · monster' : ''}</div>}
                  </div>
                )
              })}
            </div>
          )}
          {tab === 'Relics' && <ItemGrid list={RELICS} seen={comp.items} />}
          {tab === 'Dishes' && <ItemGrid list={DISHES} seen={comp.items} />}
          {tab === 'Fish' && <ItemGrid list={FISH} seen={comp.items} />}
          {tab === 'Items' && <ItemGrid list={ITEMS.filter((i) => !i.subtype && i.category !== 'relic')} seen={comp.items} />}
          {tab === 'Endings' && (
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(ENDING_META) as EndingId[]).map((id) => {
                const seen = comp.endings.includes(id)
                return (
                  <div key={id} className="rounded border border-slate-800 p-3">
                    <div className={`text-xl font-black ${seen ? ENDING_META[id].color : 'text-slate-600'}`}>{seen ? ENDING_META[id].title : '???'}</div>
                    <div className="text-sm text-slate-400">{seen ? ENDING_META[id].sub : id === 'meta' ? 'A cleansed soul, a loyal friend, and a key to no door…' : id === 'villain' ? 'Some offers are not what they seem…' : id === 'fallen' ? 'Power waits for whoever survives the throne room…' : 'Locked'}</div>
                  </div>
                )
              })}
            </div>
          )}
          {tab === 'Legacy' && (
            <div className="space-y-2 text-sm">
              <div>Liberator achievement: {legacy.liberator ? <b className="text-cyan-300">🗝️ UNLOCKED</b> : <span className="text-slate-500">???</span>}</div>
              <div>Titles: {legacy.titles.length ? legacy.titles.map((t) => <span key={t} className="mr-1 rounded bg-amber-900 px-1.5">{t}</span>) : <span className="text-slate-500">none yet</span>}</div>
              <div>Synthesis: {legacy.synthesisUnlocked ? 'known' : <span className="text-slate-500">not yet discovered</span>}</div>
              <div>Pet keepsakes waiting: {legacy.lostPetItems.length ? legacy.lostPetItems.map((i) => ITEM_MAP[i]?.icon).join(' ') : 'none'}</div>
              <div>Fallen companions' lost gear: {legacy.lostCompanionGear.length ? legacy.lostCompanionGear.map((i) => ITEM_MAP[i]?.icon).join(' ') : 'none'}</div>
              <div>Former companions: {legacy.pastCompanions.length ? legacy.pastCompanions.map((c) => c.name).join(', ') : 'none'}</div>
              <div>Reincarnation Die carry-over: {legacy.carryover.length ? legacy.carryover.map((i) => ITEM_MAP[i]?.icon).join(' ') : 'none'}</div>
              <div className="pt-2 font-bold text-slate-400">Hall of Past Lives</div>
              {legacy.heroes.length === 0 && <div className="text-slate-500">No past lives recorded yet.</div>}
              {[...legacy.heroes].reverse().map((h, i) => (
                <div key={i} className="flex justify-between rounded border border-slate-800 px-2 py-1">
                  <span>{h.darkRuler ? '😈' : '🕯️'} {h.name} — best {h.bestStat} {gradeOf(h.bestTier)}</span>
                  <span className={ENDING_META[h.ending].color}>{ENDING_META[h.ending].title}{h.darkRuler && !h.consumed ? ' (awaits as the Dark Ruler)' : ''}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

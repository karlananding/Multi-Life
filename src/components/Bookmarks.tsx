import { useState, type ReactNode } from 'react'
import { ITEM_MAP } from '../data/modernData'
import { loadComp, wipeAll } from '../game/persist'
import { DICE_SKINS, type DiceSkin } from '../utils/ui'
import { setSettings, useSettings } from '../utils/stores'
import PixelDie from './PixelDie'

export type BookmarkTab = 'compendium' | 'dice' | 'synth' | 'settings'

/** Bookmark tabs pinned along the right edge of the game frame (inside the right wing). */
export function BookmarkTabs({ onOpen }: { onOpen: (t: BookmarkTab) => void }) {
  const tabs: { id: BookmarkTab; icon: string; label: string; cls: string }[] = [
    { id: 'compendium', icon: '📖', label: 'Compendium · 도감', cls: 'border-indigo-400 bg-indigo-900 hover:bg-indigo-700' },
    { id: 'dice', icon: '🎲', label: 'Dice Skins', cls: 'border-amber-400 bg-amber-900 hover:bg-amber-700' },
    { id: 'synth', icon: '⚗️', label: 'Synthesis', cls: 'border-fuchsia-400 bg-fuchsia-900 hover:bg-fuchsia-700' },
    { id: 'settings', icon: '⚙️', label: 'Settings', cls: 'border-slate-400 bg-slate-700 hover:bg-slate-600' },
  ]
  return (
    <nav className="flex shrink-0 flex-col justify-center gap-2" aria-label="Bookmarks">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onOpen(t.id)} title={t.label}
          className={`bookmark flex items-center gap-1.5 rounded-l-lg border-y-2 border-l-2 px-1.5 py-3 text-sm font-bold text-white shadow-[-4px_0_12px_rgba(0,0,0,0.5)] transition hover:-translate-x-1 ${t.cls}`}>
          <span className="[writing-mode:horizontal-tb]">{t.icon}</span>{t.label}
        </button>
      ))}
    </nav>
  )
}

function Shell({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div className="overlay-in max-h-[774px] w-[680px] overflow-y-auto rounded-xl border border-cyan-500/50 bg-slate-900 p-5 shadow-[0_0_40px_rgba(34,211,238,0.25)]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between"><div className="text-xl font-black text-cyan-300">{title}</div><button onClick={onClose} className="rounded bg-slate-700 px-3 py-1 text-sm hover:bg-slate-600">Close ✕</button></div>
        {children}
      </div>
    </div>
  )
}

function skinUnlocked(id: DiceSkin) {
  const c = loadComp()
  const relics = c.items.filter((i) => ITEM_MAP[i]?.category === 'relic').length
  switch (id) {
    case 'classic': return true
    case 'gold': return c.endings.includes('normal')
    case 'neon': return relics >= 3
    case 'obsidian': return c.endings.includes('bad')
    case 'blood': return c.endings.includes('villain') || c.endings.includes('fallen')
    case 'mythic': return c.endings.includes('meta')
  }
}

export function DiceSkinsModal({ onClose }: { onClose: () => void }) {
  const { skin } = useSettings()
  return (
    <Shell title="🎲 Dice Collection" onClose={onClose}>
      <p className="mb-3 text-sm text-slate-400">Skins recolour your own dice. Companion dice always keep their element palette.</p>
      <div className="grid grid-cols-3 gap-3">
        {(Object.keys(DICE_SKINS) as DiceSkin[]).map((id) => {
          const s = DICE_SKINS[id]
          const ok = skinUnlocked(id)
          return (
            <button key={id} disabled={!ok} onClick={() => setSettings({ skin: id })}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 p-3 transition ${skin === id ? 'border-amber-300 bg-amber-950/40 shadow-[0_0_16px_rgba(251,191,36,0.5)]' : 'border-slate-700 bg-slate-950 hover:border-slate-500'} ${ok ? '' : 'opacity-50'}`}>
              <div className={ok ? '' : 'brightness-0'} style={ok && s.filter ? { filter: s.filter } : undefined}>
                <img src="/assets/game/dice/face_6.png" alt="" width={64} height={64} className="pixelated" />
              </div>
              <div className="font-bold">{ok ? s.name : '???'}</div>
              <div className="text-center text-xs text-slate-400">{ok ? (skin === id ? '✓ Equipped' : 'Click to equip') : `🔒 ${s.unlock}`}</div>
            </button>
          )
        })}
      </div>
      <div className="mt-4 flex items-center gap-3 text-sm text-slate-400">Preview: <PixelDie value={5} size={128} rollKey={skin} /></div>
    </Shell>
  )
}

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const st = useSettings()
  const [confirm, setConfirm] = useState(false)
  const row = (label: string, desc: string, on: boolean, flip: () => void) => (
    <div className="flex items-center justify-between rounded border border-slate-800 bg-slate-950 p-3">
      <span><span className="block font-bold">{label}</span><span className="text-xs text-slate-400">{desc}</span></span>
      <button onClick={flip} className={`h-7 w-14 rounded-full p-1 transition ${on ? 'bg-emerald-500' : 'bg-slate-700'}`}><span className={`block h-5 w-5 rounded-full bg-white transition ${on ? 'translate-x-7' : ''}`} /></button>
    </div>
  )
  return (
    <Shell title="⚙️ Settings" onClose={onClose}>
      <div className="flex flex-col gap-2">
        {row('Sound', 'Dice, loot chimes and combat sounds', st.sound, () => setSettings({ sound: !st.sound }))}
        {row('Screen shake', 'Shake on hits and jackpots', st.shake, () => setSettings({ shake: !st.shake }))}
        {row('Flashes', 'Hit flashes and the 1-1-1 distortion', st.flashes, () => setSettings({ flashes: !st.flashes }))}
        {row('Large text', 'Bigger UI text', st.largeText, () => setSettings({ largeText: !st.largeText }))}
      </div>
      <div className="mt-5 rounded border border-red-900 bg-red-950/30 p-3">
        <div className="font-bold text-red-300">Reset save</div>
        <div className="text-xs text-slate-400">Erases the Legacy, Compendium and life-reroll count. Settings are kept.</div>
        <button onClick={() => { if (!confirm) { setConfirm(true); return } wipeAll(); window.location.reload() }}
          className={`mt-2 rounded px-3 py-1.5 text-sm font-bold ${confirm ? 'bg-red-600' : 'bg-red-900 hover:bg-red-800'}`}>{confirm ? 'Click again to erase everything' : 'Reset all progress'}</button>
      </div>
    </Shell>
  )
}

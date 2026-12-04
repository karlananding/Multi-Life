import { useEffect } from 'react'
import type { RollDie } from '../game/rules'
import PixelDie from './PixelDie'

export interface RollView { id: number; dice: RollDie[]; title: string; sub?: string; cls?: string; triple?: number | null; closing: boolean }

/**
 * Every dice roll plays here: a fixed full-viewport layer that dims and desaturates the game behind it
 * (backdrop grayscale 85% · brightness 45%) while the 192px pixel dice tumble in full colour, wrapping for 5+ dice.
 * Click anywhere or press Space / Enter to finish instantly.
 */
export default function RollOverlay({ roll, onSkip, calm }: { roll: RollView; onSkip: () => void; calm: boolean }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onSkip() }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [onSkip])
  const bad = roll.triple === 1 && !calm
  const t = roll.triple
  const size = roll.dice.length > 8 ? 128 : 192
  return (
    <div role="dialog" aria-label="Dice roll" onClick={onSkip}
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-4 p-6 ${roll.closing ? 'roll-out' : 'roll-in'}`}
      style={{ backdropFilter: 'grayscale(0.85) brightness(0.45)', WebkitBackdropFilter: 'grayscale(0.85) brightness(0.45)', background: bad ? 'rgba(60,0,0,0.35)' : 'rgba(0,0,0,0.15)' }}>
      <div className={`flex max-w-[1354px] flex-wrap items-start justify-center gap-x-10 gap-y-4 ${bad ? 'distort' : ''}`}>
        {roll.dice.map((d, i) => (
          <div key={`${roll.id}-${i}`} className="flex flex-col items-center gap-2">
            <PixelDie value={d.value} icon={d.icon} badge={d.badge ? <span>{d.badge}</span> : undefined} size={size} delay={i * 0.05} tint={d.tint}
              held={d.held} glow={bad ? '#dc2626' : d.glow ?? (t ? (t >= 5 ? '#fde047' : '#fbbf24') : undefined)} rollKey={`${roll.id}-${i}`} />
            {d.label && <span className="max-w-[200px] rounded bg-black/70 px-2 py-0.5 text-center text-sm font-bold text-slate-100">{d.label}</span>}
          </div>
        ))}
      </div>
      <div className={`text-center text-4xl font-black drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ${bad ? 'text-red-500' : t ? `text-amber-200 glow-${Math.min(5, t)}` : roll.cls ?? 'text-white'}`}>
        {bad ? '☠ 1 1 1 — CRITICAL FAIL ☠' : roll.title}
      </div>
      {roll.sub && <div className="max-w-[1150px] rounded bg-black/60 px-3 py-1 text-center text-base text-slate-200">{roll.sub}</div>}
      <div className="text-xs text-slate-400">Click or press Space / Enter to continue</div>
    </div>
  )
}

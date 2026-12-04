import { useCallback, useEffect, useState } from 'react'
import { dequeueRoll, useRolls, useSettings } from '../utils/stores'
import PixelDie from './PixelDie'

/** Tumble (0.6s) + stagger, then a short read of the result before fading back. */
const holdMs = (n: number) => 600 + Math.min(n, 8) * 60 + 900
const FADE_MS = 150

/**
 * Every dice roll in the game plays here: a fixed full-viewport layer that dims and desaturates the screen
 * behind it (the layout underneath is untouched), with all dice at 192px in full colour, wrapping for 5+.
 * Click anywhere or press Space / Enter to finish the roll at once.
 */
export default function RollOverlay() {
  const queue = useRolls()
  const head = queue[0] ?? null
  const { flashes } = useSettings()
  const [closing, setClosing] = useState<number | null>(null)

  const close = useCallback(() => {
    if (!head || closing === head.id) return
    const id = head.id
    setClosing(id)
    window.setTimeout(() => { dequeueRoll(id); setClosing((c) => (c === id ? null : c)) }, FADE_MS)
  }, [head, closing])

  // Auto-finish after the tumble has settled and been readable for a moment
  useEffect(() => {
    if (!head) return
    const t = window.setTimeout(close, holdMs(head.dice.length))
    return () => window.clearTimeout(t)
  }, [head, close])

  // Space / Enter skip (captured so they never also press a focused button underneath)
  useEffect(() => {
    if (!head) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter' && e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      close()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [head, close])

  if (!head) return null
  const bad = head.triple === 1 && flashes
  const jackpot = !!head.triple && head.triple > 1
  const glow = bad ? '#dc2626' : jackpot ? (head.triple! >= 5 ? '#fde047' : '#fbbf24') : undefined
  return (
    <div key={head.id} role="dialog" aria-label={`${head.title} — click to continue`} data-roll-overlay=""
      onClick={close}
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-4 overflow-y-auto p-6 ${closing === head.id ? 'roll-out' : 'roll-in'} ${bad ? 'distort-bg' : ''}`}
      style={{ backdropFilter: 'grayscale(85%) brightness(0.45)', WebkitBackdropFilter: 'grayscale(85%) brightness(0.45)', backgroundColor: bad ? undefined : 'rgba(2,6,23,0.45)' }}>
      <div className="text-sm font-bold uppercase tracking-[0.3em] text-slate-200 drop-shadow">{head.title}</div>
      <div className={`flex max-w-[94vw] flex-wrap items-start justify-center gap-x-10 gap-y-6 ${bad ? 'distort' : ''}`}>
        {head.dice.map((d, i) => (
          <div key={i} className={`flex w-[192px] flex-col items-center gap-2 ${d.dim ? 'opacity-50' : ''}`}>
            <PixelDie value={d.value ?? null} icon={d.icon} size={192} delay={i * 0.06} rollKey={`${head.id}-${i}`} tint={d.tint} glow={glow}
              badge={d.badge ? <span>{d.badge}</span> : undefined}
              ring={d.held ? 'rounded-2xl ring-4 ring-amber-300' : d.bonus && !d.tint ? 'rounded-2xl ring-4 ring-violet-400' : bad ? 'rounded-2xl ring-4 ring-red-600' : ''} />
            {(d.label || d.bonus || d.held) && (
              <div className={`text-center text-sm font-bold leading-tight drop-shadow ${d.labelCls ?? 'text-slate-100'}`}>
                {d.held && <span className="mr-1 rounded bg-amber-400 px-1 text-[11px] font-black text-slate-900">HELD</span>}
                {d.bonus && <span className="mr-1 rounded bg-violet-600 px-1 text-[11px] font-black text-white">BONUS</span>}
                {d.label}
              </div>
            )}
          </div>
        ))}
      </div>
      {head.callout && <div className={`text-center text-4xl font-black drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ${bad ? 'distort text-red-500' : jackpot ? `text-amber-200 glow-${head.triple}` : head.cls ?? 'text-white'}`}>{head.callout}</div>}
      {head.sub && <div className="text-center text-base text-slate-200 drop-shadow">{head.sub}</div>}
      <div className="text-xs text-slate-400">Click anywhere or press Space / Enter to continue{queue.length > 1 ? ` · ${queue.length - 1} more roll${queue.length > 2 ? 's' : ''}` : ''}</div>
    </div>
  )
}

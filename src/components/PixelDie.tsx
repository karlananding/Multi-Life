import type { ReactNode } from 'react'
import type { Element } from '../types/game'
import { COMPANION_DIE, DICE_SKINS } from '../utils/ui'
import { useSettings } from '../utils/stores'
import { DiceCracks } from './common'

const DIR = '/assets/game/dice'

/**
 * 64×64 3D-shaded pixel die, scaled only by integer factors (64 / 128 / 192).
 * Plays the 6-frame tumble strip, then settles on the face. `value` 1–6 shows pips;
 * otherwise a blank face with `icon` (combat faces, unknown "?").
 */
export default function PixelDie({ value, icon, badge, size = 64, tint, crack = 0, glow, ring = '', onClick, held, delay = 0, rollKey }: {
  value?: number | null
  icon?: ReactNode
  /** Small corner badge (hybrid-die symbol, source tag) */
  badge?: ReactNode
  size?: 64 | 128 | 192
  /** Companion dice use their element palette instead of the player's skin */
  tint?: Element
  crack?: number
  /** Glow colour (follows the die's pixel outline via drop-shadow) */
  glow?: string
  ring?: string
  onClick?: () => void
  held?: boolean
  delay?: number
  /** Changing this replays the tumble */
  rollKey?: string | number
}) {
  const { skin } = useSettings()
  const filter = tint ? COMPANION_DIE[tint]?.filter ?? '' : DICE_SKINS[skin]?.filter ?? ''
  const face = value && value >= 1 && value <= 6 ? `${DIR}/face_${value}.png` : `${DIR}/face_blank.png`
  const s = size
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag key={rollKey} onClick={onClick}
      className={`relative shrink-0 ${onClick ? 'cursor-pointer transition-transform hover:-translate-y-1' : ''} ${held ? '-translate-y-3' : ''} ${tint ? `rounded-xl ring-4 ${COMPANION_DIE[tint]?.ring ?? ''}` : ring}`}
      style={{ width: s, height: s, ['--ds' as string]: `${s}px`, filter: glow ? `drop-shadow(0 0 ${Math.round(s / 16)}px ${glow}) drop-shadow(0 0 ${Math.round(s / 8)}px ${glow})` : undefined }}>
      <div className="die-tumble pointer-events-none absolute inset-0"
        style={{ backgroundImage: `url(${DIR}/tumble.png)`, backgroundSize: `${s * 6}px ${s}px`, imageRendering: 'pixelated', filter, animationDelay: `${delay}s` }} />
      <div className="die-face absolute inset-0" style={{ animationDelay: `${delay}s` }}>
        <img src={face} alt={value ? `die ${value}` : 'die'} width={s} height={s} draggable={false} className="pixelated pointer-events-none block" style={{ width: s, height: s, filter }} />
        {!value && icon && <span className="pointer-events-none absolute inset-0 flex items-center justify-center font-black text-slate-900" style={{ fontSize: s * 0.42 }}>{icon}</span>}
        {badge && <span className="pointer-events-none absolute -right-1.5 -top-1.5 flex items-center justify-center rounded-full border-2 border-slate-900 bg-slate-950 leading-none shadow" style={{ width: Math.max(22, s / 3), height: Math.max(22, s / 3), fontSize: Math.max(13, s / 5.5) }}>{badge}</span>}
        <DiceCracks level={crack} />
      </div>
      {held && <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded bg-amber-400 px-1.5 text-[11px] font-black text-slate-900">HELD</span>}
    </Tag>
  )
}

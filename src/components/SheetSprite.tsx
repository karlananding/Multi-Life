import type { CSSProperties, ReactNode } from 'react'
import { sheetUrl, useImage } from '../utils/assets'

const FRAME_W = 48
const FRAME_H = 96

interface Props { sheet?: string; scale?: number; fallback: ReactNode; className?: string; flip?: boolean }

/**
 * Animated 48x48-grid LimeZu character (each frame is 48×96). For 24-frame idle sheets the
 * down-facing loop (frames 18-23) is played; shorter sheets loop all frames. Falls back to the
 * CSS box-shadow sprite when the PNG is not present.
 */
export default function SheetSprite({ sheet, scale = 2, fallback, className = '', flip }: Props) {
  const url = sheet ? sheetUrl(sheet) : undefined
  const w = useImage(url)
  if (!url || !w) return <>{fallback}</>
  const total = Math.max(1, Math.round(w / FRAME_W))
  const start = total >= 24 ? 18 : 0
  const count = total >= 24 ? 6 : total
  const fw = FRAME_W * scale
  const style = {
    width: fw,
    height: FRAME_H * scale,
    backgroundImage: `url(${url})`,
    backgroundSize: `${w * scale}px ${FRAME_H * scale}px`,
    backgroundRepeat: 'no-repeat',
    imageRendering: 'pixelated' as const,
    transform: flip ? 'scaleX(-1)' : undefined,
    '--sheet-from': `${-start * fw}px`,
    '--sheet-to': `${-(start + count) * fw}px`,
    animation: `sheet-play ${count * 0.14}s steps(${count}) infinite`,
  } as CSSProperties
  return <div className={`pixelated shrink-0 ${className}`} style={style} />
}

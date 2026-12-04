import { useMemo } from 'react'
import type { Palette } from '../types/game'

export interface SpriteLayer { grid: string[]; palette: Palette }

interface Props { layers: SpriteLayer[]; scale?: number; imgSrc?: string; flip?: boolean; className?: string }

/** Renders stacked 12x12 char grids as a single CSS box-shadow pixel matrix (or an Aseprite PNG via imgSrc). */
export default function PixelSprite({ layers, scale = 4, imgSrc, flip, className = '' }: Props) {
  const shadow = useMemo(() => {
    const px = new Map<string, string>()
    for (const { grid, palette } of layers)
      grid.forEach((row, y) => [...row].forEach((ch, x) => { if (palette[ch]) px.set(`${x},${y}`, palette[ch]) }))
    return [...px].map(([k, c]) => { const [x, y] = k.split(','); return `${+x * scale}px ${+y * scale}px 0 0 ${c}` }).join(',')
  }, [layers, scale])
  const size = 12 * scale
  const style = { width: size, height: size, transform: flip ? 'scaleX(-1)' : undefined }
  if (imgSrc) return <img src={imgSrc} alt="" className={`pixelated ${className}`} style={style} />
  return (
    <div className={`relative shrink-0 ${className}`} style={style}>
      <div className="absolute left-0 top-0" style={{ width: scale, height: scale, boxShadow: shadow }} />
    </div>
  )
}

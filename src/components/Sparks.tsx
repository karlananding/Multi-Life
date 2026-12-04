import type { Rarity } from '../types/game'
import { RARITY_STYLE } from '../utils/ui'

const SPOTS = [[15, 80, 0], [50, 70, 0.45], [80, 85, 0.9], [30, 60, 1.2], [70, 55, 0.25], [45, 90, 0.7]]
const COUNT: Record<Rarity, number> = { common: 0, rare: 1, epic: 2, unique: 3, legendary: 4, mythic: 5 }

/** Rising particle sparks (count scales with rarity; `intense` = search telegraph). */
export default function Sparks({ rarity, intense = false }: { rarity: Rarity; intense?: boolean }) {
  const color = RARITY_STYLE[rarity].spark
  if (!color) return null
  const n = intense ? Math.min(6, COUNT[rarity] + 2) : COUNT[rarity]
  return (
    <>
      {SPOTS.slice(0, n).map(([x, y, delay], i) => (
        <span key={i} className="spark" style={{ left: `${x}%`, top: `${y}%`, background: color, boxShadow: `0 0 4px ${color}`, animationDelay: `${delay}s`, animationDuration: intense ? '0.8s' : undefined }} />
      ))}
    </>
  )
}

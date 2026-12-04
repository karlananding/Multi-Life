import type { Rarity } from '../types/game'
import { RARITY_STYLE } from '../utils/ui'

const SPOTS = [[15, 80, 0], [50, 70, 0.45], [80, 85, 0.9], [30, 60, 1.2], [70, 55, 0.25]]

/** Rising particle sparks for Unique+ items (count scales with rarity). */
export default function Sparks({ rarity, intense = false }: { rarity: Rarity; intense?: boolean }) {
  const color = RARITY_STYLE[rarity].spark
  if (!color) return null
  const n = intense ? 5 : rarity === 'mythic' ? 5 : rarity === 'legendary' ? 3 : 2
  return (
    <>
      {SPOTS.slice(0, n).map(([x, y, delay], i) => (
        <span key={i} className="spark" style={{ left: `${x}%`, top: `${y}%`, background: color, boxShadow: `0 0 4px ${color}`, animationDelay: `${delay}s`, animationDuration: intense ? '0.8s' : undefined }} />
      ))}
    </>
  )
}

import type { EraId } from '../types/game'

export interface EraDef {
  id: EraId
  /** True lore chronology: Martial Arts & Medieval → Supernatural Modern → Sci-Fi Future */
  order: number
  name: string
  power: string
  boss: string
  icon: string
  /** DEMO scope: only the Supernatural Modern era is playable */
  playable: boolean
}

export const ERAS: EraDef[] = [
  { id: 'martial', order: 1, name: 'Martial Arts (Murim)', power: 'Martial arts & Qi', boss: 'Heavenly Demon', icon: '🥋', playable: false },
  { id: 'medieval', order: 1, name: 'Medieval Fantasy', power: 'Magic & Knights', boss: 'Demon King', icon: '🏰', playable: false },
  { id: 'modern', order: 2, name: 'Supernatural Modern', power: 'Psychic / superhuman powers', boss: 'World Dictator', icon: '🏙️', playable: true },
  { id: 'scifi', order: 3, name: 'Sci-Fi Future', power: 'Sci-fi psychics & cosmic horror', boss: 'Cthulhu', icon: '🚀', playable: false },
]

export const ERA_MAP: Record<EraId, EraDef> = Object.fromEntries(ERAS.map((e) => [e.id, e])) as Record<EraId, EraDef>
export const CURRENT_ERA: EraId = 'modern'

import { useEffect, useState } from 'react'

/** url → loaded image width in px, or 0 when the file is missing (e.g. on Vercel, where licensed art is not deployed). */
const cache = new Map<string, number>()

export const sheetUrl = (key: string) => `/assets/game/characters/${key}.png`
export const sceneUrl = (key: string) => `/assets/game/backdrops/${key}.png`

/** Resolves an image's width; null while loading, 0 when missing. */
export function useImage(url: string | undefined): number | null {
  const [, bump] = useState(0)
  useEffect(() => {
    if (!url || cache.has(url)) return
    let alive = true
    const img = new Image()
    img.onload = () => { cache.set(url, img.naturalWidth); if (alive) bump((n) => n + 1) }
    img.onerror = () => { cache.set(url, 0); if (alive) bump((n) => n + 1) }
    img.src = url
    return () => { alive = false }
  }, [url])
  if (!url) return 0
  return cache.get(url) ?? null
}

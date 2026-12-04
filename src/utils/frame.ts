import { useSyncExternalStore } from 'react'

/** Fixed design resolution: the whole game renders into this virtual canvas, then scales to fit the window. */
export const FRAME_W = 1440
export const FRAME_H = 860
/** Column widths of the 3-column frame (340 + 760 + 340 = 1440) and the header / bottom panel heights. */
export const COL_SIDE = 340
export const COL_CENTER = 760
export const HEADER_H = 48
export const BOTTOM_H = 312
export const FRAME_ID = 'game-frame'

const computeScale = () => (typeof window === 'undefined' ? 1 : Math.min(window.innerWidth / FRAME_W, window.innerHeight / FRAME_H))
let scale = computeScale()
const subs = new Set<() => void>()
if (typeof window !== 'undefined') {
  const onResize = () => { const s = computeScale(); if (s !== scale) { scale = s; subs.forEach((f) => f()) } }
  window.addEventListener('resize', onResize)
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(onResize).observe(document.documentElement)
}
/** Current scale = min(innerWidth / 1440, innerHeight / 860); re-renders on resize and browser zoom. */
export const useFrameScale = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => scale)

/**
 * Converts a viewport rect (getBoundingClientRect) into frame coordinates. Fixed-position elements inside the
 * scaled frame are laid out in frame pixels, because the transform makes the frame their containing block.
 */
export function toFrame(r: { left: number; top: number; right: number; bottom: number }) {
  const f = typeof document !== 'undefined' ? document.getElementById(FRAME_ID)?.getBoundingClientRect() : undefined
  if (!f) return r
  const s = f.width / FRAME_W || 1
  return { left: (r.left - f.left) / s, top: (r.top - f.top) / s, right: (r.right - f.left) / s, bottom: (r.bottom - f.top) / s }
}

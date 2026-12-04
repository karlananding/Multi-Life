import { useSyncExternalStore } from 'react'
import type { EquipSlot, ItemInstance } from '../types/game'
import type { DiceSkin } from './ui'

/** Tiny external store (no refs during render, no context boilerplate). */
function createStore<T>(initial: T) {
  let value = initial
  const subs = new Set<() => void>()
  return {
    get: () => value,
    set: (v: T) => { value = v; subs.forEach((f) => f()) },
    subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f) } },
  }
}

// ── Settings (persisted) ───────────────────────────────────────────────────────
export interface Settings { sound: boolean; shake: boolean; flashes: boolean; largeText: boolean; skin: DiceSkin }
const SETTINGS_KEY = 'multilife.settings'
const DEFAULTS: Settings = { sound: true, shake: true, flashes: true, largeText: false, skin: 'classic' }
function loadSettings(): Settings {
  try { const v = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<Settings>; return { ...DEFAULTS, ...(v && typeof v === 'object' ? v : {}) } } catch { return DEFAULTS }
}
export const settingsStore = createStore<Settings>(loadSettings())
export function setSettings(patch: Partial<Settings>) {
  const next = { ...settingsStore.get(), ...patch }
  settingsStore.set(next)
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)) } catch { /* ignore */ }
}
export const useSettings = () => useSyncExternalStore(settingsStore.subscribe, settingsStore.get)

// ── Hover tooltip ──────────────────────────────────────────────────────────────
export interface Tip { item: ItemInstance; x: number; y: number; left: number }
export const tipStore = createStore<Tip | null>(null)
export const useTip = () => useSyncExternalStore(tipStore.subscribe, tipStore.get)
export function tipHandlers(item: ItemInstance | null | undefined) {
  return {
    onMouseEnter: (e: { currentTarget: Element }) => {
      if (!item) return
      const r = e.currentTarget.getBoundingClientRect()
      tipStore.set({ item, x: r.right + 8, y: r.top, left: r.left - 8 })
    },
    onMouseLeave: () => tipStore.set(null),
  }
}

export const hideTip = () => { if (tipStore.get()) tipStore.set(null) }

// ── Drag-and-drop source (shared so every panel can highlight valid targets) ───
export type DragSrc =
  | { from: 'inv'; idx: number }
  | { from: 'equip'; slot: EquipSlot }
  | { from: 'relic'; idx: number }
  | { from: 'cgear'; member: number; slot: EquipSlot }
export const dragStore = createStore<DragSrc | null>(null)
export const useDrag = () => useSyncExternalStore(dragStore.subscribe, dragStore.get)
export function startDrag(e: { dataTransfer: DataTransfer }, src: DragSrc) {
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', JSON.stringify(src))
  dragStore.set(src)
}
export const endDrag = () => dragStore.set(null)
export function readDrag(e: { dataTransfer: DataTransfer }): DragSrc | null {
  try { return JSON.parse(e.dataTransfer.getData('text/plain')) as DragSrc } catch { return null }
}

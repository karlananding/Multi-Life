import { useSyncExternalStore } from 'react'
import type { EquipSlot, ItemInstance } from '../types/game'
import { DICE_SKINS, type DiceSkin } from './ui'
import type { RollShow } from '../game/rules'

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
/** Validate every field: a stale or hand-edited settings blob must never crash the boot. */
function loadSettings(): Settings {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}')
    const v = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    const bool = (k: keyof Settings) => (typeof v[k] === 'boolean' ? (v[k] as boolean) : (DEFAULTS[k] as boolean))
    return {
      sound: bool('sound'), shake: bool('shake'), flashes: bool('flashes'), largeText: bool('largeText'),
      skin: typeof v.skin === 'string' && v.skin in DICE_SKINS ? (v.skin as DiceSkin) : DEFAULTS.skin,
    }
  } catch { return DEFAULTS }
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

// ── Full-screen dice roll queue (one roll at a time; click / Space / Enter skips) ─
export type QueuedRoll = RollShow & { id: number }
let rollId = 0
export const rollStore = createStore<QueuedRoll[]>([])
export const useRolls = () => useSyncExternalStore(rollStore.subscribe, rollStore.get)
/** Queue a roll; keeps at most 3 waiting so rapid clicks never build a backlog. */
export function enqueueRoll(r: RollShow) { rollStore.set([...rollStore.get(), { ...r, id: ++rollId }].slice(-3)) }
export function dequeueRoll(id: number) { rollStore.set(rollStore.get().filter((x) => x.id !== id)) }

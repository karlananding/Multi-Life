import type { GameState } from '../types/game'
import type { Fx } from './rules'
import { ACTIONS } from './actions'

type Registry = typeof ACTIONS
type Act<F> = F extends (d: GameState, fx: Fx[], ...a: infer A) => void ? (...a: A) => void : () => void
export type Bound = { [K in keyof Registry]: Act<Registry[K]> }
export type Updater = (fn: (d: GameState, fx: Fx[]) => void) => void

/** Bind every rules action to the clone → mutate → commit updater. */
export function bindActions(update: Updater): Bound {
  const out: Record<string, (...a: unknown[]) => void> = {}
  for (const [k, fn] of Object.entries(ACTIONS)) {
    out[k] = (...a: unknown[]) => update((d, fx) => (fn as (d: GameState, fx: Fx[], ...rest: unknown[]) => void)(d, fx, ...a))
  }
  return out as unknown as Bound
}

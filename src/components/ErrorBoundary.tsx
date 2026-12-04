import { Component, type ErrorInfo, type ReactNode } from 'react'

const SAVE_KEYS = ['multilife.rerolls', 'multilife.legacy', 'multilife.compendium', 'multilife.settings']

interface State { error: Error | null }

/** Shows render crashes on screen instead of a silent white page, with a save-reset escape hatch. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State { return { error } }

  componentDidCatch(error: Error, info: ErrorInfo) { console.error('[Multi-Life] render crash', error, info.componentStack) }

  private reset = () => {
    try { SAVE_KEYS.forEach((k) => localStorage.removeItem(k)) } catch { /* storage blocked */ }
    location.reload()
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-slate-950 p-8 text-center text-slate-100">
        <div className="text-2xl font-black text-red-400">Multi-Life crashed while rendering</div>
        <pre className="max-w-2xl overflow-auto rounded bg-slate-900 p-3 text-left text-xs text-red-200">{String(this.state.error.stack ?? this.state.error.message)}</pre>
        <div className="flex gap-2">
          <button onClick={() => location.reload()} className="rounded bg-slate-700 px-4 py-2">Reload</button>
          <button onClick={this.reset} className="rounded bg-red-700 px-4 py-2">Reset save data &amp; reload</button>
        </div>
      </div>
    )
  }
}

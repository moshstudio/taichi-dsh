/**
 * Discover's "recommend for me". Keyword search is the search button on each
 * market page and does not call the model. Tokens are spent only here.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './market-data.ts'
import type { FindPick, FindResult } from './FindPluginCard.tsx'
import { parseSavedAiRecommend, type SavedAiRecommend } from './discover-teasers.ts'

const SEARCH_MODE_KEY = 'taichi-dshm-ai-search'
const RECOMMEND_STORAGE_KEY = 'taichi-dshm-ai-recommend'

type AiState =
  | { phase: 'idle' }
  | { phase: 'running' }
  | { phase: 'done'; result: FindResult }
  | { phase: 'error'; code: string; message: string }

function readSavedRecommend(): SavedAiRecommend | null {
  try {
    return parseSavedAiRecommend(localStorage.getItem(RECOMMEND_STORAGE_KEY))
  } catch {
    return null
  }
}

function saveRecommend(value: SavedAiRecommend | null): void {
  try {
    if (value === null) localStorage.removeItem(RECOMMEND_STORAGE_KEY)
    else {
      localStorage.setItem(RECOMMEND_STORAGE_KEY, JSON.stringify({
        picks: value.picks,
        intro: value.intro,
        at: new Date().toISOString(),
      }))
    }
  } catch { /* storage unavailable */ }
}

export function useAiSearch(
  lang = 'zh',
): {
  picks: FindPick[] | null
  /** Drop recommendation results. The recommend category itself stays. */
  dismiss: () => void
  recommend: () => void
  /** Ask for another batch, excluding the picks just shown. */
  more: () => void
  recommendState: 'idle' | 'running' | 'done' | 'error'
  error: { code: string; message: string } | null
  intro: string
} {
  // The old switch remembered "AI mode" across visits and stopped the box
  // from filtering. Nothing reads it now; drop a leftover flag.
  useEffect(() => {
    try { localStorage.removeItem(SEARCH_MODE_KEY) } catch { /* storage unavailable */ }
  }, [])
  const [state, setState] = useState<AiState>({ phase: 'idle' })
  const stateRef = useRef(state)
  stateRef.current = state
  const seq = useRef(0)
  const abortRef = useRef<AbortController | null>(null)
  const beginRequest = useCallback(() => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    return controller
  }, [])

  const submitRecommend = useCallback((exclude: string[] = []) => {
    const saved = readSavedRecommend()
    const nextExclude = exclude.length > 0
      ? exclude
      : (saved?.picks.map(pick => pick.url) ?? [])
    const mine = ++seq.current
    const controller = beginRequest()
    setState({ phase: 'running' })
    fetch(api('/taichi-dsh-market/ai-recommend'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ exclude: nextExclude, lang }),
      signal: controller.signal,
    })
      .then(res => res.json().then((body: { result?: FindResult; code?: string; error?: string }) => ({ ok: res.ok, body })))
      .then(({ ok, body }) => {
        if (controller.signal.aborted || mine !== seq.current) return
        if (ok && body.result !== undefined) {
          const picks = body.result.picks.flatMap(pick => (
            typeof pick.url === 'string' && pick.url !== ''
              ? [{ url: pick.url, why: typeof pick.why === 'string' ? pick.why : '' }]
              : []
          ))
          saveRecommend({ picks, intro: body.result.intro ?? '' })
          setState({ phase: 'done', result: body.result })
        } else {
          setState({
            phase: 'error',
            code: body.code ?? 'model-failed',
            message: body.error ?? '',
          })
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || mine !== seq.current) return
        setState({
          phase: 'error',
          code: 'model-failed',
          message: error instanceof Error ? error.message : String(error),
        })
      })
  }, [beginRequest, lang])

  const dismiss = useCallback(() => {
    if (stateRef.current.phase === 'idle') return
    seq.current += 1
    abortRef.current?.abort()
    setState({ phase: 'idle' })
    saveRecommend(null)
  }, [])

  const more = useCallback(() => {
    const current = stateRef.current
    if (current.phase !== 'done') return
    const urls = current.result.picks.map(pick => pick.url).filter(url => url !== '')
    submitRecommend(urls)
  }, [submitRecommend])

  const picks: FindPick[] | null = state.phase === 'done' ? state.result.picks : null
  return {
    picks,
    dismiss,
    recommend: () => submitRecommend([]),
    more,
    recommendState: state.phase,
    error: state.phase === 'error' ? { code: state.code, message: state.message } : null,
    intro: state.phase === 'done' ? (state.result.intro ?? '') : '',
  }
}

import { useEffect, useRef, useState } from 'react'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import css from './Market.module.css'
import { api, type Translate } from './market-data.ts'
import { openModelSettings } from './model-settings.ts'
import { UseMyPluginsNote, type FindResult } from './FindPluginCard.tsx'

type AiState = { phase: 'idle' | 'running' } | { phase: 'done'; result: FindResult } | { phase: 'error'; code: string; message: string }

export function useAiSearch(t: Translate) {
  const [state, setState] = useState<AiState>({ phase: 'idle' })
  const [setupFailed, setSetupFailed] = useState(false)
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  const clear = () => {
    pending.current?.abort(); pending.current = null
    setState({ phase: 'idle' }); setSetupFailed(false)
  }
  const submit = async (raw: string) => {
    const query = raw.trim()
    if (!query || pending.current !== null) return
    const request = new AbortController()
    pending.current = request
    setState({ phase: 'running' })
    try {
      const response = await fetch(api('/taichi-dsh-market/ai-search'), { method: 'POST', signal: request.signal,
        headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query }) })
      const body: { result?: FindResult; code?: string; error?: string } = await response.json()
      if (request.signal.aborted) return
      if (response.ok && body.result && Array.isArray(body.result.picks)) setState({ phase: 'done', result: body.result })
      else setState({ phase: 'error', code: body.code ?? 'model-failed', message: body.error ?? '' })
    } catch (error) {
      if (!request.signal.aborted) setState({ phase: 'error', code: 'model-failed', message: String(error) })
    } finally { if (pending.current === request) pending.current = null }
  }
  const status = <div className={css.aiStatus} role="status">
    {state.phase === 'idle' && t('aiSearchHint')}
    {state.phase === 'running' && t('aiSearchRunning')}
    {state.phase === 'error' && (state.code !== 'no-model' ? t('aiSearchFailed') + state.message : <>
      {t('aiSearchNoModel')} <Button size="sm" variant="outline" onClick={() => { void openModelSettings().then(ok => setSetupFailed(!ok)) }}>{t('recSetupModel')}</Button>
      {setupFailed && t('recSetupManual')}
    </>)}
    {state.phase === 'done' && <>{state.result.intro} <UseMyPluginsNote key={state.result.at} personalized={state.result.personalized === true} t={t} /></>}
  </div>
  return { submit, clear, status, running: state.phase === 'running', picks: state.phase === 'done' ? state.result.picks : null }
}

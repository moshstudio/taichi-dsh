import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Input } from '@deepseek-ai/dsh-client-ui-primitives'
import css from './Market.module.css'
import { IconSearchOutline16 } from './icons.ts'
import type { Translate } from './market-data.ts'

export const SEARCH_DELAY_MS = 250

/** Ordinary fields debounce. In explicit mode only a deliberate, non-IME Enter submits. */
export function SearchInput({ value, onCommit, className, placeholder, resetToken, t, explicit }: {
  value: string
  onCommit: (value: string) => void
  className?: string
  placeholder?: string
  resetToken?: number
  t: Translate
  explicit?: { onDraft: (text: string) => void; onSubmit: (text: string) => void }
}) {
  const [draft, setDraft] = useState(value)
  const field = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const composing = useRef(false)
  const cancel = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
  }, [])
  const commit = (next: string) => { cancel(); onCommit(next) }
  const update = (next: string) => {
    cancel()
    setDraft(next)
    if (explicit !== undefined) { explicit.onDraft(next); return }
    if (composing.current) return
    if (next === '') commit(next)
    else timer.current = setTimeout(() => commit(next), SEARCH_DELAY_MS)
  }
  useLayoutEffect(() => { cancel(); setDraft(value) }, [value, resetToken, cancel])
  useEffect(() => cancel, [cancel])
  return <div ref={field} className={[css.searchField, className].filter(Boolean).join(' ')}>
    <div className={css.searchBox}>
      <Input className={css.searchInput} icon={<IconSearchOutline16 size={14} />} placeholder={placeholder} aria-label={placeholder}
        value={draft} spellCheck={false} onChange={event => update(event.target.value)}
        onCompositionStart={() => { composing.current = true; cancel() }}
        onCompositionEnd={event => { composing.current = false; update(event.currentTarget.value) }}
        onKeyDown={event => {
          if (event.key !== 'Enter' || composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return
          if (explicit !== undefined) explicit.onSubmit(event.currentTarget.value)
          else commit(event.currentTarget.value)
        }}
        onBlur={event => { if (!composing.current && explicit === undefined) commit(event.currentTarget.value) }}
      />
      {draft !== '' && <button type="button" className={css.searchClear} aria-label={t('clearSearch')}
        onMouseDown={event => event.preventDefault()} onClick={() => {
          update(''); field.current?.querySelector('input')?.focus()
        }}><span aria-hidden="true">×</span></button>}
    </div>
  </div>
}

import { useLayoutEffect, useRef, useState } from 'react'
import { Button, Input } from '@deepseek-ai/dsh-client-ui-primitives'
import css from './Market.module.css'
import { IconSearchOutline16 } from './icons.ts'
import type { Translate } from './market-data.ts'

/** A non-empty draft stays on screen until Search or Enter.
 * Clearing the draft commits an empty query immediately, so a deleted
 * search does not leave the previous filter in place. Blur does not search.
 *
 * The clear control lives in here rather than at the call sites (#524 by
 * @bulingbuling688). It has to clear the draft, not only the committed
 * query: between a keystroke and Search, those are different strings.
 * The padding that keeps a long query off the button belongs to whoever
 * renders the button.
 */
export function SearchInput({ value, onCommit, className, placeholder, resetToken, t }: {
  value: string
  onCommit: (value: string) => void
  className?: string
  placeholder?: string
  /** Explicit navigation can repeat the already committed query. */
  resetToken?: number
  t: Translate
}) {
  const [draft, setDraft] = useState(value)
  const field = useRef<HTMLDivElement | null>(null)
  const composing = useRef(false)
  const commit = (next: string) => {
    onCommit(next)
  }

  /**
   * Clear what is on screen and what the parent filters by, now.
   */
  const clear = () => {
    setDraft('')
    commit('')
    // The host Input renders the native element internally and does not
    // forward a ref, so focus is returned through this component's own
    // container: keyboard users land back in the field they were typing in,
    // not on the button they just pressed.
    field.current?.querySelector('input')?.focus()
  }

  const applyDraft = (next: string) => {
    setDraft(next)
    if (!composing.current && next === '') commit('')
  }

  // A deep link/replacement action can change the query without typing.
  useLayoutEffect(() => {
    setDraft(value)
  }, [value, resetToken])

  const submit = (raw: string) => {
    if (composing.current) return
    if (raw.trim() === '') commit('')
    else commit(raw)
  }
  const applied = value.trim() !== ''
  return <div ref={field} className={[css.searchField, className, css.searchFieldSplit].filter(Boolean).join(' ')}>
    <div className={css.searchBox}>
      <Input
        className={css.searchInput}
        icon={<IconSearchOutline16 size={14} />}
        placeholder={placeholder}
        value={draft}
        // A plugin name is not prose: the browser's red squiggles under
        // `dsh-session-manager` are noise on a field that only ever takes names.
        spellCheck={false}
        onChange={event => {
          applyDraft(event.target.value)
        }}
        onCompositionStart={() => { composing.current = true }}
        onCompositionEnd={event => {
          composing.current = false
          applyDraft(event.currentTarget.value)
        }}
        onKeyDown={event => {
          if (event.key === 'Enter' && !composing.current && !event.nativeEvent.isComposing && event.keyCode !== 229) {
            submit(event.currentTarget.value)
          }
        }}
      />
      {draft !== '' && (
        <button
          type="button"
          className={css.searchClear}
          aria-label={t('clearSearch')}
          // Keep focus in the field while the button is pressed. Otherwise the
          // press blurs the input, the list reflows, the button moves, and the
          // release lands elsewhere — so the clear never happens.
          onMouseDown={event => event.preventDefault()}
          onClick={clear}
        >
          <span aria-hidden="true">×</span>
        </button>
      )}
    </div>
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={css.searchRowControl}
      title={t('aiAskTitle')}
      data-state={applied ? 'done' : 'idle'}
      disabled={draft.trim() === ''}
      // Keep the caret in the field. Search is this button or Enter, not blur.
      onMouseDown={event => event.preventDefault()}
      onClick={() => submit(draft)}
    >{t('aiFindButton')}</Button>
  </div>
}

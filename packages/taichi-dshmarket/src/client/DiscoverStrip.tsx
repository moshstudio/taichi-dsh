import { Button, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import css from './Market.module.css'
import { IconChevronLeftOutline14, IconChevronRightOutline14, IconQuestionOutline14 } from './icons.ts'
import type { RegistryPlugin, Translate } from './market-data.ts'

export function RecommendationStrip({
  titleId, title, help, plugins, renderTile, trailing, t,
}: {
  titleId: string
  title: string
  help?: string
  plugins: RegistryPlugin[]
  renderTile: (plugin: RegistryPlugin) => ReactElement
  trailing?: ReactNode
  t: Translate
}): ReactElement | null {
  const rowRef = useRef<HTMLDivElement>(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)
  useLayoutEffect(() => {
    const el = rowRef.current
    if (el === null) return
    const measure = () => {
      const max = el.scrollWidth - el.clientWidth
      setCanPrev(el.scrollLeft > 4)
      setCanNext(max - el.scrollLeft > 4)
    }
    measure()
    el.addEventListener('scroll', measure, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(el)
    return () => {
      el.removeEventListener('scroll', measure)
      observer?.disconnect()
    }
  }, [plugins])
  if (plugins.length === 0) return null
  const scrollByPage = (dir: -1 | 1) => {
    const el = rowRef.current
    if (el === null) return
    el.scrollBy({ left: dir * Math.max(200, el.clientWidth * 0.8), behavior: 'smooth' })
  }
  return (
    <section className={css.recentBlock} aria-labelledby={titleId}>
      <div className={css.recentHead}>
        <span className={css.recentHeadLead}>
          <h3 id={titleId} className={css.favoritesSectionHead}>{title}</h3>
          {help !== undefined && (
            <Tooltip label={help} side="bottom" delayMs={150} portal maxWidth={320}>
              <span className={css.aiHelp} tabIndex={0} aria-label={help}><IconQuestionOutline14 size={14} /></span>
            </Tooltip>
          )}
        </span>
        <span className={css.recentHeadTrail}>
          {trailing}
          {(canPrev || canNext) && (
            <span className={css.recentArrows}>
              <Button
                variant="ghost"
                size="sm"
                className={css.recentArrow}
                disabled={!canPrev}
                aria-label={t('recentPrev')}
                onClick={() => scrollByPage(-1)}
              ><IconChevronLeftOutline14 size={14} /></Button>
              <Button
                variant="ghost"
                size="sm"
                className={css.recentArrow}
                disabled={!canNext}
                aria-label={t('recentNext')}
                onClick={() => scrollByPage(1)}
              ><IconChevronRightOutline14 size={14} /></Button>
            </span>
          )}
        </span>
      </div>
      <div ref={rowRef} className={css.recentRow}>
        {plugins.map(plugin => renderTile(plugin))}
      </div>
    </section>
  )
}

/** Same catalog cards as 「全部」, with a section title above the grid. */
export function RecommendationGrid({ titleId, title, help, plugins, renderCard, trailing }: {
  titleId: string
  title: string
  help?: string
  plugins: RegistryPlugin[]
  renderCard: (plugin: RegistryPlugin) => ReactElement
  trailing?: ReactNode
}): ReactElement | null {
  if (plugins.length === 0) return null
  return (
    <section className={css.recentBlock} aria-labelledby={titleId}>
      <div className={css.recentHead}>
        <span className={css.recentHeadLead}>
          <h3 id={titleId} className={css.favoritesSectionHead}>{title}</h3>
          {help !== undefined && (
            <Tooltip label={help} side="bottom" delayMs={150} portal maxWidth={320}>
              <span className={css.aiHelp} tabIndex={0} aria-label={help}><IconQuestionOutline14 size={14} /></span>
            </Tooltip>
          )}
        </span>
        {trailing !== undefined && <span className={css.recentHeadTrail}>{trailing}</span>}
      </div>
      <div className={css.catalogGrid}>{plugins.map(renderCard)}</div>
    </section>
  )
}

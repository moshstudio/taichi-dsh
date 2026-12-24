import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import { useId, useLayoutEffect, useRef, useState, type ReactElement } from 'react'
import styles from './DiscoverStore.module.css'
import { IconChevronLeftOutline14, IconChevronRightOutline14 } from './icons.ts'
import type { RegistryPlugin, Translate } from './market-data.ts'

export function DiscoverStrip({ title, action, plugins, renderCard, t }: {
  title: string
  action?: ReactElement
  plugins: RegistryPlugin[]
  renderCard: (plugin: RegistryPlugin) => ReactElement
  t: Translate
}) {
  const id = useId()
  const rail = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ before: false, after: false })
  useLayoutEffect(() => {
    const el = rail.current
    if (el === null) return
    const measure = () => {
      const before = el.scrollLeft > 1
      const after = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
      setEdges(last => last.before === before && last.after === after ? last : { before, after })
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(el)
    el.addEventListener('scroll', measure, { passive: true })
    return () => { observer?.disconnect(); el.removeEventListener('scroll', measure) }
  }, [plugins])
  if (plugins.length === 0) return null
  const step = (direction: number) => {
    const el = rail.current
    if (el !== null) el.scrollBy({ left: direction * el.clientWidth, behavior: 'instant' })
  }
  return <section className={styles.section} aria-labelledby={id}>
    <div className={styles.sectionHead}>
      <h3 id={id}>{title}</h3>{action}
      {(edges.before || edges.after) && <div className={styles.arrows}>
        <Button variant="ghost" size="sm" aria-label={`${title} · ${t('prevPage')}`} disabled={!edges.before} onClick={() => step(-1)}><IconChevronLeftOutline14 size={14} /></Button>
        <Button variant="ghost" size="sm" aria-label={`${title} · ${t('nextPage')}`} disabled={!edges.after} onClick={() => step(1)}><IconChevronRightOutline14 size={14} /></Button>
      </div>}
    </div>
    <div ref={rail} className={styles.strip}>{plugins.map(renderCard)}</div>
  </section>
}

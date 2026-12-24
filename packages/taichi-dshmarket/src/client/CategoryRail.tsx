/**
 * Discover categories: a sticky rail when the market is wide, a scrolling
 * chip row when it is not. The stylesheet picks which one is visible.
 */

import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import css from './Market.module.css'
import { categoryLabel, formatCount, pluginCategories, type Registry, type Translate } from './market-data.ts'
import { RECOMMENDED_CATEGORY } from './discover-teasers.ts'

/**
 * Bottom edge of the visible area that can clip the sticky rail.
 * Always intersect with the viewport: a host/body ancestor with
 * overflow:auto can still be as tall as the document on long pages,
 * and using that bottom alone makes max-height huge so the inner list
 * never scrolls while categories hang below the fold.
 */
function visibleBottomOf(el: HTMLElement): number {
  let bottom = window.innerHeight
  let node: HTMLElement | null = el.parentElement
  while (node !== null) {
    const { overflow, overflowY } = getComputedStyle(node)
    const clips = overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'hidden'
      || overflow === 'auto' || overflow === 'scroll' || overflow === 'hidden'
    if (clips) {
      bottom = Math.min(bottom, node.getBoundingClientRect().bottom)
    }
    node = node.parentElement
  }
  return bottom
}

export function CategoryRail({
  data, categories, cat, lang, onSelect, t, mode,
}: {
  data: Registry
  categories: string[]
  cat: string
  lang: string
  onSelect: (id: string) => void
  t: Translate
  mode: 'rail' | 'chips'
}) {
  const chipsRef = useRef<HTMLDivElement>(null)
  const railRef = useRef<HTMLElement>(null)
  const [chipsFade, setChipsFade] = useState(false)
  const [railMaxHeight, setRailMaxHeight] = useState<number | null>(null)
  useLayoutEffect(() => {
    if (mode !== 'chips') return
    const el = chipsRef.current
    if (el === null) return
    const measure = () => setChipsFade(el.scrollWidth - el.clientWidth - el.scrollLeft > 8)
    measure()
    el.addEventListener('scroll', measure)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(el)
    return () => {
      observer?.disconnect()
      el.removeEventListener('scroll', measure)
    }
  }, [mode, categories, data])
  useLayoutEffect(() => {
    if (mode !== 'rail') return
    const el = railRef.current
    if (el === null) return
    const measure = () => {
      // Stick top may already be applied; cap from the rail's current top
      // down to the visible clip edge so overflow activates on tall pages.
      const top = el.getBoundingClientRect().top
      if (top <= 0 && el.offsetParent === null) {
        // display:none (narrow layout) — skip until the rail is shown.
        return
      }
      const next = Math.floor(visibleBottomOf(el) - top - 8)
      setRailMaxHeight(next > 80 ? next : 80)
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    // Observe the rail itself so narrow→wide (display:none → flex) remeasures.
    observer?.observe(el)
    observer?.observe(document.documentElement)
    const port = el.parentElement
    if (port !== null) observer?.observe(port)
    window.addEventListener('resize', measure)
    // Capture: body scroll moves the rail before it sticks, and after it sticks
    // sticky top changes — both need a fresh cap.
    window.addEventListener('scroll', measure, true)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [mode, categories, data])
  const counts = useMemo(() => {
    const map = new Map<string, number>()
    for (const plugin of data.plugins) {
      for (const id of pluginCategories(plugin)) {
        if (id === 'theme') continue
        map.set(id, (map.get(id) ?? 0) + 1)
      }
    }
    return map
  }, [data])
  const item = (id: string, label: string, count: number | null, className: string) => (
    <button
      key={id}
      type="button"
      className={cat === id ? `${className} ${css.railOn}` : className}
      aria-current={cat === id ? 'true' : undefined}
      onClick={() => onSelect(id)}
    >
      <span>{label}</span>
      {count !== null && <span className={css.railCount}>{formatCount(count)}</span>}
    </button>
  )
  const recommended = item(RECOMMENDED_CATEGORY, t('categoryRecommended'), null, mode === 'chips' ? css.chipItem : css.railItem)
  if (mode === 'chips') {
    return (
      <div ref={chipsRef} className={chipsFade ? `${css.categoryChips} ${css.categoryChipsFade}` : css.categoryChips}>
        {recommended}
        {item('all', t('all'), data.count, css.chipItem)}
        {categories.map(id => item(id, categoryLabel(data.categories, id, lang), counts.get(id) ?? 0, css.chipItem))}
      </div>
    )
  }
  return (
    <nav ref={railRef} className={css.categoryRail} aria-label={t('tabDiscover')}>
      {/* Scroll lives on the inner box with a measured max-height. Putting
          overflow on the sticky nav itself can steal wheel events from .body. */}
      <div
        className={css.categoryRailScroll}
        style={railMaxHeight === null ? undefined : { maxHeight: railMaxHeight }}
      >
        {recommended}
        {item('all', t('all'), data.count, css.railItem)}
        {categories.map(id => item(id, categoryLabel(data.categories, id, lang), counts.get(id) ?? 0, css.railItem))}
      </div>
    </nav>
  )
}

export function ActiveFilters({
  timeRange, timeLabel, sortField, sortDir, sortLabel,
  compatible, onClearTime, onClearSort, onClearCompat, onClearAll, t,
}: {
  timeRange: string
  timeLabel: string
  sortField: string
  sortDir: string
  sortLabel: string
  compatible: boolean
  onClearTime: () => void
  onClearSort: () => void
  onClearCompat: () => void
  onClearAll: () => void
  t: Translate
}) {
  const chips: Array<{ id: string; label: string; clear: () => void }> = []
  if (timeRange !== 'all') chips.push({ id: 'time', label: timeLabel, clear: onClearTime })
  if (!(sortField === 'downloads' && sortDir === 'desc')) chips.push({ id: 'sort', label: sortLabel, clear: onClearSort })
  if (compatible) chips.push({ id: 'compat', label: t('filterCompat'), clear: onClearCompat })
  if (chips.length === 0) return null
  return (
    <div className={css.activeFilters}>
      {chips.map(chip => (
        <button key={chip.id} type="button" className={css.activeFilter} onClick={chip.clear}>
          {chip.label}
          <span aria-hidden="true"> ×</span>
        </button>
      ))}
      <button type="button" className={css.activeFilterClear} onClick={onClearAll}>{t('clearFilters')}</button>
    </div>
  )
}

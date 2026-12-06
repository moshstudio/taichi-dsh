import { describe, expect, it } from 'vitest'
import {
  BROWSE_TILE_FIELDS,
  DETAIL_LAYER_FIELDS,
  DISCOVER_RAIL_MIN_WIDTH,
  INSTALLED_DETAIL_FIELDS,
  INSTALLED_ROW_FIELDS,
  NOTICE_SEVERITY_ORDER,
} from '../packages/taichi-dshmarket/src/client/store-surface'
import { RECOMMENDED_CATEGORY, catalogCategory, isRecommendedView } from '../packages/taichi-dshmarket/src/client/discover-teasers'

describe('store surface contracts', () => {
  it('keeps browse tiles free of detail-only fields', () => {
    for (const field of DETAIL_LAYER_FIELDS) {
      expect(BROWSE_TILE_FIELDS).not.toContain(field)
    }
  })

  it('keeps installed default rows free of detail-only fields', () => {
    for (const field of INSTALLED_DETAIL_FIELDS) {
      expect(INSTALLED_ROW_FIELDS).not.toContain(field)
    }
  })

  it('orders notice severity with blocking first', () => {
    expect(NOTICE_SEVERITY_ORDER[0]).toBe('blocking')
    expect(DISCOVER_RAIL_MIN_WIDTH).toBe(760)
  })
})

describe('discover active-filter rules', () => {
  it('treats recommended as a place, not a catalog category filter', () => {
    expect(catalogCategory(RECOMMENDED_CATEGORY)).toBe('all')
    expect(isRecommendedView(RECOMMENDED_CATEGORY, '', 'all')).toBe(true)
    expect(isRecommendedView(RECOMMENDED_CATEGORY, 'office', 'all')).toBe(false)
  })

  it('browse tiles exclude detail-only stats and publisher fields', () => {
    expect(BROWSE_TILE_FIELDS).toEqual([
      'icon',
      'name',
      'threeLinePurpose',
      'favorite',
    ])
    expect(DETAIL_LAYER_FIELDS).toContain('stats')
    expect(DETAIL_LAYER_FIELDS).toContain('publisher')
    expect(DETAIL_LAYER_FIELDS).toContain('comments')
    expect(DETAIL_LAYER_FIELDS).toContain('repo')
    expect(DETAIL_LAYER_FIELDS).toContain('block')
    expect(DETAIL_LAYER_FIELDS).toContain('primaryAction')
  })
})

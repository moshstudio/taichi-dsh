import { describe, expect, it } from 'vitest'
import {
  addedAgoLabel,
  catalogCategory,
  isRecommendedView,
  RECOMMENDED_CATEGORY,
  parseSavedAiRecommend,
  primaryCategoryId,
  recommendedToInstall,
  selectPrivateRecommendRanked,
  type RecommendCandidate,
} from '../packages/taichi-dshmarket/src/client/discover-teasers'

const DAY = 86_400_000
const now = Date.parse('2026-11-23T12:00:00.000Z')

function label(key: string): string {
  if (key === 'recentAddedDays') return '{0} days'
  return key
}

function plugin(url: string, deprecated = false): RecommendCandidate {
  return { url, ...(deprecated ? { deprecated: true } : {}) }
}

describe('recommendedToInstall', () => {
  it('skips installed, deprecated, blocked, and recent-strip urls, then stops at 8', () => {
    const ranked = Array.from({ length: 13 }, (_, index) => plugin(`u${index}`, index === 1))
    const picked = recommendedToInstall(ranked, {
      installed: entry => entry.url === 'u0',
      blocked: entry => entry.url === 'u3',
      excludeUrls: new Set(['u2']),
      limit: 8,
    })
    expect(picked.map(entry => entry.url)).toEqual(['u4', 'u5', 'u6', 'u7', 'u8', 'u9', 'u10', 'u11'])
  })
})

describe('selectPrivateRecommendRanked', () => {
  it('keeps only signed private-catalog urls in ranked order', () => {
    const ranked = [plugin('official'), plugin('gateway-a'), plugin('gateway-b'), plugin('other')]
    const privateUrls = new Set(['gateway-a', 'gateway-b'])
    expect(selectPrivateRecommendRanked(ranked, url => privateUrls.has(url)).map(entry => entry.url))
      .toEqual(['gateway-a', 'gateway-b'])
  })

  it('keeps gateway plugins in recommend when they are installed or also in recently-added', () => {
    const privateRanked = selectPrivateRecommendRanked(
      [plugin('gateway-doc'), plugin('gateway-extra'), plugin('awesome-top')],
      url => url.startsWith('gateway-'),
    )
    // 网关列表：已安装也展示；与「最近收录」重叠也不去重。
    const recommend = recommendedToInstall(privateRanked, {
      installed: entry => entry.url === 'gateway-doc',
      blocked: () => false,
      excludeUrls: new Set(),
      limit: 8,
    })
    // installed 过滤器仍生效；私有推荐路径传入 installed: () => false 以保留已装项。
    expect(recommend.map(entry => entry.url)).toEqual(['gateway-extra'])
    expect(recommendedToInstall(privateRanked, {
      installed: () => false,
      blocked: () => false,
      excludeUrls: new Set(),
      limit: 8,
    }).map(entry => entry.url)).toEqual(['gateway-doc', 'gateway-extra'])
  })
})

describe('addedAgoLabel', () => {
  it('says today, yesterday, and N days, and hides a date it cannot read', () => {
    expect(addedAgoLabel(new Date(now).toISOString(), now, label)).toBe('recentAddedToday')
    expect(addedAgoLabel(new Date(now - DAY + 1).toISOString(), now, label)).toBe('recentAddedToday')
    expect(addedAgoLabel(new Date(now - DAY).toISOString(), now, label)).toBe('recentAddedYesterday')
    expect(addedAgoLabel(new Date(now - 3 * DAY).toISOString(), now, label)).toBe('3 days')
    expect(addedAgoLabel(undefined, now, label)).toBeNull()
    expect(addedAgoLabel('', now, label)).toBeNull()
    expect(addedAgoLabel('not-a-date', now, label)).toBeNull()
    expect(addedAgoLabel(new Date(now + DAY).toISOString(), now, label)).toBeNull()
  })
})

describe('catalogCategory', () => {
  it('searches the full catalog from Recommended and keeps real category filters', () => {
    expect(catalogCategory(RECOMMENDED_CATEGORY)).toBe('all')
    expect(catalogCategory('office')).toBe('office')
  })
})

describe('isRecommendedView', () => {
  it('loads the strips in Recommended instead of the All catalog', () => {
    expect(isRecommendedView(RECOMMENDED_CATEGORY, '', 'all')).toBe(true)
    expect(isRecommendedView(RECOMMENDED_CATEGORY, '  ', 'all')).toBe(true)
    expect(isRecommendedView('all', '', 'all')).toBe(false)
    expect(isRecommendedView('office', '', 'all')).toBe(false)
  })

  it('leaves keyword and time-filtered results to the catalog', () => {
    expect(isRecommendedView(RECOMMENDED_CATEGORY, '  word  ', 'all')).toBe(false)
    expect(isRecommendedView(RECOMMENDED_CATEGORY, '', 'week')).toBe(false)
  })

  it('leaves non-default sort and host-compat filters to the catalog', () => {
    expect(isRecommendedView(RECOMMENDED_CATEGORY, '', 'all', 'stars', 'desc')).toBe(false)
    expect(isRecommendedView(RECOMMENDED_CATEGORY, '', 'all', 'downloads', 'asc')).toBe(false)
    expect(isRecommendedView(RECOMMENDED_CATEGORY, '', 'all', 'downloads', 'desc', true)).toBe(false)
    expect(isRecommendedView(RECOMMENDED_CATEGORY, '', 'all', 'downloads', 'desc', false)).toBe(true)
  })
})

describe('primaryCategoryId', () => {
  it('uses the first category that is not the themes tab', () => {
    expect(primaryCategoryId({ category: 'office' })).toBe('office')
    expect(primaryCategoryId({ category: ['theme', 'office', 'dev'] })).toBe('office')
    expect(primaryCategoryId({ category: 'theme' })).toBeNull()
    expect(primaryCategoryId({ category: [] })).toBeNull()
  })
})

describe('parseSavedAiRecommend', () => {
  it('reads a why and intro, and still opens a saved list that only has urls', () => {
    expect(parseSavedAiRecommend(null)).toBeNull()
    expect(parseSavedAiRecommend('not json')).toBeNull()
    expect(parseSavedAiRecommend(JSON.stringify({
      picks: [{ url: 'https://example.com/a', why: '因为' }, { url: '' }, { nope: true }],
      intro: '总述',
    }))).toEqual({
      picks: [{ url: 'https://example.com/a', why: '因为' }],
      intro: '总述',
    })
    expect(parseSavedAiRecommend(JSON.stringify({ urls: ['https://example.com/b', 1] }))).toEqual({
      picks: [{ url: 'https://example.com/b', why: '' }],
      intro: '',
    })
  })
})

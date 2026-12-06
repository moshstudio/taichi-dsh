import { describe, expect, it } from 'vitest'
import { installedQueryHits } from '../packages/taichi-dshmarket/src/client/installed-status.ts'
import { visiblePlugins, type RegistryPlugin } from '../packages/taichi-dshmarket/src/client/market-data.ts'
import { recall } from '../packages/taichi-dshmarket/src/find-plugin.ts'
import { catalogWithPrivate, loadMarketCatalog } from '../packages/taichi-dshmarket/src/market-catalog.ts'
import type { Registry } from '../packages/taichi-dshmarket/src/registry.ts'

function entry(partial: Partial<RegistryPlugin> & Pick<RegistryPlugin, 'name' | 'url'>): RegistryPlugin {
  return {
    owner: 'owner',
    category: 'tools',
    description: { en: '' },
    downloads: 10,
    stars: 1,
    added: '2026-01-01',
    ...partial,
  }
}

const list = { category: 'all', lang: 'zh', sort: 'downloads-desc' } as const

function names(plugins: RegistryPlugin[], query: string, privateUrls?: ReadonlySet<string>): string[] {
  return visiblePlugins(plugins, { ...list, query, ...(privateUrls === undefined ? {} : { privateUrls }) }).map(plugin => plugin.name)
}

describe('catalog keyword search', () => {
  it('matches words that land in different fields', () => {
    const plugins = [
      entry({ name: 'feishu-bot', url: 'https://github.com/a/feishu', description: { zh: '把通知发到群里', en: 'group' } }),
      entry({ name: 'calendar', url: 'https://github.com/a/calendar', description: { zh: '日历', en: 'calendar' } }),
    ]
    expect(names(plugins, '飞书 通知')).toEqual(['feishu-bot'])
  })

  it('expands a table term inside a longer token and does not expand a seam', () => {
    const plugins = [
      entry({ name: 'notifier', url: 'https://github.com/a/notifier', description: { en: 'notification alerts', zh: 'alerts' } }),
      entry({ name: 'writer', url: 'https://github.com/a/writer', description: { zh: '写作', en: 'writing' } }),
    ]
    expect(names(plugins, '通知插件')).toEqual(['notifier'])
    expect(names(plugins, '化写')).toEqual([])
  })

  it('ranks a literal hit above a synonym hit', () => {
    const plugins = [
      entry({
        name: 'alerts',
        url: 'https://github.com/a/alerts',
        description: { en: 'notification alerts', zh: 'alerts' },
        downloads: 9_000,
      }),
      entry({
        name: 'notice',
        url: 'https://github.com/a/notice',
        description: { zh: '通知', en: 'notice' },
        downloads: 1,
      }),
    ]
    expect(names(plugins, '通知')[0]).toBe('notice')
  })

  it('puts a private url first when relevance ties', () => {
    const official = entry({
      name: 'feishu-official',
      url: 'https://github.com/a/official',
      description: { zh: '飞书', en: 'feishu' },
      downloads: 100,
    })
    const privatePlugin = entry({
      name: 'feishu-private',
      url: 'https://github.com/a/private',
      description: { zh: '飞书', en: 'feishu' },
      downloads: 1,
    })
    expect(names([official, privatePlugin], '飞书', new Set([privatePlugin.url]))[0]).toBe('feishu-private')
  })

  it('treats MCP管理 the same way on the installed list and in discover', () => {
    const plugin = entry({ name: 'MCP管理', url: 'https://github.com/a/mcp', description: { zh: '面板', en: 'panel' } })
    expect(installedQueryHits('MCP管理', { name: 'MCP管理', description: '面板' })).toBe(true)
    expect(names([plugin], 'MCP管理')).toEqual(['MCP管理'])
    expect(installedQueryHits('mcp', { name: 'MCP管理' })).toBe(names([plugin], 'mcp').length === 1)
    const split = entry({ name: 'mcp-tool', url: 'https://github.com/a/tool', description: { zh: '管理', en: 'admin' } })
    expect(installedQueryHits('MCP管理', { name: 'mcp-tool', description: '管理' })).toBe(true)
    expect(names([split], 'MCP管理')).toEqual(['mcp-tool'])
  })
})

function registry(plugins: Registry['plugins']): Registry {
  return { updated: '2026-01-01', count: plugins.length, categories: {}, plugins }
}

describe('AI recall', () => {
  it('does not fill an unmatched request with popular plugins', () => {
    const found = recall(registry([{
      name: 'popular',
      owner: 'o',
      url: 'https://github.com/o/popular',
      category: 'tools',
      description: { en: 'very popular' },
      npm: 'popular',
      install: 'popular',
      added: '2026-01-01',
      downloads: 100_000,
    }]), ['zzzznotaterm'])
    expect(found.matched).toBe(0)
    expect(found.candidates).toEqual([])
  })

  it('keeps same-named forks and excludes by url', () => {
    const plugins = registry([
      {
        name: 'fork',
        owner: 'a',
        url: 'https://github.com/a/fork',
        category: 'tools',
        description: { en: 'feishu bot' },
        npm: 'fork-a',
        install: 'fork-a',
        added: '2026-01-01',
        downloads: 10,
      },
      {
        name: 'fork',
        owner: 'b',
        url: 'https://github.com/b/fork',
        category: 'tools',
        description: { en: 'feishu bot' },
        npm: 'fork-b',
        install: 'fork-b',
        added: '2026-01-01',
        downloads: 9,
      },
    ])
    const both = recall(plugins, ['feishu'])
    expect(both.candidates.map(item => item.plugin.url).sort()).toEqual([
      'https://github.com/a/fork',
      'https://github.com/b/fork',
    ])
    const kept = recall(plugins, ['feishu'], 30, new Set(['https://github.com/a/fork']))
    expect(kept.candidates.map(item => item.plugin.url)).toEqual(['https://github.com/b/fork'])
  })
})

describe('loadMarketCatalog', () => {
  const official: Registry = registry([{
    name: 'official-one',
    owner: 'o',
    url: 'https://github.com/o/official-one',
    category: 'tools',
    description: { en: 'Official' },
    npm: 'official-one',
    install: 'official-one',
    added: '2026-01-01',
  }])

  it('keeps the official list when the private catalog cannot be read', async () => {
    const loaded = await loadMarketCatalog(async () => official, async () => { throw new Error('down') })
    expect(loaded.registry.plugins.map(plugin => plugin.name)).toEqual(['official-one'])
    expect([...loaded.privateUrls]).toEqual([])
  })

  it('keeps the official list when the private body is unusable', () => {
    const merged = catalogWithPrivate(official, null)
    expect(merged.registry.plugins).toHaveLength(1)
    expect([...merged.privateUrls]).toEqual([])
  })
})

// @vitest-environment jsdom
import React, { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { BackupTab, BlockedTab, FavoritesTab } from '../packages/taichi-dshmarket/src/client/MarketTabs.tsx'
import { Diagnostics } from '../packages/taichi-dshmarket/src/client/Diagnostics.tsx'
import { SettingsCard } from '../packages/taichi-dshmarket/src/client/SettingsCard.tsx'

vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => ({
  Button: ({ children, onClick, disabled, 'aria-label': label }) => h('button', { type: 'button', onClick, disabled, 'aria-label': label }, children),
  Input: ({ icon: _icon, ...props }) => h('input', props),
  Menu: ({ anchor }) => anchor,
  StateDot: () => null,
}))

vi.mock('../packages/taichi-dshmarket/src/client/MarketListControls.tsx', () => ({
  FilterMenu: () => null,
  LoadMore: () => null,
  Pager: () => null,
}))

vi.mock('../packages/taichi-dshmarket/src/client/update-notifications.ts', () => ({
  useUpdateNotifications: () => ({ loaded: false }),
  refreshUpdateNotifications: vi.fn(async () => {}),
}))

const t = key => key === 'favoritesStaleNote' ? '{0} stale' : key
let container
let root

globalThis.IS_REACT_ACT_ENVIRONMENT = true

async function render(component, props) {
  if (!root) {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
  }
  await act(async () => { root.render(h(component, props)) })
}

function find(tag, text) {
  const node = [...container.querySelectorAll(tag)].find(node => node.textContent === text)
  if (!node) throw new Error(`Missing ${tag}: ${text}`)
  return node
}

async function click(node) {
  await act(async () => { node.click() })
}

afterEach(async () => {
  if (root) await act(async () => { root.unmount() })
  container?.remove()
  root = undefined
  container = undefined
  vi.unstubAllGlobals()
})

it('keeps both remote backups closed while routing any import to preview or the existing restore action', async () => {
  const fileInputRef = React.createRef()
  const previewBackup = vi.fn()
  const runWebdav = vi.fn()
  const runGist = vi.fn()
  const openExportPicker = vi.fn()
  await render(BackupTab, { c: {
    t, fileInputRef, previewBackup, runWebdav, runGist, openExportPicker,
    setBackupMessage: vi.fn(), labelledCheckbox: () => null,
    gistId: 'example', gistMode: 'update', gistToken: '', gistMessage: null, gistResult: null,
    webdavUrl: 'https://example.invalid/backup.json', webdavUser: '', webdavPassword: '',
  } })
  const webdav = find('summary', 'webdav').parentElement
  const gist = find('summary', 'gist').parentElement
  expect(webdav.open).toBe(false)
  expect(gist.open).toBe(false)
  expect(find('button', 'backupImport').closest('details')).toBeNull()
  const chooseFile = vi.spyOn(fileInputRef.current, 'click').mockImplementation(() => {})
  await click(find('button', 'backupImport'))
  expect(chooseFile).toHaveBeenCalledOnce()
  Object.defineProperty(fileInputRef.current, 'files', { value: [{ text: async () => '{"plugins":[]}' }] })
  await act(async () => { fileInputRef.current.dispatchEvent(new Event('change', { bubbles: true })) })
  expect(previewBackup).toHaveBeenCalledExactlyOnceWith({ plugins: [] })
  await click(webdav.querySelector('summary'))
  expect(webdav.open).toBe(true)
  await click(find('button', 'webdavRestore'))
  expect(runWebdav).toHaveBeenCalledExactlyOnceWith('restore')
  await click(gist.querySelector('summary'))
  await click(find('button', 'gistExport'))
  await click(find('button', 'gistImport'))
  expect(openExportPicker).toHaveBeenCalledOnce()
  expect(runGist).toHaveBeenCalledExactlyOnceWith('import')
})

it('distinguishes empty favorites, no search match, and removable stale entries', async () => {
  const setTab = vi.fn()
  const setQFavorites = vi.fn()
  const remove = vi.fn()
  const base = { t, data: {}, loadError: null, favoriteUrls: [], setTab, setQFavorites, favoriteListed: [],
    favoritePlugins: [], favoriteThemes: [], favoriteStale: [], qFavorites: '', favTimeRange: 'all' }
  await render(FavoritesTab, { c: base })
  await click(find('button', 'favoritesBrowseDiscover'))
  expect(setTab).toHaveBeenCalledExactlyOnceWith('discover')
  await render(FavoritesTab, { c: {
    ...base, favoriteUrls: ['listed', 'stale'], favoriteStale: ['stale'], qFavorites: 'no match',
    renderStaleFavorites: () => h('button', { onClick: remove }, 'Remove stale'),
  } })
  await click([...container.querySelectorAll('button')].find(node => node.textContent === 'clearSearch'))
  expect(setQFavorites).toHaveBeenCalledExactlyOnceWith('')
  const summary = find('summary', '1 stale')
  expect(summary.parentElement.open).toBe(false)
  await click(summary)
  await click(find('button', 'Remove stale'))
  expect(remove).toHaveBeenCalledOnce()
})

it('can unblock a persisted name without directory metadata', async () => {
  const toggleBlock = vi.fn()
  await render(BlockedTab, { c: { t, blockedNames: ['@scope/retired-plugin'], toggleBlock } })
  expect(container.querySelectorAll('li')).toHaveLength(1)
  await click(find('button', 'blockRemove'))
  expect(toggleBlock).toHaveBeenCalledExactlyOnceWith('@scope/retired-plugin')
})

it('shows retry on diagnostic transport failure and a compact healthy state after retry', async () => {
  const good = { profile: 'fixture', scannedAt: 1, bundles: [], duplicates: [], overrides: [], orphans: [],
    peerMismatches: [], multiVersion: [], summary: { ok: true, errors: [], warnings: [] } }
  const fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 503 }).mockResolvedValueOnce({ ok: true, json: async () => good })
  vi.stubGlobal('fetch', fetch)
  await render(Diagnostics, { t })
  expect(container.querySelector('[role="alert"]')?.textContent).toContain('503')
  expect(container.textContent).not.toContain('diagOkAll')
  await click(find('button', 'checkRefresh'))
  expect(fetch).toHaveBeenCalledTimes(2)
  expect(container.querySelector('[role="status"]')?.textContent).toBe('diagOkAll')
  expect(find('summary', 'diagDetails').parentElement.open).toBe(false)
  for (const label of ['presetSection', 'snapSection']) {
    expect(find('button', label).getAttribute('aria-expanded')).toBe('false')
  }
})

it('keeps region and update checks outside settings groups and does not uninstall before confirmation', async () => {
  const fetch = vi.fn(async path => ({ ok: true, json: async () => String(path).includes('/status')
    ? { version: '1.77.1', selfManaged: true, selfUninstallReachable: true }
    : {} }))
  vi.stubGlobal('fetch', fetch)
  await render(SettingsCard, { t })
  await click(container.querySelector('button'))
  expect(find('button', 'setRegionAuto').closest('details')).toBeNull()
  expect(find('button', 'updateChecksNow').closest('details')).toBeNull()
  await click(find('button', 'updateChecksNow'))
  expect(fetch.mock.calls.filter(([url]) => String(url).includes('/updates?force=1'))).toHaveLength(1)
  const group = find('summary', 'setSelfRemove')
  expect(group.parentElement.open).toBe(false)
  await click(group)
  await click(find('button', 'setSelfRemove'))
  expect(find('button', 'setSelfRemoveConfirm')).toBeDefined()
  expect(fetch.mock.calls.some(([url]) => String(url).includes('/self-uninstall'))).toBe(false)
  await click(find('button', 'setSelfCancel'))
  expect(container.textContent).not.toContain('setSelfRemoveConfirm')
})

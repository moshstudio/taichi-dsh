// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { CatalogDetail } from '../packages/taichi-dshmarket/src/client/CatalogDetail.tsx'

// Screenshot fetching and host icons are not part of the confirmation contract.
vi.mock('../packages/taichi-dshmarket/src/client/MarketImages.tsx', () => ({ OwnerAvatar: () => null, ScreenshotStrip: () => null }))
vi.mock('../packages/taichi-dshmarket/src/client/MarketCardParts.tsx', () => ({ CatalogVersionMark: () => null, ConfirmCopyButton: () => null, ConfirmWarnIcon: () => null, DownloadCount: () => null, StarCount: () => null }))
vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => ({
  Button: ({ children, disabled, onClick }) => React.createElement('button', { disabled, onClick }, children),
  Modal: ({ children, footer, title }) => React.createElement('section', { role: 'dialog', 'aria-label': title }, children, footer),
  Tooltip: ({ children }) => children,
}))

let container
let root
beforeEach(() => {
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
})
function show(overrides = {}) {
  const props = {
    plugin: { name: 'Notes', owner: 'testing', category: 'office', url: 'https://example.test/notes', description: { en: 'Annotate text' }, deprecated: true },
    state: 'available', onTasks: vi.fn(), lang: 'en', t: key => key, versionTip: '', categories: ['Office'],
    profile: 'desktop', capabilities: null, onClose: vi.fn(), onInstall: vi.fn(), onOpenImage: vi.fn(), ...overrides,
  }
  act(() => root.render(React.createElement(CatalogDetail, props)))
  return props
}
const button = label => [...container.querySelectorAll('button')].find(el => el.textContent === label)

it('keeps risk outside collapsed facts and browsing or cancelling does not authorize installation', () => {
  const { onInstall, onClose } = show()
  expect(container.querySelector('aside')?.textContent).toContain('deprecatedWarn')
  expect(container.querySelector('aside')?.closest('details')).toBeNull()
  expect(container.querySelector('details').open).toBe(false)
  act(() => container.querySelector('summary').click())
  act(() => button('cancel').click())
  expect(onClose).toHaveBeenCalledOnce()
  expect(onInstall).not.toHaveBeenCalled()
})
it('only confirms once even before the parent closes the modal', () => {
  const { onInstall } = show()
  act(() => { button('confirmInstall').click(); button('confirmInstall').click() })
  expect(onInstall).toHaveBeenCalledOnce()
})
it('disables a pending install and never offers to install an already installed item', () => {
  const { onInstall } = show({ state: 'busy' })
  expect(button('installBusy').disabled).toBe(true)
  act(() => button('installBusy').click())
  expect(onInstall).not.toHaveBeenCalled()
  show({ state: 'installed' })
  expect(button('confirmInstall')).toBeUndefined()
  expect(button('detailClose')).toBeDefined()
})

it('opens tasks instead of resubmitting an item waiting for a decision', () => {
  const { onInstall, onTasks } = show({ state: 'tasks' })
  expect(button('confirmInstall')).toBeUndefined()
  act(() => button('opTitle').click())
  expect(onTasks).toHaveBeenCalledOnce()
  expect(onInstall).not.toHaveBeenCalled()
})

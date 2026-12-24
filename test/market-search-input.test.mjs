// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SearchInput } from '../packages/taichi-dshmarket/src/client/SearchInput.tsx'
import { DiscoverTab } from '../packages/taichi-dshmarket/src/client/MarketTabs.tsx'
import { DiscoverStrip } from '../packages/taichi-dshmarket/src/client/DiscoverStrip.tsx'
import { ActiveFilters } from '../packages/taichi-dshmarket/src/client/CategoryRail.tsx'

vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => ({
  Input: ({ icon, ...props }) => React.createElement('input', props),
  Button: ({ variant, size, icon, ...props }) => React.createElement('button', props),
  Menu: ({ anchor }) => anchor,
  Tooltip: ({ children }) => children,
}))
let container, root
beforeEach(() => {
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); vi.unstubAllGlobals() })
const render = (component, props) => act(() => root.render(React.createElement(component, props)))
const type = (input, text) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, text)
  input.dispatchEvent(new Event('input', { bubbles: true }))
})
const enter = input => act(() => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
const t = key => key

it('clear cancels the pending ordinary search and restores input focus', () => {
  vi.useFakeTimers()
  const onCommit = vi.fn()
  render(SearchInput, { value: '', onCommit, t })
  const input = container.querySelector('input')
  type(input, 'plugin')
  expect(onCommit).not.toHaveBeenCalled()
  act(() => container.querySelector('button[aria-label="clearSearch"]').click())
  act(() => vi.runAllTimers())
  expect(input.value).toBe('')
  expect(onCommit).toHaveBeenCalledExactlyOnceWith('')
  expect(document.activeElement).toBe(input)
})

it('does not submit AI on typing, IME confirmation, composition end, or blur', () => {
  const onCommit = vi.fn(), onDraft = vi.fn(), onSubmit = vi.fn()
  render(SearchInput, { value: '', onCommit, t, explicit: { onDraft, onSubmit } })
  const input = container.querySelector('input')
  act(() => input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  type(input, '写作'); enter(input)
  act(() => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  act(() => input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
  expect(onDraft).toHaveBeenCalledWith('写作')
  expect(onSubmit).not.toHaveBeenCalled(); expect(onCommit).not.toHaveBeenCalled()
  enter(input)
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith('写作')
})

it('omits empty strips and exposes paging only when content overflows', () => {
  let measure
  vi.stubGlobal('ResizeObserver', class { constructor(cb) { measure = cb } observe() {} disconnect() {} })
  const props = { title: 'recommended', t, renderCard: p => React.createElement('article', { key: p.url }, p.url) }
  render(DiscoverStrip, { ...props, plugins: [] })
  expect(container.querySelector('section')).toBeNull()
  render(DiscoverStrip, { ...props, plugins: [{ url: 'signed' }] })
  expect(container.querySelector('button')).toBeNull()
  const rail = container.querySelector('article').parentElement
  Object.defineProperties(rail, { clientWidth: { value: 300 }, scrollWidth: { value: 700 } })
  rail.scrollBy = vi.fn()
  act(measure)
  expect(container.querySelector('[aria-label="recommended · prevPage"]').disabled).toBe(true)
  act(() => container.querySelector('[aria-label="recommended · nextPage"]').click())
  expect(rail.scrollBy).toHaveBeenCalledExactlyOnceWith({ left: 300, behavior: 'instant' })
})

it('switches AI modes without a request; failure returns the original draft to ordinary search', async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: false, json: async () => ({ code: 'no-model' }) })
  vi.stubGlobal('fetch', fetch)
  const setQ = vi.fn()
  const c = { t, lang: 'zh', cat: 'all', q: 'office', setQ, data: { plugins: [], categories: {}, count: 0 },
    loadError: null, categories: [], compatibleWithHost: false, sortField: 'downloads', sortDir: 'desc', timeRange: 'all',
    recommendedView: false, discoverMore: {}, pagePlugins: [], pluginsAll: [], pluginsUnblocked: [], basePage: [] }
  render(DiscoverTab, { c })
  const button = key => Array.from(container.querySelectorAll('button')).find(el => el.textContent === key)
  act(() => button('discoverAi').click())
  type(container.querySelector('input'), '写作助手')
  act(() => button('aiForMe').click())
  expect(button('recTrigger')).toBeTruthy()
  act(() => button('aiByNeed').click())
  expect(fetch).not.toHaveBeenCalled()
  await act(async () => { button('searchSubmit').click() })
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ query: '写作助手' })
  expect(container.textContent).toContain('aiSearchNoModel')
  act(() => button('keywordSearch').click())
  expect(setQ).toHaveBeenLastCalledWith('写作助手')
  expect(button('searchSubmit')).toBeUndefined()
})

it('renders only effective filters, independently removable', () => {
  const clearTime = vi.fn(), clearAll = vi.fn()
  const props = { t, sortField: 'downloads', sortDir: 'desc', compatible: false, timeRange: 'all', timeLabel: 'week', onClearTime: clearTime, onClearAll: clearAll }
  render(ActiveFilters, props)
  expect(container.querySelector('button')).toBeNull()
  render(ActiveFilters, { ...props, timeRange: 'week' })
  const buttons = container.querySelectorAll('button')
  expect(buttons).toHaveLength(2)
  act(() => buttons[0].click()); expect(clearTime).toHaveBeenCalledOnce(); expect(clearAll).not.toHaveBeenCalled()
})

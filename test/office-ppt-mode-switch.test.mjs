// @vitest-environment jsdom
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import React, { act } from 'react'
import * as jsx from 'react/jsx-runtime'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it } from 'vitest'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const memoryStorage = new Map()
const memoryLocalStorage = {
  getItem: key => memoryStorage.has(key) ? memoryStorage.get(key) : null,
  setItem: (key, value) => { memoryStorage.set(String(key), String(value)) },
  removeItem: key => { memoryStorage.delete(String(key)) },
  clear: () => memoryStorage.clear(),
}
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: memoryLocalStorage })
Object.defineProperty(window, 'localStorage', { configurable: true, value: memoryLocalStorage })
const officeSource = await readFile(resolve('packages/dsh-desktop-office/client.js'), 'utf8')
const manager = await readFile(resolve('packages/ppt-runtime/client/personal-template-manager.js'), 'utf8')
const pptSource = (await readFile(resolve('packages/ppt-runtime/adapter/lib/client.js'), 'utf8')).replace('/* PERSONAL_TEMPLATE_MANAGER */', manager)
let root, container, disposers = []
const storage = () => globalThis.localStorage
afterEach(async () => {
  if (root) await act(async () => root.unmount())
  for (const dispose of disposers.reverse()) dispose?.()
  disposers = []; container?.remove(); document.querySelectorAll('style[data-plugin-css]').forEach(node => node.remove())
  storage()?.removeItem?.('dsh-desktop-office-cluster')
  storage()?.removeItem?.('dsh-office-cluster')
  delete window.__dshDesktopOfficeCluster
})

async function fixture(bound = true, { blank = true, keepPreference = false } = {}) {
  if (!keepPreference) {
    storage()?.removeItem?.('dsh-desktop-office-cluster')
    storage()?.removeItem?.('dsh-office-cluster')
  }
  const sessionId = bound ? 'session-a' : undefined
  let catalogueRequests = 0, releaseCatalogue
  const cataloguePending = new Promise(yes => { releaseCatalogue = yes })
  disposers.push(releaseCatalogue)
  const office = [{ id: 'excel-example', title: 'Excel example', mode: 'excel', revision: 'a'.repeat(24), pages: 1, pageAspectRatios: [1.6], thumbnail: 'data:image/png;base64,iVBORw0KGgo=' }]
  const ppt = [{ id: 'ppt-example', name: 'PPT example', category: 'business', palette: { background: 'FFFFFF', surface: 'F4F4F4', text: '242424', muted: '666666', accent: '3888FF', secondary: 'E7E7E9' } }]
  const seats = [], dictionaries = new Map()
  let documentMode = bound ? 'excel' : null, presentationMode = null, officeCluster = null, acknowledge, rejectMode, rejectCluster = false
  const pending = new Promise((yes, no) => { acknowledge = yes; rejectMode = no })
  const connection = { rpc: { async call(route, endpoint, payload) {
    if (route === '/api') {
      if (payload.endpoint === 'mode') {
        documentMode = payload.mode; presentationMode = null; officeCluster = 'expanded'
      } else if (payload.endpoint === 'cluster') {
        if (rejectCluster) throw new Error('Office cluster update failed')
        officeCluster = payload.phase === 'folded' ? 'folded' : 'expanded'
        if (officeCluster === 'folded') { documentMode = null; presentationMode = null }
      }
      return { ok: true, value: { mode: documentMode, presentationMode, officeCluster, selectedTemplateId: null, templates: office } }
    }
    if (endpoint === 'template/catalog' && ++catalogueRequests > 1) await cataloguePending
    if (endpoint === 'presentation/mode') {
      // Host commits before its acknowledgement arrives; another choice may follow.
      presentationMode = payload.mode; documentMode = null
      if (payload.mode === 'ppt') officeCluster = 'expanded'
      await pending
    }
    return { ok: true, value: { status: 'ok', data: { templates: ppt, presentationMode, documentMode, officeCluster, selectedTemplateId: null } } }
  } } }
  const ctx = {
    get: () => connection,
    effect(run) { disposers.push(run()) }, on() {},
    locale: { register(ns, values) { dictionaries.set(ns, values); return () => {} } },
    slots: { inject(_seat, run) { run() }, register(meta, component) { seats.push({ meta, component, props: meta.inject(sessionId) }) } }
  }
  for (const source of [officeSource, pptSource]) {
    let plugin
    window.__ModuleLoader__ = { load({ factory }) { plugin = factory(name => name === 'react' ? React : name === 'react/jsx-runtime' ? jsx : {}) } }
    new Function(source)(); plugin.apply(ctx)
  }
  container = document.createElement('div'); document.body.append(container); root = createRoot(container)
  const renderSeats = name => seats.filter(({ meta }) => meta.name === name).sort((a, b) => a.meta.order - b.meta.order).map(({ meta, component, props }) => React.createElement(component, {
    ...props,
    key: meta.name + meta.id,
    sessionId,
    // Match the real session-scoped seat: blank comes from useSession, not a session prop.
    useSession: selector => selector({ blank }),
    t: key => dictionaries.get(meta.locale)?.zh[key] ?? key
  }))
  await act(async () => root.render(React.createElement(React.Fragment, null,
    React.createElement('div', { 'data-mode-actions': '' }, renderSeats('conversation.hero.options')),
    ...renderSeats('conversation.hero.dock'))))
  const officeStore = seats.find(({ meta }) => meta.id === 'desktop-office').props.store
  const history = []; disposers.push(officeStore.subscribe(sessionId, () => history.push(officeStore.snapshot(sessionId).mode)))
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
  return {
    history,
    officeCluster: () => officeCluster,
    rejectCluster(next = true) { rejectCluster = next },
    async click(label) { await act(async () => [...container.querySelectorAll('button')].find(b => b.textContent === label).click()) },
    async finish(error) { await act(async () => error ? rejectMode(new Error(error)) : acknowledge()) },
    panels() { return { office: container.querySelector('[data-office-dock]')?.dataset.officeDock ?? null, ppt: !!container.querySelector('[data-office-ppt-template-panel]') } }
  }
}

function modeLabels(root = container) {
  return [...root.querySelector('[data-mode-actions]').querySelectorAll('button')].flatMap(button => {
    if (button.dataset.officeFoldIndex != null && button.dataset.officeClusterPhase === 'folded') return []
    if (button.dataset.officeCluster) {
      const active = button.querySelector('.dso-cluster-label[data-active="true"]')
      if (active?.classList.contains('dso-cluster-icons')) {
        return [[...active.querySelectorAll('.dso-cluster-mini')].map(node => node.dataset.kind).join('+')]
      }
      return [active?.textContent ?? button.textContent]
    }
    return [button.textContent]
  })
}

it('places PPT, Word and Excel as direct siblings in the shared spacing container', async () => {
  await fixture()
  const cluster = container.querySelector('[data-mode-actions]')
  const buttons = [...cluster.querySelectorAll('button')]
  expect(modeLabels()).toEqual(['PPT', 'Word', 'Excel', '>'])
  expect(buttons.filter(button => !button.dataset.officeCluster).every(button => button.parentElement === cluster)).toBe(true)
  const toggle = cluster.querySelector('[data-office-cluster="collapse"]')
  expect(toggle?.getAttribute('aria-label')).toBe('收起 Word、Excel 和 PPT')
  expect(toggle?.getAttribute('aria-describedby')).toBeTruthy()
  expect(cluster.querySelector(`#${toggle.getAttribute('aria-describedby')}`)?.textContent).toBe('收起 Word、Excel 和 PPT')
})

it('folds Word, Excel and PPT into an Office button, then expands and enables them', async () => {
  const f = await fixture()
  expect(f.panels()).toEqual({ office: 'excel', ppt: false })
  const toggle = container.querySelector('[data-office-cluster="collapse"]')
  await act(async () => toggle.click())
  // act() may flush the fold timer, so accept folding or folded.
  expect(['folding', 'folded']).toContain(container.querySelector('[data-office-mode="word"]')?.dataset.officeClusterPhase)
  expect(container.querySelector('[data-desktop-ppt]')?.dataset.officeFoldIndex).toBe('0')
  expect(toggle.dataset.officeCluster).toBe('expand')
  expect(toggle.querySelector('.dso-cluster-icons')?.dataset.active).toBe('true')
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 500)) })
  expect(modeLabels()).toEqual(['ppt+word+excel'])
  expect(toggle.getAttribute('aria-label')).toBe('展开并启用 Office')
  expect([...toggle.querySelectorAll('.dso-cluster-mini')].map(node => node.textContent)).toEqual(['P', 'W', 'X'])
  expect(container.querySelector('[data-desktop-ppt]')?.dataset.officeClusterPhase).toBe('folded')
  expect(container.querySelector('[data-office-mode="word"]')?.dataset.officeClusterPhase).toBe('folded')
  expect(f.panels()).toEqual({ office: null, ppt: false })
  await act(async () => toggle.click())
  expect(container.querySelector('[data-office-mode="excel"]')?.dataset.officeClusterPhase).toBe('expanding')
  expect(toggle.dataset.officeCluster).toBe('collapse')
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 500)) })
  expect(modeLabels()).toEqual(['PPT', 'Word', 'Excel', '>'])
  expect(container.querySelector('[data-office-mode="excel"]')?.disabled).toBe(false)
})

it('replaces Excel with PPT once the Host confirms the new mode', async () => {
  const f = await fixture()
  expect(f.panels()).toEqual({ office: 'excel', ppt: false })
  await f.click('PPT')
  expect(f.panels()).toEqual({ office: 'excel', ppt: false })
  await f.finish()
  expect(f.panels()).toEqual({ office: null, ppt: true })
})

it('keeps PPT clickable after folding clears an active PPT mode request', async () => {
  const f = await fixture()
  await f.click('PPT')
  await f.finish()
  expect(f.panels()).toEqual({ office: null, ppt: true })
  expect(window.__dshDesktopOfficeCluster?.version).toBe(1)
  const toggle = container.querySelector('[data-office-cluster="collapse"]')
  await act(async () => toggle.click())
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 500)) })
  expect(window.__dshDesktopOfficeCluster.getPhase('session-a')).toBe('folded')
  await act(async () => toggle.click())
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 500)) })
  const ppt = container.querySelector('[data-desktop-ppt]')
  expect(ppt?.disabled).toBe(false)
  expect(ppt?.dataset.officeClusterPhase).toBe('expanded')
  await f.click('PPT')
  expect(f.panels()).toEqual({ office: null, ppt: true })
})

it('keeps Office expanded when persisting the folded cluster fails', async () => {
  const f = await fixture()
  expect(f.panels()).toEqual({ office: 'excel', ppt: false })
  f.rejectCluster(true)
  const toggle = container.querySelector('[data-office-cluster="collapse"]')
  await act(async () => toggle.click())
  expect(window.__dshDesktopOfficeCluster.getPhase('session-a')).toBe('expanded')
  expect(container.querySelector('[data-office-mode="excel"]')?.dataset.officeClusterPhase).toBe('expanded')
  expect(f.officeCluster() ?? 'expanded').toBe('expanded')
  expect(f.panels()).toEqual({ office: 'excel', ppt: false })
})

it('lets a new blank session inherit the last fold preference', async () => {
  memoryStorage.set('dsh-desktop-office-cluster', 'folded')
  const f = await fixture(true, { blank: true, keepPreference: true })
  expect(f.officeCluster()).toBe('folded')
  expect(window.__dshDesktopOfficeCluster.getPhase('session-a')).toBe('folded')
  expect(f.panels()).toEqual({ office: null, ppt: false })
})

it('treats a removed Office cluster API as expanded for PPT', async () => {
  await fixture()
  const toggle = container.querySelector('[data-office-cluster="collapse"]')
  await act(async () => toggle.click())
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 500)) })
  expect(container.querySelector('[data-desktop-ppt]')?.dataset.officeClusterPhase).toBe('folded')
  await act(async () => {
    delete window.__dshDesktopOfficeCluster
    window.dispatchEvent(new CustomEvent('dsh-desktop-office-cluster-ready', { detail: { version: 1 } }))
  })
  expect(window.__dshDesktopOfficeCluster).toBeUndefined()
  expect(container.querySelector('[data-desktop-ppt]')?.dataset.officeClusterPhase).toBe('expanded')
  expect(container.querySelector('[data-desktop-ppt]')?.disabled).toBe(false)
})

it('preserves the current panel and displays an error when PPT switching fails', async () => {
  const f = await fixture(); await f.click('PPT'); await f.finish('Mode switch failed')
  expect(f.panels()).toEqual({ office: 'excel', ppt: false })
  expect(container.querySelector('[role=alert]')?.textContent).toContain('Mode switch failed')
})

it('keeps a newer Word choice when an older PPT acknowledgement arrives', async () => {
  const f = await fixture(); await f.click('PPT'); await f.click('Word')
  expect(f.panels()).toEqual({ office: 'word', ppt: false })
  f.history.length = 0
  await f.finish()
  expect(f.history.every(mode => mode === 'word')).toBe(true)
  expect(f.panels()).toEqual({ office: 'word', ppt: false })
})

it('keeps preloaded PPT examples when switching from unbound Excel', async () => {
  const f = await fixture(false)
  await f.click('Excel')
  await f.click('PPT')
  expect(f.panels()).toEqual({ office: null, ppt: true })
  expect(container.textContent).toContain('PPT example')
})

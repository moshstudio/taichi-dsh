// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { SearchInput } from '../packages/taichi-dshmarket/src/client/SearchInput.tsx'

vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => ({
  Input: ({ className, value, onChange, onBlur, onKeyDown }) => React.createElement('span', { className },
    React.createElement('input', { value, onChange, onBlur, onKeyDown })),
  Tooltip: ({ children }) => children,
  Switch: ({ label }) => React.createElement('button', { role: 'switch', 'aria-label': label }),
  Button: ({ children, disabled, onClick, title, onMouseDown, type, ...rest }) => React.createElement('button', {
    type, disabled, onClick, title, onMouseDown, ...rest,
  }, children),
}))

afterEach(() => vi.unstubAllGlobals())

const t = key => ({
  aiFindButton: '搜索',
  aiAskTitle: '按搜索框里的文字过滤当前列表。',
  clearSearch: 'clearSearch',
})[key] ?? key

function render(props) {
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  act(() => root.render(React.createElement(SearchInput, { t, ...props })))
  return {
    container,
    cleanup() {
      act(() => root.unmount())
      container.remove()
    },
  }
}

function typeInto(input, text) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  act(() => {
    set?.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function searchButton(container) {
  return [...container.querySelectorAll('button')].find(button => button.textContent === '搜索')
}

it('does not mount an AI switch on the search field', () => {
  const view = render({ value: 'plugin', onCommit: vi.fn() })
  try {
    expect(view.container.querySelector('[role="switch"]')).toBeNull()
    expect(searchButton(view.container)).toBeTruthy()
  } finally {
    view.cleanup()
  }
})

it('does not search while typing or on blur, and submits on the button or Enter', () => {
  vi.useFakeTimers()
  const onCommit = vi.fn()
  const view = render({ value: '', onCommit })
  try {
    const input = view.container.querySelector('input')
    const button = searchButton(view.container)
    expect(button.disabled).toBe(true)
    expect(button.title).toBe('按搜索框里的文字过滤当前列表。')
    expect(button.getAttribute('data-state')).toBe('idle')

    typeInto(input, '通知插件')
    act(() => input.blur())
    act(() => { vi.advanceTimersByTime(1000) })
    expect(onCommit).not.toHaveBeenCalled()
    expect(button.disabled).toBe(false)

    act(() => {
      button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
      button.click()
    })
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('通知插件')

    onCommit.mockClear()
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('通知插件')
  } finally {
    view.cleanup()
    vi.useRealTimers()
  }
})

it('commits an empty query as soon as the draft is cleared', () => {
  const onCommit = vi.fn()
  const view = render({ value: '通知插件', onCommit })
  try {
    const input = view.container.querySelector('input')
    const button = searchButton(view.container)
    expect(button.getAttribute('data-state')).toBe('done')
    typeInto(input, '')
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('')
    expect(view.container.querySelector('button[aria-label="clearSearch"]')).toBeNull()
  } finally {
    view.cleanup()
  }
})

it('clears the draft and the committed query from the clear button', () => {
  const onCommit = vi.fn()
  const view = render({ value: '通知插件', onCommit })
  try {
    const input = view.container.querySelector('input')
    const clear = view.container.querySelector('button[aria-label="clearSearch"]')
    expect(input.parentElement.parentElement.contains(clear)).toBe(true)
    expect(input.parentElement.parentElement.contains(searchButton(view.container))).toBe(false)
    act(() => clear.click())
    expect(input.value).toBe('')
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('')
    expect(document.activeElement).toBe(input)
  } finally {
    view.cleanup()
  }
})

import { afterEach, describe, expect, it, vi } from 'vitest'
import { requestDesktopMarketRestart } from '../packages/taichi-dshmarket/src/client/market-helpers.ts'

describe('requestDesktopMarketRestart', () => {
  const originalWindow = globalThis.window

  afterEach(() => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: originalWindow,
    })
  })

  it('publishes the shared Desktop market restart event', () => {
    const events: Array<{ type: string, detail?: { source?: string, restartRequired?: boolean } }> = []
    class FakeCustomEvent {
      type: string
      detail?: { source?: string, restartRequired?: boolean }
      constructor(type: string, init?: { detail?: { source?: string, restartRequired?: boolean } }) {
        this.type = type
        this.detail = init?.detail
      }
    }
    const dispatchEvent = vi.fn((event: { type: string, detail?: { source?: string, restartRequired?: boolean } }) => {
      events.push(event)
      return true
    })
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { CustomEvent: FakeCustomEvent, dispatchEvent },
    })

    requestDesktopMarketRestart()

    expect(events).toEqual([{
      type: 'dsh-desktop-restart-required',
      detail: { source: 'market', restartRequired: true },
    }])
  })

  it('swallows a missing window dispatch so a durable toggle is not undone', () => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        CustomEvent: class {
          constructor() { throw new Error('no browser event surface') }
        },
        dispatchEvent: () => {
          throw new Error('dispatch failed')
        },
      },
    })

    expect(() => requestDesktopMarketRestart()).not.toThrow()
  })
})

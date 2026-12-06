import { describe, expect, it } from 'vitest'
import { canSubmitInstall, resolveInstallPrimary } from '../packages/taichi-dshmarket/src/client/install-primary'
import { clearSettled, type OperationRecord } from '../packages/taichi-dshmarket/src/client/operations'

function record(partial: Partial<OperationRecord> & Pick<OperationRecord, 'state'>): OperationRecord {
  return {
    id: partial.id ?? 'op-1',
    kind: partial.kind ?? 'install',
    name: partial.name ?? 'demo',
    url: partial.url ?? 'https://example.com/demo',
    state: partial.state,
    ...partial,
  }
}

describe('resolveInstallPrimary', () => {
  it('lets B open confirm while A is installing, but blocks submit', () => {
    const primary = resolveInstallPrimary({
      installed: false,
      doneOrHot: false,
      url: 'https://b',
      busyUrl: 'https://a',
      envReady: true,
      record: null,
    })
    expect(primary).toEqual({ action: 'confirm', blockedByOther: true, envBlocked: false })
    expect(canSubmitInstall(primary)).toBe(false)
  })

  it('routes queued and pending decisions back to the original task', () => {
    expect(resolveInstallPrimary({
      installed: false,
      doneOrHot: false,
      url: 'https://q',
      busyUrl: null,
      envReady: true,
      record: record({ state: 'queued', url: 'https://q' }),
    }).action).toBe('open-task')
    expect(resolveInstallPrimary({
      installed: false,
      doneOrHot: false,
      url: 'https://i',
      busyUrl: null,
      envReady: true,
      record: record({ state: 'input', url: 'https://i' }),
    })).toEqual({ action: 'open-task', reason: 'blocked' })
  })

  it('allows a fresh confirm when nothing else is busy', () => {
    const primary = resolveInstallPrimary({
      installed: false,
      doneOrHot: false,
      url: 'https://c',
      busyUrl: null,
      envReady: true,
      record: null,
    })
    expect(canSubmitInstall(primary)).toBe(true)
  })
})

describe('clearSettled keeps pending decisions', () => {
  it('does not drop input rows when clearing finished work', () => {
    const list = [
      record({ id: '1', state: 'done' }),
      record({ id: '2', state: 'input' }),
      record({ id: '3', state: 'failed' }),
      record({ id: '4', state: 'queued' }),
    ]
    expect(clearSettled(list).map(entry => entry.id)).toEqual(['2', '4'])
  })
})

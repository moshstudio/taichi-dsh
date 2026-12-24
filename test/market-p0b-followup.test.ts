import { describe, expect, it } from 'vitest'
import { installedStatusKind, showEnabledLabel } from '../packages/taichi-dshmarket/src/client/installed-status'
import { summarize, clearSettled, needsUser, type OperationRecord } from '../packages/taichi-dshmarket/src/client/operations'

const record = (id: string, state: OperationRecord['state']): OperationRecord => ({
  id,
  kind: 'install',
  name: `plugin-${id}`,
  state,
})

describe('market P0-B follow-up', () => {
  it('keeps enabled-but-restart and failed states distinct from user intent', () => {
    const restart = installedStatusKind({ disabled: false, checkFailed: false, activation: 'restart' })
    const failed = installedStatusKind({ disabled: false, checkFailed: false, activation: 'broken' })
    expect(showEnabledLabel(restart)).toBe(true)
    expect(restart).toBe('restart')
    expect(failed).toBe('broken')
    expect(showEnabledLabel(failed)).toBe(false)
  })

  it('surfaces user decisions in attention counts and never clears them as settled', () => {
    const pending = record('decision', 'input')
    const records = [record('done', 'done'), record('running', 'running'), pending]
    expect(needsUser(pending)).toBe(true)
    expect(summarize(records)).toMatchObject({ attention: 1, running: 1, settled: 1 })
    expect(clearSettled(records)).toEqual([record('running', 'running'), pending])
  })
})

import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'

const script = 'scripts/release/trigger-unsigned.mjs'

describe('trigger-unsigned', () => {
  it('dry-runs an explicit unsigned workflow_dispatch', () => {
    const output = execFileSync(process.execPath, [script, '0.14.0', '--dry-run'], {
      encoding: 'utf8',
    })
    expect(output).toContain('Unsigned release 0.14.0 on main (checks=standard)')
    expect(output).toContain('mode=unsigned')
    expect(output).toContain('target=all')
    expect(output).toContain('version=0.14.0')
  })

  it('rejects a v-prefixed version', () => {
    expect(() => execFileSync(process.execPath, [script, 'v0.14.0', '--dry-run'], {
      encoding: 'utf8',
    })).toThrow(/non-v SemVer/)
  })

  it('auto-bumps from known versions when none is passed', () => {
    const output = execFileSync(process.execPath, [script, '--dry-run'], {
      encoding: 'utf8',
    })
    expect(output).toMatch(/Unsigned release \d+\.\d+\.\d+ on main/)
    expect(output).toContain('mode=unsigned')
  })
})

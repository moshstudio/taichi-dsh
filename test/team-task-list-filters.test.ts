import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { normalizeTeamTaskListFilters as normalizeLib } from '@deepseek-ai/dsh-tool-agent-team'
import { normalizeTeamTaskListFilters as normalizeSrc } from '@deepseek-ai/dsh-tool-agent-team/src/index.ts'
import { patchPath } from './patch-path'

const normalizers = [
  ['src', normalizeSrc],
  ['lib', normalizeLib],
] as const

describe('team_task_list placeholder filters', () => {
  it.each(normalizers)('%s drops a blank owner and a placeholder unowned:false', (_label, normalize) => {
    expect(normalize({ owner: '', unowned: false })).toEqual({})
    expect(normalize({ owner: '  ', unowned: false })).toEqual({})
    expect(normalize({ owner: 'unreal', unowned: false })).toEqual({ owner: 'unreal' })
    expect(normalize({ owner: ' rules ', unowned: false })).toEqual({ owner: ' rules ' })
    expect(normalize({ owner: '', unowned: true })).toEqual({ unowned: true })
    expect(normalize({ unowned: false })).toEqual({ unowned: false })
    expect(normalize({})).toEqual({})
    expect(normalize({ owner: 'rules' })).toEqual({ owner: 'rules' })
  })

  it.each(normalizers)('%s still rejects a real owner combined with unowned:true', (_label, normalize) => {
    expect(() => normalize({ owner: 'rules', unowned: true })).toThrow(
      'owner and unowned filters cannot be combined; omit one property',
    )
  })

  it('keeps the filter collapse in the agent-team patch', async () => {
    const patch = await readFile(patchPath('@deepseek-ai/dsh-tool-agent-team'), 'utf8')
    expect(patch).toContain('normalizeTeamTaskListFilters')
    expect(patch).toContain('placeholder beside an owner key')
  })
})

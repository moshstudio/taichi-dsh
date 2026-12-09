import { describe, expect, it } from 'vitest'
import { ReasoningEffortId } from '@deepseek-ai/dsh-llm/brand'
import {
  hasDelegationModelRequest,
  normalizeDelegationModelRequest,
  requestedAgentOptions,
} from '@deepseek-ai/dsh-tool-subagent/src/model-selection.ts'
import { patchPath } from './patch-path'
import { readFile } from 'node:fs/promises'

describe('subagent empty route fields', () => {
  it('collapses blank tool strings so parent route inheritance can run', () => {
    expect(normalizeDelegationModelRequest({
      provider: '',
      model: '',
      reasoning_effort: '',
    })).toEqual({
      provider: undefined,
      model: undefined,
      reasoning_effort: undefined,
    })
    expect(hasDelegationModelRequest({
      provider: '',
      model: '',
      reasoning_effort: '',
    })).toBe(false)

    const parent = {
      provider: 'taichi',
      model: 'gpt-6.2-sol',
      reasoningEffort: ReasoningEffortId('medium'),
    }
    expect(requestedAgentOptions(undefined, {
      provider: '',
      model: '',
      reasoning_effort: '',
    }, true, undefined, parent)).toBeUndefined()
  })

  it('still rejects a partial explicit selection after blank collapse', () => {
    const parent = { provider: 'taichi', model: 'gpt-6.2-sol' }
    expect(() => requestedAgentOptions(undefined, {
      provider: 'deepseek',
      model: '',
      reasoning_effort: '',
    }, true, undefined, parent)).toThrow('child LLM `provider` and `model` must be supplied together')
  })

  it('keeps the desktop patch against the installed tool-subagent package', async () => {
    const patch = await readFile(patchPath('@deepseek-ai/dsh-tool-subagent'), 'utf8')
    expect(patch).toContain('normalizeDelegationModelRequest')
    expect(patch).toContain('Blank strings are treated as omitted')
  })
})

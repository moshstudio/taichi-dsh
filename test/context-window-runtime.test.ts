import { describe, expect, it } from 'vitest'
import { resolveCompactSpec, resolveConfig, resolveTargetPolicy } from '@deepseek-ai/dsh-compaction-basic/src/config.ts'
import { DEFAULT_COMPACTION_POLICY, headroomForWindow, outputCap, policyFromConfig, windowBudget } from '../packages/dsh-taichi-context-window/budget.js'
import { applySeam, describeState, limitCall } from '../packages/dsh-taichi-context-window/limit.js'

const provider = 'alpha'
const model = 'model-a'
const minimumWindow = 131072
const presets = [131072, 262144, 524288, 1048576]

function policy() {
  return policyFromConfig(resolveConfig({}), provider, model)
}

function modelInfo(contextWindow: number, defaultMaxTokens?: number) {
  return {
    provider,
    id: model,
    name: model,
    context: { contextWindow },
    ...defaultMaxTokens === undefined ? {} : { defaultMaxTokens },
  }
}

describe('context window runtime budget', () => {
  it('uses the locked compaction defaults', () => {
    expect(policy()).toMatchObject(DEFAULT_COMPACTION_POLICY)
  })

  it('shrinks a 256000 output so a 128K window can still compact', () => {
    const resolved = resolveTargetPolicy(resolveConfig({}), { provider, model })
    const cap = outputCap(131072, 128000, policy())
    expect(cap.clamped).toBe(true)
    expect(cap.maxTokens).toBe(16384)
    const spec = resolveCompactSpec(resolved, 131072, cap.maxTokens as number)
    expect(spec.thresholdTokens).toBe(49152)
    expect(() => resolveCompactSpec(resolved, 131072, 131072 - 65536 - 1)).toThrow(/retainTokens|leaving no/u)
    const wide = outputCap(262144, 128000, policy())
    expect(wide.maxTokens).toBe(65536)
    expect(resolveCompactSpec(resolved, 262144, wide.maxTokens as number).thresholdTokens).toBe(131072)
    expect(outputCap(524288, 128000, policy()).maxTokens).toBe(128000)
    const tuned128 = { ...resolved, headroomTokens: 8192, maxTokens: 8192 }
    const tuned256 = { ...resolved, headroomTokens: 16384, maxTokens: 16384 }
    expect(headroomForWindow(131072, policy())).toBe(8192)
    expect(headroomForWindow(262144, policy())).toBe(16384)
    expect(headroomForWindow(524288, policy())).toBe(65536)
    expect(headroomForWindow(131072, { ...policy(), headroomTokens: 4096 })).toBe(4096)
    expect(windowBudget(131072, 128000, policy())).toEqual({ headroomTokens: 8192, outputTokens: 16384 })
    expect(windowBudget(262144, 128000, policy())).toEqual({ headroomTokens: 16384, outputTokens: 65536 })
    expect(windowBudget(524288, 128000, policy())).toBeUndefined()
    expect(resolveCompactSpec(tuned128, 131072, 16384).thresholdTokens).toBe(104857)
    expect(resolveCompactSpec(tuned256, 262144, 65536).thresholdTokens).toBe(180224)
    expect(resolveCompactSpec(resolved, 524288, 128000).thresholdTokens).toBe(330752)
    const decision = limitCall({
      policy: policy(),
      stored: 131072,
      minimumWindow,
      input: { contextWindow: 1048576, defaultMaxTokens: 128000 },
    })
    const applied = applySeam(modelInfo(1048576, 128000), undefined, decision)
    expect(applied.info.context?.contextWindow).toBe(131072)
    expect(applied.info.defaultMaxTokens).toBe(16384)
    expect(applied.maxTokens).toBeUndefined()
  })

  it('keeps a declared output that already fits and does not invent one', () => {
    const kept = limitCall({
      policy: policy(),
      stored: 262144,
      minimumWindow,
      input: { contextWindow: 1048576, defaultMaxTokens: 8192 },
    })
    expect(kept).toEqual({ contextWindow: 262144 })
    const undeclared = outputCap(131072, undefined, policy())
    expect(undeclared.declared).toBe(false)
    expect(undeclared.maxTokens).toBeUndefined()
    const explicit = applySeam(modelInfo(1048576, 8192), 1000, { contextWindow: 262144, maxTokens: 8192 })
    expect(explicit.maxTokens).toBe(1000)
  })

  it('follows the catalog again after the preference is cleared and does not reuse another model cap', () => {
    expect(limitCall({
      policy: policy(),
      stored: undefined,
      minimumWindow,
      input: { contextWindow: 1048576, defaultMaxTokens: 256000, requestedMaxTokens: 49152 },
    })).toBeUndefined()
    const other = limitCall({
      policy: policy(),
      stored: 131072,
      minimumWindow,
      input: { contextWindow: 1048576, defaultMaxTokens: 8192, provider: 'beta' } as { contextWindow: number; defaultMaxTokens: number },
    })
    expect(other?.contextWindow).toBe(131072)
  })

  it('keeps a saved window without exceeding a smaller catalog and disables an impossible preset', () => {
    expect(limitCall({
      policy: policy(),
      stored: 262144,
      minimumWindow,
      input: { contextWindow: 131072, defaultMaxTokens: 8192 },
    })).toBeUndefined()
    const tight = policyFromConfig({
      thresholdRatio: 0.8,
      headroomTokens: 65536,
      retainTokens: 100000,
    }, provider, model)
    const state = describeState({
      provider,
      model,
      base: 1048576,
      declaredMaxTokens: 256000,
      stored: 131072,
      minimumWindow,
      presets,
      policy: tight,
      persistent: true,
      degraded: false,
    })
    expect(state.applied).toBe(true)
    expect(state.effective).toBe(131072)
    expect(state.defaultMaxTokens).toBe(256000)
    expect(state.presets.find((item) => item.window === 131072)?.enabled).toBe(false)
    expect(state.presets.find((item) => item.window === 1048576)).toBeUndefined()
  })

  it('lets a later session limit shrink further without raising the saved window', () => {
    const saved = limitCall({
      policy: policy(),
      stored: 262144,
      minimumWindow,
      input: { contextWindow: 1048576, defaultMaxTokens: 256000 },
    })
    const first = applySeam(modelInfo(1048576, 256000), undefined, saved)
    const session = applySeam(first.info, first.maxTokens, { contextWindow: 131072, maxTokens: 4096 })
    expect(session.info.context?.contextWindow).toBe(131072)
    expect(session.info.defaultMaxTokens).toBe(4096)
    expect(session.maxTokens).toBeUndefined()
    const raised = applySeam(first.info, first.info.defaultMaxTokens, { contextWindow: 524288, maxTokens: 256000 })
    expect(raised.info.context?.contextWindow).toBe(first.info.context?.contextWindow)
    expect(raised.maxTokens).toBe(first.info.defaultMaxTokens)
  })
})

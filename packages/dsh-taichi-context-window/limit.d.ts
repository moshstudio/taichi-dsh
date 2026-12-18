import type { CompactionPolicy } from './budget.js'

export interface WindowLimitInput {
  contextWindow?: number
  defaultMaxTokens?: number
  requestedMaxTokens?: number
}

export interface WindowLimit {
  contextWindow?: number
  maxTokens?: number
}

export interface ModelWindowInfo {
  context?: { contextWindow: number }
  defaultMaxTokens?: number
}

export interface WindowPresetState {
  window: number
  enabled: boolean
  maxTokens: number | null
  clamped: boolean
  reason: string | null
}

export interface WindowState {
  ok: true
  provider: string
  model: string
  base: number | null
  stored: number | null
  effective: number | null
  applied: boolean
  maxTokens: number | null
  defaultMaxTokens: number | null
  clamped: boolean
  presets: WindowPresetState[]
  persistent: boolean
  degraded: boolean
}

export function limitCall(args: {
  policy: CompactionPolicy
  stored: number | undefined
  minimumWindow: number
  input: WindowLimitInput
}): WindowLimit | undefined

export function applySeam(
  info: ModelWindowInfo,
  requestedMaxTokens: number | undefined,
  result: WindowLimit | undefined,
): { info: ModelWindowInfo, maxTokens: number | undefined }

export function windowAccepted(
  window: number,
  declared: number | undefined,
  policy: CompactionPolicy,
): boolean

export function describeState(args: {
  provider: string
  model: string
  base: number | undefined
  declaredMaxTokens: number | undefined
  stored: number | undefined
  minimumWindow: number
  presets: readonly number[]
  policy: CompactionPolicy
  persistent: boolean
  degraded: boolean
}): WindowState

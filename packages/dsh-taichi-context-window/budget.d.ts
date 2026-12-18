export interface CompactionPolicy {
  thresholdRatio: number
  headroomTokens: number
  retainRatio?: number
  retainTokens?: number
}

export interface CompactionPolicyConfig {
  thresholdRatio?: number
  headroomTokens?: number
  retainRatio?: number
  retainTokens?: number
  modelPolicies?: readonly {
    provider?: string
    model?: string
    thresholdRatio?: number
    headroomTokens?: number
    retainRatio?: number
    retainTokens?: number
  }[]
}

export interface OutputCap {
  declared: boolean
  fits: boolean
  maxTokens: number | undefined
  clamped: boolean
}

export const DEFAULT_COMPACTION_POLICY: {
  readonly thresholdRatio: number
  readonly headroomTokens: number
  readonly retainRatio: number
}

export const PRESSURE_SLACK: number
export const MIN_OUTPUT: number

export function policyFromConfig(
  config: CompactionPolicyConfig | undefined,
  provider: string,
  model: string,
): CompactionPolicy

export function compactionFits(window: number, output: number, policy: CompactionPolicy): boolean

export function maximumFittingOutput(
  window: number,
  requested: number,
  policy: CompactionPolicy,
): number | undefined

export function outputCap(
  window: number,
  requested: number | undefined,
  policy: CompactionPolicy,
): OutputCap

export function headroomForWindow(window: number, policy: CompactionPolicy): number | undefined

export function windowBudget(
  window: number,
  declared: number | undefined,
  policy: CompactionPolicy,
): { headroomTokens: number, outputTokens?: number } | undefined

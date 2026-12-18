/**
 * Output cap that still leaves compaction-basic a real message and summary budget.
 *
 * The locked policy is `threshold = floor(min(W × thresholdRatio, W − O − headroom))`
 * and `retain < threshold`, with retain either explicit or `floor((W − O) × retainRatio)`.
 * Sitting on `W − headroom − 1` leaves a one-token trigger, so a fit also keeps
 * {@link PRESSURE_SLACK} tokens between the retained tail and the trigger.
 */

/** Defaults from `@deepseek-ai/dsh-compaction-basic` when that service is absent. */
export const DEFAULT_COMPACTION_POLICY = Object.freeze({
  thresholdRatio: 0.8,
  headroomTokens: 65536,
  retainRatio: 0.16,
})

/** Tokens that must remain between the retained tail and the compaction trigger. */
export const PRESSURE_SLACK = 4096

/** Smallest output reservation worth offering once a model declares one. */
export const MIN_OUTPUT = 256

/** Smallest completion to keep once a short window cannot reach the target threshold. */
export const OUTPUT_FLOOR = 8192

/** Preferred trigger, as a fraction of the selected window. */
export const TARGET_WINDOW_RATIO = 0.5

/**
 * Headroom used only while that exact window is selected.
 * 128K keeps 8192 and 256K keeps twice that. Anything else, including 512K
 * and the model catalog, stays on the official reservation. The tokens this
 * frees raise the compaction trigger; they are not given back to max output.
 */
const SHORT_WINDOW_HEADROOM = new Map([
  [131072, 8192],
  [262144, 16384],
])

/**
 * Completion cap for a selected short window. 128K keeps 16384; its 8192
 * headroom is unchanged, and the extra output stays inside the 80% trigger.
 */
const SHORT_WINDOW_OUTPUT = new Map([
  [131072, 16384],
])

/**
 * @param {number} window
 * @param {number} output
 * @param {{ thresholdRatio: number, headroomTokens: number }} policy
 */
export function thresholdTokens(window, output, policy) {
  const message = window - output
  if (message <= 0) return 0
  const pressure = message - policy.headroomTokens
  if (pressure <= 0) return 0
  return Math.floor(Math.min(window * policy.thresholdRatio, pressure))
}

/**
 * Largest output at or below `requested` whose trigger is still at least half the window.
 * @param {number} window
 * @param {number} requested
 * @param {number} target
 * @param {{ thresholdRatio: number, headroomTokens: number, retainRatio?: number, retainTokens?: number }} policy
 */
function maximumOutputMeetingTarget(window, requested, target, policy) {
  if (!compactionFits(window, MIN_OUTPUT, policy)) return undefined
  let low = MIN_OUTPUT
  let high = requested
  let best
  while (low <= high) {
    const mid = Math.floor((low + high) / 2)
    if (compactionFits(window, mid, policy) && thresholdTokens(window, mid, policy) >= target) {
      best = mid
      low = mid + 1
    } else {
      high = mid - 1
    }
  }
  return best
}

/**
 * Keep declared output when the trigger is already at least half the window.
 * Otherwise lower output until that trigger is reached. A 128K window cannot
 * get there while the official 65536 headroom stays, so the floor output is
 * what pushes the trigger as late as that headroom allows.
 * @param {number} window
 * @param {number} requested
 * @param {{ thresholdRatio: number, headroomTokens: number, retainRatio?: number, retainTokens?: number }} policy
 */
function outputForLateCompaction(window, requested, policy) {
  const target = Math.floor(window * TARGET_WINDOW_RATIO)
  if (thresholdTokens(window, requested, policy) >= target && compactionFits(window, requested, policy)) {
    return requested
  }
  const meeting = maximumOutputMeetingTarget(window, Math.max(requested, MIN_OUTPUT), target, policy)
  if (meeting !== undefined) return Math.min(meeting, requested)
  const preferred = SHORT_WINDOW_OUTPUT.get(window)
  const floor = Math.min(Number.isInteger(preferred) ? preferred : OUTPUT_FLOOR, requested)
  if (compactionFits(window, floor, policy)) return floor
  return maximumFittingOutput(window, requested, policy)
}

/**
 * @param {number} value
 * @param {number} fallback
 */
function numberOr(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/**
 * Merge one exact provider/model override over compaction defaults.
 * The shape matches the resolved `compaction-basic` service config.
 * @param {Record<string, unknown> | undefined} config
 * @param {string} provider
 * @param {string} model
 */
export function policyFromConfig(config, provider, model) {
  const defaults = DEFAULT_COMPACTION_POLICY
  if (config === undefined || config === null || typeof config !== 'object') return defaults
  const policies = Array.isArray(config.modelPolicies) ? config.modelPolicies : []
  const override = policies.find((item) => (
    item !== null && typeof item === 'object'
    && item.provider === provider
    && item.model === model
  ))
  const source = override !== undefined && typeof override === 'object' ? override : {}
  const retainTokens = numberOr(source.retainTokens, config.retainTokens)
  const shared = {
    thresholdRatio: numberOr(source.thresholdRatio ?? config.thresholdRatio, defaults.thresholdRatio),
    headroomTokens: numberOr(source.headroomTokens ?? config.headroomTokens, defaults.headroomTokens),
  }
  if (Number.isInteger(retainTokens) && retainTokens >= 0) return { ...shared, retainTokens }
  return {
    ...shared,
    retainRatio: numberOr(source.retainRatio ?? config.retainRatio, defaults.retainRatio),
  }
}

/**
 * @param {number} window
 * @param {number} output
 * @param {{ thresholdRatio: number, headroomTokens: number, retainRatio?: number, retainTokens?: number }} policy
 */
export function compactionFits(window, output, policy) {
  if (!Number.isInteger(window) || window <= 0) return false
  if (!Number.isInteger(output) || output < 0) return false
  const message = window - output
  if (message <= 0) return false
  const pressure = message - policy.headroomTokens
  if (pressure <= PRESSURE_SLACK) return false
  const threshold = Math.floor(Math.min(window * policy.thresholdRatio, pressure))
  const retain = policy.retainTokens !== undefined
    ? policy.retainTokens
    : Math.floor(message * numberOr(policy.retainRatio, DEFAULT_COMPACTION_POLICY.retainRatio))
  if (!Number.isInteger(retain) || retain < 0) return false
  return threshold - retain >= PRESSURE_SLACK
}

/**
 * Largest declared output that still fits, never above `requested`.
 * @param {number} window
 * @param {number} requested
 * @param {{ thresholdRatio: number, headroomTokens: number, retainRatio?: number, retainTokens?: number }} policy
 */
export function maximumFittingOutput(window, requested, policy) {
  if (!compactionFits(window, MIN_OUTPUT, policy)) return undefined
  let low = MIN_OUTPUT
  let high = requested
  let best = MIN_OUTPUT
  while (low <= high) {
    const mid = Math.floor((low + high) / 2)
    if (compactionFits(window, mid, policy)) {
      best = mid
      low = mid + 1
    } else {
      high = mid - 1
    }
  }
  return best
}

/**
 * Official headroom, or the smaller reservation for a selected 128K or 256K window.
 * A configured headroom that is already below the short-window value is kept.
 * @param {number} window
 * @param {{ headroomTokens: number }} policy
 */
export function headroomForWindow(window, policy) {
  const official = policy.headroomTokens
  if (!Number.isInteger(window) || window <= 0) return undefined
  if (!Number.isInteger(official) || official < 0) return undefined
  const tuned = SHORT_WINDOW_HEADROOM.get(window)
  if (!Number.isInteger(tuned)) return official
  return Math.min(official, tuned)
}

/**
 * Budget compaction should use for one already-selected window.
 * Absent when this window does not shrink the official headroom.
 * `outputTokens` is the completion cap already chosen against the official
 * headroom, so a stale larger request cap can be lowered without raising output.
 * @param {number} window
 * @param {number | undefined} declared
 * @param {{ thresholdRatio: number, headroomTokens: number, retainRatio?: number, retainTokens?: number }} policy
 */
export function windowBudget(window, declared, policy) {
  const official = policy.headroomTokens
  const headroomTokens = headroomForWindow(window, policy)
  if (headroomTokens === undefined || !Number.isInteger(official) || headroomTokens >= official) return undefined
  const cap = Number.isInteger(declared) && declared > 0 ? outputCap(window, declared, policy) : undefined
  return {
    headroomTokens,
    ...cap?.maxTokens === undefined ? {} : { outputTokens: cap.maxTokens },
  }
}

/**
 * Keep a model's declared output when it fits. Never invent a cap the model did not declare.
 * @param {number} window
 * @param {number | undefined} requested
 * @param {{ thresholdRatio: number, headroomTokens: number, retainRatio?: number, retainTokens?: number }} policy
 */
export function outputCap(window, requested, policy) {
  const declared = Number.isInteger(requested) && requested > 0
  if (!declared) {
    return { declared: false, fits: compactionFits(window, 0, policy), maxTokens: undefined, clamped: false }
  }
  const maxTokens = outputForLateCompaction(window, requested, policy)
  if (maxTokens === undefined) {
    return { declared: true, fits: false, maxTokens: undefined, clamped: false }
  }
  return {
    declared: true,
    fits: true,
    maxTokens,
    clamped: maxTokens < requested,
  }
}

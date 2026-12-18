/**
 * Pure model-window decision shared by the host seam and the settings API.
 * A stored window is a Profile preference for one provider id plus model id.
 * It never grows past the catalog window, and an equal value is the catalog default.
 */

import { compactionFits, outputCap } from './budget.js'

/**
 * @param {unknown} value
 * @returns {value is number}
 */
function positiveInteger(value) {
  return Number.isInteger(value) && value > 0
}

/**
 * @param {{
 *   policy: { thresholdRatio: number, headroomTokens: number, retainRatio?: number, retainTokens?: number },
 *   stored: number | undefined,
 *   minimumWindow: number,
 *   input: { contextWindow?: number, defaultMaxTokens?: number, requestedMaxTokens?: number },
 * }} args
 * @returns {{ contextWindow: number, maxTokens?: number } | undefined}
 */
export function limitCall(args) {
  const base = args.input.contextWindow
  if (!positiveInteger(base)) return undefined
  if (!positiveInteger(args.stored) || args.stored < args.minimumWindow) return undefined
  const effective = Math.min(args.stored, base)
  const declared = positiveInteger(args.input.requestedMaxTokens)
    ? args.input.requestedMaxTokens
    : args.input.defaultMaxTokens
  const cap = outputCap(effective, positiveInteger(declared) ? declared : undefined, args.policy)
  /** @type {{ contextWindow?: number, maxTokens?: number }} */
  const result = {}
  if (effective < base) result.contextWindow = effective
  if (cap.declared && cap.maxTokens !== undefined) {
    const lowersDefault = positiveInteger(args.input.defaultMaxTokens) && cap.maxTokens < args.input.defaultMaxTokens
    const lowersRequest = positiveInteger(args.input.requestedMaxTokens) && cap.maxTokens < args.input.requestedMaxTokens
    if (lowersDefault || lowersRequest) result.maxTokens = cap.maxTokens
  }
  if (result.contextWindow === undefined && result.maxTokens === undefined) return undefined
  return result
}

/**
 * Apply one seam result without raising a window or an output cap.
 * Mirrors the check inside the `@deepseek-ai/dsh-llm` context-window seam.
 * @param {{ context?: { contextWindow: number }, defaultMaxTokens?: number }} info
 * @param {number | undefined} requestedMaxTokens
 * @param {{ contextWindow?: number, maxTokens?: number } | undefined} result
 */
export function applySeam(info, requestedMaxTokens, result) {
  if (result === undefined || result === null || typeof result !== 'object') {
    return { info, maxTokens: requestedMaxTokens }
  }
  let next = info
  const window = result.contextWindow
  const base = info.context?.contextWindow
  if (positiveInteger(window) && positiveInteger(base) && window < base) {
    next = { ...info, context: { ...info.context, contextWindow: window } }
  }
  let maxTokens = requestedMaxTokens
  const cap = result.maxTokens
  if (positiveInteger(cap)) {
    if (positiveInteger(next.defaultMaxTokens) && cap < next.defaultMaxTokens) {
      next = { ...next, defaultMaxTokens: cap }
    }
    if (positiveInteger(maxTokens) && maxTokens > cap) maxTokens = cap
  }
  return { info: next, maxTokens }
}

/**
 * @param {number} window
 * @param {number | undefined} declared
 * @param {{ thresholdRatio: number, headroomTokens: number, retainRatio?: number, retainTokens?: number }} policy
 */
export function windowAccepted(window, declared, policy) {
  const cap = outputCap(window, positiveInteger(declared) ? declared : undefined, policy)
  if (cap.declared) return cap.fits
  return compactionFits(window, 0, policy)
}

/**
 * @param {{
 *   provider: string,
 *   model: string,
 *   base: number | undefined,
 *   declaredMaxTokens: number | undefined,
 *   stored: number | undefined,
 *   minimumWindow: number,
 *   presets: readonly number[],
 *   policy: { thresholdRatio: number, headroomTokens: number, retainRatio?: number, retainTokens?: number },
 *   persistent: boolean,
 *   degraded: boolean,
 * }} args
 */
export function describeState(args) {
  const base = positiveInteger(args.base) ? args.base : undefined
  const stored = positiveInteger(args.stored) ? args.stored : undefined
  const effective = stored === undefined ? base : (base === undefined ? stored : Math.min(stored, base))
  const applied = stored !== undefined && base !== undefined && stored < base
  const declared = positiveInteger(args.declaredMaxTokens) ? args.declaredMaxTokens : undefined
  const cap = effective === undefined
    ? undefined
    : outputCap(effective, declared, args.policy)
  const presets = args.presets
    .filter((window) => positiveInteger(window) && window >= args.minimumWindow && (base === undefined || window < base))
    .map((window) => {
      const presetCap = outputCap(window, declared, args.policy)
      const enabled = windowAccepted(window, declared, args.policy)
      return {
        window,
        enabled,
        maxTokens: presetCap.maxTokens ?? null,
        clamped: presetCap.clamped === true,
        reason: enabled ? null : 'compaction-budget',
      }
    })
  return {
    ok: true,
    provider: args.provider,
    model: args.model,
    base: base ?? null,
    stored: stored ?? null,
    effective: effective ?? null,
    applied,
    maxTokens: cap?.maxTokens ?? null,
    defaultMaxTokens: declared ?? null,
    clamped: applied && cap?.clamped === true,
    presets,
    persistent: args.persistent,
    degraded: args.degraded,
  }
}

/**
 * Built-in model context window.
 *
 * One saved window applies to every conversation that routes to the same
 * provider id and model id in this Profile. The `@deepseek-ai/dsh-llm` seam
 * reads `llm.contextWindowLimit` while preparing a call and resolving model
 * info, so the request header, `request/context`, and compaction share it.
 * `llm.contextWindowBudget` then lowers compaction headroom for a selected
 * 128K or 256K window. The freed tokens raise that window's trigger only.
 * Uninstall restores the previous limit function. This does not replace
 * `prepareCall` on the prototype.
 */

import { policyFromConfig, windowBudget } from './budget.js'
import { describeState, limitCall, windowAccepted } from './limit.js'
import { createPreferenceStore, isRouteId } from './preferences.js'

export const name = 'taichi-context-window'

// Cordis only exposes ctx.llm after the plugin declares the service.
export const inject = ['llm']

const API_PREFIX = '/dsh-taichi-context-window/api'
const MAX_REQUEST_BODY = 64 * 1024
const DEFAULT_PRESETS = [131072, 262144, 524288, 1048576]
const DEFAULT_MINIMUM_WINDOW = 131072
const LOOPBACK_PATTERN = /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/

/**
 * @param {unknown} input
 */
function settingsOf(input) {
  const source = input !== null && typeof input === 'object' ? input : {}
  const presets = Array.isArray(source.presets)
    ? source.presets.filter((value) => Number.isInteger(value) && value > 0).sort((left, right) => left - right)
    : DEFAULT_PRESETS
  const minimumWindow = Math.max(
    8192,
    Math.floor(numberOr(source.minimumWindow, DEFAULT_MINIMUM_WINDOW)),
  )
  return {
    presets: presets.length === 0 ? DEFAULT_PRESETS : presets,
    minimumWindow,
  }
}

/**
 * @param {unknown} value
 * @param {number} fallback
 */
function numberOr(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/**
 * @param {{ headroomTokens: number, outputTokens?: number } | undefined} ours
 * @param {unknown} theirs
 */
function tighterBudget(ours, theirs) {
  if (ours === undefined) return theirs
  if (theirs === undefined || theirs === null || typeof theirs !== 'object') return ours
  const headroomCandidates = [ours.headroomTokens, theirs.headroomTokens].filter((value) => Number.isInteger(value) && value >= 0)
  if (headroomCandidates.length === 0) return ours
  const outputCandidates = [ours.outputTokens, theirs.outputTokens].filter((value) => Number.isInteger(value) && value > 0)
  return {
    headroomTokens: Math.min(...headroomCandidates),
    ...outputCandidates.length === 0 ? {} : { outputTokens: Math.min(...outputCandidates) },
  }
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {string} provider
 * @param {string} model
 */
function policyFor(ctx, provider, model) {
  let config
  try {
    config = ctx.get('compaction-basic')?.config
  } catch {
    config = undefined
  }
  return policyFromConfig(config, provider, model)
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
function profileDirectory(ctx) {
  try {
    const profile = ctx.get('profileContext')
    if (profile !== null && typeof profile === 'object' && typeof profile.dir === 'string' && profile.dir !== '') {
      return profile.dir
    }
  } catch {
    return undefined
  }
  return undefined
}

/**
 * @param {import('node:http').IncomingMessage} req
 */
function hostnameOf(hostHeader) {
  if (typeof hostHeader !== 'string' || hostHeader === '') return undefined
  try {
    return new URL(`http://${hostHeader}`).hostname.trim().toLowerCase()
  } catch {
    return undefined
  }
}

/**
 * @param {string} host
 */
function stripBrackets(host) {
  return host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host
}

/**
 * @param {string} hostname
 */
function isLoopback(hostname) {
  const host = stripBrackets(hostname)
  return host === 'localhost' || host === '::1' || host === '0.0.0.0' || host === '::' || LOOPBACK_PATTERN.test(host)
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {unknown} trustedHosts
 */
function isTrustedRequest(req, trustedHosts) {
  const hostname = hostnameOf(req?.headers?.host)
  if (hostname === undefined) return false
  const host = stripBrackets(hostname)
  const listed = Array.isArray(trustedHosts) && trustedHosts.some((entry) => {
    if (typeof entry !== 'string') return false
    const authority = hostnameOf(entry) ?? entry.trim().toLowerCase()
    return stripBrackets(authority) === host
  })
  if (!isLoopback(host) && !listed) return false
  const site = req?.headers?.['sec-fetch-site']
  if (typeof site === 'string' && site.trim().toLowerCase() === 'cross-site') return false
  const origin = req?.headers?.origin
  if (typeof origin === 'string' && origin !== '' && origin !== 'dsh-app://app') {
    try {
      if (stripBrackets(new URL(origin).hostname.trim().toLowerCase()) !== host) return false
    } catch {
      return false
    }
  }
  return true
}

/**
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {unknown} body
 */
function writeJson(res, status, body) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

/**
 * @param {import('node:http').IncomingMessage} req
 */
async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    const buffer = typeof chunk === 'string' ? Buffer.from(chunk) : chunk
    size += buffer.length
    if (size > MAX_REQUEST_BODY) throw new Error('request body too large')
    chunks.push(buffer)
  }
  if (size === 0) return {}
  const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('body must be a JSON object')
  }
  return parsed
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {unknown} config
 */
export function apply(ctx, config) {
  const settings = settingsOf(config)
  const directory = profileDirectory(ctx)
  const preferences = directory === undefined ? undefined : createPreferenceStore(directory)
  if (preferences !== undefined) {
    try {
      preferences.load()
    } catch (error) {
      console.warn(`[taichi-context-window] could not load preferences: ${error instanceof Error ? error.name : 'error'}`)
    }
  }
  /** @type {Map<string, Map<string, { contextWindow?: number, defaultMaxTokens?: number }>>} */
  const catalogs = new Map()

  const limit = (input) => {
    if (input?.raw === true && isRouteId(input?.provider) && isRouteId(input?.model)) {
      let models = catalogs.get(input.provider)
      if (models === undefined) {
        models = new Map()
        catalogs.set(input.provider, models)
      }
      models.set(input.model, {
        contextWindow: input.contextWindow,
        defaultMaxTokens: input.defaultMaxTokens,
      })
    }
    if (!isRouteId(input?.provider) || !isRouteId(input?.model)) return undefined
    return limitCall({
      policy: policyFor(ctx, input.provider, input.model),
      stored: preferences?.get(input.provider, input.model),
      minimumWindow: settings.minimumWindow,
      input,
    })
  }

  const llm = ctx.llm
  const previous = llm.contextWindowLimit
  llm.contextWindowLimit = (input) => {
    const ours = limit(input)
    if (typeof previous !== 'function') return ours
    const forwarded = {
      ...input,
      ...ours?.contextWindow !== undefined ? { contextWindow: Math.min(input.contextWindow ?? ours.contextWindow, ours.contextWindow) } : {},
      ...ours?.maxTokens !== undefined ? {
        defaultMaxTokens: input.defaultMaxTokens === undefined ? input.defaultMaxTokens : Math.min(input.defaultMaxTokens, ours.maxTokens),
        requestedMaxTokens: input.requestedMaxTokens === undefined ? input.requestedMaxTokens : Math.min(input.requestedMaxTokens, ours.maxTokens),
      } : {},
    }
    const theirs = previous(forwarded)
    if (ours === undefined) return theirs
    if (theirs === undefined || theirs === null || typeof theirs !== 'object') return ours
    const contextWindow = smaller(ours.contextWindow, theirs.contextWindow)
    const maxTokens = smaller(ours.maxTokens, theirs.maxTokens)
    return {
      ...ours,
      ...theirs,
      ...contextWindow === undefined ? {} : { contextWindow },
      ...maxTokens === undefined ? {} : { maxTokens },
    }
  }

  const installed = llm.contextWindowLimit
  ctx.effect(() => () => {
    if (llm.contextWindowLimit === installed) llm.contextWindowLimit = previous
  }, 'taichi-context-window: llm limit')

  const previousBudget = llm.contextWindowBudget
  llm.contextWindowBudget = (input) => {
    const provider = input?.provider
    const model = input?.model
    const ours = isRouteId(provider) && isRouteId(model)
      ? windowBudget(
        input.contextWindow,
        catalogs.get(provider)?.get(model)?.defaultMaxTokens,
        policyFor(ctx, provider, model),
      )
      : undefined
    if (typeof previousBudget !== 'function') return ours
    let theirs
    try {
      theirs = previousBudget(input)
    } catch {
      // A failing earlier budget must not drop the headroom this window needs.
      return ours
    }
    return tighterBudget(ours, theirs)
  }
  const installedBudget = llm.contextWindowBudget
  ctx.effect(() => () => {
    if (llm.contextWindowBudget === installedBudget) llm.contextWindowBudget = previousBudget
  }, 'taichi-context-window: compaction headroom')

  /**
   * @param {string} provider
   * @param {string} model
   */
  async function catalogFor(provider, model) {
    catalogs.get(provider)?.delete(model)
    try {
      await llm.resolveModelInfo(provider, model)
    } catch {
      // The seam still records the raw catalog when resolution succeeds far
      // enough to call it. A missing adapter leaves the snapshot untouched.
    }
    const snapshot = catalogs.get(provider)?.get(model)
    const base = snapshot?.contextWindow
    const declared = snapshot?.defaultMaxTokens
    return {
      base: Number.isInteger(base) && base > 0 ? base : undefined,
      declared: Number.isInteger(declared) && declared > 0 ? declared : undefined,
    }
  }

  /**
   * @param {string} provider
   * @param {string} model
   */
  async function stateFor(provider, model) {
    const catalog = await catalogFor(provider, model)
    return describeState({
      provider,
      model,
      base: catalog.base,
      declaredMaxTokens: catalog.declared,
      stored: preferences?.get(provider, model),
      minimumWindow: settings.minimumWindow,
      presets: settings.presets,
      policy: policyFor(ctx, provider, model),
      persistent: preferences !== undefined && preferences.degraded !== true,
      degraded: preferences?.degraded === true,
    })
  }

  function trustedHosts() {
    try {
      return ctx.webRuntime?.trustedHosts
    } catch {
      return undefined
    }
  }

  ctx.inject(['webServer'], (scope) => {
    const trusted = (req) => isTrustedRequest(req, trustedHosts())
    const routes = [
      [`${API_PREFIX}/state`, handleState],
      [`${API_PREFIX}/set`, handleSet],
      [`${API_PREFIX}/health`, handleHealth],
    ]
    for (const [path, handler] of routes) {
      scope.effect(() => scope.webServer.register({
        kind: 'exact',
        path,
        handler: (req, res) => {
          Promise.resolve(handler(req, res)).catch((error) => {
            writeJson(res, 500, { ok: false, error: error instanceof Error ? error.message : 'error' })
          })
        },
      }), `taichi-context-window: route ${path}`)
    }

    /**
     * @param {import('node:http').IncomingMessage} req
     * @param {import('node:http').ServerResponse} res
     */
    async function handleState(req, res) {
      if (!trusted(req)) return writeJson(res, 403, { ok: false, error: 'forbidden' })
      if (req.method !== 'GET') return writeJson(res, 405, { ok: false, error: 'method not allowed' })
      const query = new URL(req.url ?? API_PREFIX, 'http://localhost').searchParams
      const provider = query.get('provider') ?? ''
      const model = query.get('model') ?? ''
      if (!isRouteId(provider) || !isRouteId(model)) {
        return writeJson(res, 200, describeState({
          provider: '',
          model: '',
          base: undefined,
          declaredMaxTokens: undefined,
          stored: undefined,
          minimumWindow: settings.minimumWindow,
          presets: settings.presets,
          policy: policyFor(ctx, '', ''),
          persistent: preferences !== undefined,
          degraded: preferences?.degraded === true,
        }))
      }
      return writeJson(res, 200, await stateFor(provider, model))
    }

    /**
     * @param {import('node:http').IncomingMessage} req
     * @param {import('node:http').ServerResponse} res
     */
    async function handleSet(req, res) {
      if (!trusted(req)) return writeJson(res, 403, { ok: false, error: 'forbidden' })
      if (req.method !== 'POST') return writeJson(res, 405, { ok: false, error: 'method not allowed' })
      if (preferences === undefined) return writeJson(res, 503, { ok: false, error: 'profile unavailable' })
      if (preferences.degraded) return writeJson(res, 503, { ok: false, error: 'preference file is unreadable' })
      let body
      try {
        body = await readBody(req)
      } catch (error) {
        return writeJson(res, 400, { ok: false, error: error instanceof Error ? error.message : 'invalid body' })
      }
      const provider = typeof body.provider === 'string' ? body.provider : ''
      const model = typeof body.model === 'string' ? body.model : ''
      if (!isRouteId(provider) || !isRouteId(model)) {
        return writeJson(res, 400, { ok: false, error: 'invalid provider or model' })
      }
      const catalog = await catalogFor(provider, model)
      const requested = body.window
      try {
        if (requested === null || requested === undefined) {
          await preferences.clear(provider, model)
        } else if (!Number.isInteger(requested) || requested < settings.minimumWindow) {
          return writeJson(res, 400, { ok: false, error: 'window must be a positive integer', minimumWindow: settings.minimumWindow })
        } else if (catalog.base === undefined) {
          return writeJson(res, 400, { ok: false, error: 'model context window is unknown' })
        } else if (requested > catalog.base) {
          return writeJson(res, 400, { ok: false, error: 'window must not exceed the model default', base: catalog.base })
        } else if (requested === catalog.base) {
          await preferences.clear(provider, model)
        } else if (!windowAccepted(requested, catalog.declared, policyFor(ctx, provider, model))) {
          return writeJson(res, 400, { ok: false, error: 'window leaves no compaction budget', reason: 'compaction-budget' })
        } else {
          await preferences.set(provider, model, requested)
        }
      } catch (error) {
        return writeJson(res, 503, { ok: false, error: error instanceof Error ? error.message : 'write failed' })
      }
      return writeJson(res, 200, await stateFor(provider, model))
    }

    /**
     * @param {import('node:http').IncomingMessage} req
     * @param {import('node:http').ServerResponse} res
     */
    function handleHealth(req, res) {
      if (!trusted(req)) return writeJson(res, 403, { ok: false, error: 'forbidden' })
      return writeJson(res, 200, {
        ok: true,
        plugin: name,
        persistent: preferences !== undefined,
        degraded: preferences?.degraded === true,
        minimumWindow: settings.minimumWindow,
      })
    }
  })
}

/**
 * @param {number | undefined} left
 * @param {number | undefined} right
 */
function smaller(left, right) {
  if (!Number.isInteger(left)) return Number.isInteger(right) ? right : undefined
  if (!Number.isInteger(right)) return left
  return Math.min(left, right)
}

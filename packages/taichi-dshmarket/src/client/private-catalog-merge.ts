import type { RegistryPlugin } from '../registry.ts'
import type { Registry } from './market-data.ts'

/** 与 private-catalog-sign 中载荷形状兼容；本模块不导入验签逻辑以免打入 node:crypto。 */
export interface SignedPluginPayload {
  entry: RegistryPlugin
  issuedAt: string
  expiresAt: string
  signature: string
}

export interface PrivateCatalogFile {
  updated?: string
  plugins?: unknown[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isCategoryField(value: unknown): boolean {
  if (typeof value === 'string') return true
  return Array.isArray(value) && value.every(item => typeof item === 'string')
}

function isMergeableEntry(value: unknown): value is RegistryPlugin {
  if (!isRecord(value)) return false
  if (typeof value.name !== 'string') return false
  if (typeof value.owner !== 'string') return false
  if (typeof value.url !== 'string') return false
  if (!isCategoryField(value.category)) return false
  if (typeof value.description !== 'object' || value.description === null) return false
  if (typeof value.install !== 'string') return false
  if (typeof value.added !== 'string') return false
  return true
}

function isSignedEnvelope(value: unknown): value is SignedPluginPayload {
  if (!isRecord(value)) return false
  if (!isMergeableEntry(value.entry)) return false
  if (typeof value.issuedAt !== 'string') return false
  if (typeof value.expiresAt !== 'string') return false
  if (typeof value.signature !== 'string') return false
  return true
}

export function parsePrivateCatalogFile(body: unknown): PrivateCatalogFile | null {
  if (!isRecord(body)) return null
  const plugins = body.plugins
  if (plugins !== undefined && !Array.isArray(plugins)) return null
  const updated = body.updated
  if (updated !== undefined && typeof updated !== 'string') return null
  return {
    ...(typeof updated === 'string' ? { updated } : {}),
    ...(Array.isArray(plugins) ? { plugins } : {}),
  }
}

function npmKey(npm: string | null | undefined): string | null {
  if (typeof npm !== 'string' || npm.length === 0) return null
  return npm.toLowerCase()
}

export function mergeOfficialWithPrivate(
  official: Registry,
  privateBody: unknown,
): {
  registry: Registry
  signatures: Map<string, SignedPluginPayload>
  privateError: string | null
} {
  const baseRegistry: Registry = {
    updated: official.updated,
    count: official.plugins.length,
    categories: official.categories,
    plugins: [...official.plugins],
  }
  const signatures = new Map<string, SignedPluginPayload>()

  const parsed = parsePrivateCatalogFile(privateBody)
  if (parsed === null) {
    return { registry: baseRegistry, signatures, privateError: 'private catalog is unavailable' }
  }

  const envelopes = parsed.plugins ?? []
  if (envelopes.length === 0) {
    return { registry: baseRegistry, signatures, privateError: 'private catalog has no plugins' }
  }

  const blockedUrls = new Set(official.plugins.map(p => p.url.toLowerCase()))
  const blockedNpms = new Set(
    official.plugins.map(p => npmKey(p.npm)).filter((key): key is string => key !== null),
  )

  let accepted = 0
  for (const item of envelopes) {
    if (!isSignedEnvelope(item)) continue

    const entry = item.entry
    const urlKey = entry.url.toLowerCase()
    const entryNpm = npmKey(entry.npm)
    if (blockedUrls.has(urlKey)) continue
    if (entryNpm !== null && blockedNpms.has(entryNpm)) continue

    blockedUrls.add(urlKey)
    if (entryNpm !== null) blockedNpms.add(entryNpm)

    baseRegistry.plugins.push(entry)
    signatures.set(entry.url, item)
    accepted += 1
  }

  baseRegistry.count = baseRegistry.plugins.length

  const privateError = accepted === 0 ? 'private catalog had no valid signed entries' : null

  return { registry: baseRegistry, signatures, privateError }
}
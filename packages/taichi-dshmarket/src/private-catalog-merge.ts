/**
 * Merge a signed private catalog onto an official one.
 * Pure data: signature verification stays with the install route.
 * The client re-exports this so the page and the server share one merge.
 */

export interface CatalogPlugin {
  name: string
  owner: string
  url: string
  npm?: string | null
  category: string | string[]
}

export interface SignedPluginPayload<T extends CatalogPlugin = CatalogPlugin> {
  entry: T
  issuedAt: string
  expiresAt: string
  signature: string
}

export interface PrivateCatalogFile {
  updated?: string
  plugins?: unknown[]
}

export interface CatalogShape<T extends CatalogPlugin, C> {
  updated: string
  count: number
  categories: C
  plugins: T[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isCategoryField(value: unknown): boolean {
  if (typeof value === 'string') return true
  return Array.isArray(value) && value.every(item => typeof item === 'string')
}

function isMergeableEntry<T extends CatalogPlugin>(value: unknown): value is T {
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

function isSignedEnvelope<T extends CatalogPlugin>(value: unknown): value is SignedPluginPayload<T> {
  if (!isRecord(value)) return false
  if (!isMergeableEntry<T>(value.entry)) return false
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

export function mergeOfficialWithPrivate<T extends CatalogPlugin, C>(
  official: CatalogShape<T, C>,
  privateBody: unknown,
): {
  registry: CatalogShape<T, C>
  signatures: Map<string, SignedPluginPayload<T>>
  privateError: string | null
} {
  const registry: CatalogShape<T, C> = {
    updated: official.updated,
    count: official.plugins.length,
    categories: official.categories,
    plugins: [...official.plugins],
  }
  const signatures = new Map<string, SignedPluginPayload<T>>()

  const parsed = parsePrivateCatalogFile(privateBody)
  if (parsed === null) {
    return { registry, signatures, privateError: 'private catalog is unavailable' }
  }

  const envelopes = parsed.plugins ?? []
  if (envelopes.length === 0) {
    return { registry, signatures, privateError: 'private catalog has no plugins' }
  }

  const blockedUrls = new Set(official.plugins.map(plugin => plugin.url.toLowerCase()))
  const blockedNpms = new Set(
    official.plugins.map(plugin => npmKey(plugin.npm)).filter((key): key is string => key !== null),
  )

  let accepted = 0
  for (const item of envelopes) {
    if (!isSignedEnvelope<T>(item)) continue

    const entry = item.entry
    const urlKey = entry.url.toLowerCase()
    const entryNpm = npmKey(entry.npm)
    if (blockedUrls.has(urlKey)) continue
    if (entryNpm !== null && blockedNpms.has(entryNpm)) continue

    blockedUrls.add(urlKey)
    if (entryNpm !== null) blockedNpms.add(entryNpm)

    registry.plugins.push(entry)
    signatures.set(entry.url, item)
    accepted += 1
  }

  registry.count = registry.plugins.length
  const privateError = accepted === 0 ? 'private catalog had no valid signed entries' : null
  return { registry, signatures, privateError }
}

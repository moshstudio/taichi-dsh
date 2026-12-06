/**
 * The catalog the market page searches: official registry plus the signed
 * private catalog when that fetch works. A private-catalog failure leaves the
 * official list in place, matching the page.
 */
import { mergeOfficialWithPrivate } from './private-catalog-merge.ts'
import { resolvePrivateCatalogUrl } from './client/private-catalog-url.ts'
import { loadRegistry, type Registry } from './registry.ts'

export interface MarketCatalog {
  registry: Registry
  privateUrls: ReadonlySet<string>
}

export function catalogWithPrivate(official: Registry, privateBody: unknown): MarketCatalog {
  const merged = mergeOfficialWithPrivate(official, privateBody)
  return { registry: merged.registry, privateUrls: new Set(merged.signatures.keys()) }
}

async function readPrivateCatalog(): Promise<unknown> {
  const url = await resolvePrivateCatalogUrl()
  const response = await fetch(url, { headers: { accept: 'application/json' }, cache: 'no-store' })
  if (!response.ok) throw new Error(`private catalog HTTP ${String(response.status)}`)
  return response.json() as Promise<unknown>
}

export async function loadMarketCatalog(
  loadOfficial: () => Promise<Registry> = loadRegistry,
  readPrivate: () => Promise<unknown> = readPrivateCatalog,
): Promise<MarketCatalog> {
  const official = await loadOfficial()
  try {
    return catalogWithPrivate(official, await readPrivate())
  } catch {
    return { registry: official, privateUrls: new Set() }
  }
}

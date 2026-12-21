import type { AvailableRelease } from '../../shared/contracts'
import { PRODUCTION_GATEWAY_URL } from '../development-environment'

export type { AvailableRelease }

/**
 * Desktop crash uploads and the version index use the account gateway.
 * `/v1/crash` stays on the API router. Installed builds read the published
 * latest channel at `/updates/latest/`. Index `archiveUrl` may point at any
 * trusted HTTPS generic feed (gateway archive, OSS, GitHub, Cloudflare, …).
 * Admin UI lives under `/lundan`.
 */
let updateOrigin = PRODUCTION_GATEWAY_URL

export function setDesktopUpdateOrigin(origin: string): boolean {
  const trimmed = origin.trim().replace(/\/+$/, '')
  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    return false
  }
  const loopback = url.hostname === '127.0.0.1' || url.hostname === 'localhost'
  if (url.username || url.password || url.search || url.hash) return false
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) return false
  updateOrigin = trimmed
  return true
}

export function updatePolicyUrl(): string {
  return `${updateOrigin}/v1/updates/check`
}

/** Consent dialog and flush both use this URL so local gateway overrides stay consistent. */
export function crashReportUrl(): string {
  return `${updateOrigin}/v1/crash`
}

export function stableFeedUrl(): string {
  return `${updateOrigin}/updates/latest/`
}

export function versionIndexUrl(): string {
  return `${updateOrigin}/updates/versions.json`
}

const INDEX_TIMEOUT_MS = 8_000

export function archiveFeedUrl(version: string): string {
  return `${updateOrigin}/updates/archive/${version}/`
}

/**
 * Generic installer feed directory from policy or versions.json. HTTPS only;
 * no credentials, query, or hash; pathname must end with `/`.
 */
export function isTrustedUpdateFeedUrl(candidate: unknown): candidate is string {
  if (typeof candidate !== 'string') return false
  let url: URL
  try {
    url = new URL(candidate)
  } catch {
    return false
  }
  if (url.protocol !== 'https:') return false
  if (url.username || url.password || url.search || url.hash) return false
  if (!url.pathname.endsWith('/')) return false
  return `${url.origin}${url.pathname}` === candidate
}

/** macOS user installs download this DMG from a trusted feed; they do not use the updater ZIP. */
export function macInstallerUrlFromFeed(feedUrl: string, arch: string): string | undefined {
  if (!isTrustedUpdateFeedUrl(feedUrl) || (arch !== 'arm64' && arch !== 'x64')) return undefined
  return `${feedUrl}taichi-dsh-mac-${arch}.dmg`
}

/** Semver without build metadata, safe to place in an archive path segment. */
function isArchiveVersion(value: string): boolean {
  return /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.test(value)
}

/** Gateway-origin helper kept for tests and default archive paths. Prefer policy/index feeds. */
export function macInstallerDownloadUrl(version: string, arch: string): string | undefined {
  if (!isArchiveVersion(version) || (arch !== 'arm64' && arch !== 'x64')) return undefined
  return macInstallerUrlFromFeed(archiveFeedUrl(version), arch)
}

/** True only for a DMG built from a trusted HTTPS feed with the expected file name. */
export function isTrustedMacInstallerUrl(candidate: string): boolean {
  let url: URL
  try {
    url = new URL(candidate)
  } catch {
    return false
  }
  if (url.protocol !== 'https:') return false
  if (url.username || url.password || url.search || url.hash) return false
  const match = url.pathname.match(/^(.*)\/taichi-dsh-mac-(arm64|x64)\.dmg$/)
  if (!match) return false
  const feedPath = `${match[1] ?? ''}/`
  const feedUrl = `${url.origin}${feedPath}`
  const expected = macInstallerUrlFromFeed(feedUrl, match[2] ?? '')
  return expected === `${url.origin}${url.pathname}`
}

/** Split "1.2.3-rc.1" into ([1,2,3], "rc.1"). Non-numeric segments read as 0. */
function splitVersion(value: string): { nums: number[]; pre: string } {
  const [core = '', ...preParts] = value.trim().split('-')
  const nums = core.split('.').map((part) => {
    const parsed = Number.parseInt(part, 10)
    return Number.isFinite(parsed) ? parsed : 0
  })
  while (nums.length < 3) nums.push(0)
  return { nums, pre: preParts.join('-') }
}

export function compareVersions(a: string, b: string): -1 | 0 | 1 {
  const left = splitVersion(a)
  const right = splitVersion(b)
  for (let i = 0; i < Math.max(left.nums.length, right.nums.length); i += 1) {
    const diff = (left.nums[i] ?? 0) - (right.nums[i] ?? 0)
    if (diff !== 0) return diff < 0 ? -1 : 1
  }
  return comparePrerelease(left.pre, right.pre)
}

/**
 * Semver-style prerelease precedence once the numeric core is equal. A release
 * (no prerelease) sorts above any prerelease; dot-separated identifiers
 * compare with numeric identifiers numerically and below alphanumeric ones,
 * and fewer identifiers sort below more ("alpha" < "alpha.1"). Plain string
 * comparison would order "rc.10" below "rc.9", mis-sorting the archive index
 * (and the picker/downgrade split in the preload) once a prerelease counter
 * reaches two digits.
 */
function comparePrerelease(left: string, right: string): -1 | 0 | 1 {
  if (left === right) return 0
  if (!left) return 1 // release > prerelease
  if (!right) return -1
  const l = left.split('.')
  const r = right.split('.')
  const length = Math.max(l.length, r.length)
  for (let i = 0; i < length; i += 1) {
    const x = l[i]
    const y = r[i]
    if (x === undefined) return -1 // fewer identifiers sorts below
    if (y === undefined) return 1
    if (x === y) continue
    const xn = /^\d+$/.test(x)
    const yn = /^\d+$/.test(y)
    if (xn && yn) {
      // Compare without Number() so leading-zero forms and large counters do
      // not lose precision.
      const nx = x.replace(/^0+/, '') || '0'
      const ny = y.replace(/^0+/, '') || '0'
      if (nx.length !== ny.length) return nx.length < ny.length ? -1 : 1
      if (nx !== ny) return nx < ny ? -1 : 1
      continue
    }
    if (xn) return -1 // numeric identifiers sort below alphanumeric ones
    if (yn) return 1
    if (x < y) return -1
    if (x > y) return 1
  }
  return 0
}

function isRelease(value: unknown): value is AvailableRelease {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return (
    typeof record.version === 'string' &&
    record.version.length > 0 &&
    typeof record.tag === 'string' &&
    record.tag.length > 0 &&
    isTrustedUpdateFeedUrl(record.archiveUrl)
  )
}

export function parseVersionIndex(raw: unknown): AvailableRelease[] {
  if (typeof raw !== 'object' || raw === null) return []
  const versions = (raw as { versions?: unknown }).versions
  if (!Array.isArray(versions)) return []
  return versions.filter(isRelease)
}

/** The fields the index reader uses. Node fetch and the desktop session fetch both satisfy it. */
export type VersionIndexRequest = (
  url: string,
  init?: { signal?: AbortSignal }
) => Promise<{
  ok: boolean
  status: number
  json(): Promise<unknown>
}>

export async function fetchAvailableReleases(
  currentVersion: string,
  fetchImpl: VersionIndexRequest = globalThis.fetch
): Promise<AvailableRelease[]> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), INDEX_TIMEOUT_MS)
  try {
    const response = await fetchImpl(versionIndexUrl(), { signal: controller.signal })
    if (!response.ok) {
      throw new Error(`Version index request failed: ${response.status}`)
    }
    const releases = parseVersionIndex(await response.json())
    return releases
      .filter((release) => compareVersions(release.version, currentVersion) < 0)
      .sort((a, b) => compareVersions(b.version, a.version))
  } finally {
    clearTimeout(timer)
  }
}

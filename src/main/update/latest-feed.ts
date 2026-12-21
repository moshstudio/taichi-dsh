import { isPrereleaseVersion, isVersion } from '../desktop-service/service'
import { compareVersions, stableFeedUrl } from './version-catalog'

const FEED_TIMEOUT_MS = 8_000

export type LatestFeedDecision =
  | { updateAvailable: false }
  | { updateAvailable: true; version: string; feedUrl: string }

/** The fields the latest-feed reader uses. Node fetch and Electron net.fetch both satisfy it. */
export type LatestFeedRequest = (
  url: string,
  init?: { signal?: AbortSignal }
) => Promise<{
  ok: boolean
  status: number
  text(): Promise<string>
}>

/** Windows reads latest.yml; macOS reads the merged latest-mac.yml. */
export function latestFeedMetadataUrl(platform: NodeJS.Platform, feedUrl = stableFeedUrl()): string {
  return `${feedUrl}${platform === 'darwin' ? 'latest-mac.yml' : 'latest.yml'}`
}

/**
 * electron-builder writes `version:` as the first metadata field. Quoted and
 * unquoted SemVer are both accepted; anything else is not a published release.
 */
export function parseLatestFeedVersion(text: string): string | undefined {
  if (typeof text !== 'string' || text.length === 0) return undefined
  const match = /^version:\s*(?:'([^']+)'|"([^"]+)"|([^\s#'"]+))\s*$/m.exec(text)
  const version = match?.[1] ?? match?.[2] ?? match?.[3]
  return isVersion(version) ? version : undefined
}

function isOfferableVersion(feedVersion: string, currentVersion: string): boolean {
  const feedCore = feedVersion.split('+')[0] ?? feedVersion
  const currentCore = currentVersion.split('+')[0] ?? currentVersion
  if (compareVersions(feedCore, currentCore) <= 0) return false
  if (!isPrereleaseVersion(currentVersion) && isPrereleaseVersion(feedVersion)) return false
  return true
}

/**
 * Installed builds follow the published latest channel. A missing rollout rule
 * is not part of this decision: publication of latest.yml / latest-mac.yml is
 * enough for every install to see the release.
 */
export async function fetchLatestPublishedUpdate(
  currentVersion: string,
  platform: NodeJS.Platform,
  request: LatestFeedRequest
): Promise<LatestFeedDecision> {
  const feedUrl = stableFeedUrl()
  const metadataUrl = latestFeedMetadataUrl(platform, feedUrl)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FEED_TIMEOUT_MS)
  try {
    const response = await request(metadataUrl, { signal: controller.signal })
    if (!response.ok) throw new Error(`Latest update metadata request failed: ${response.status}`)
    const version = parseLatestFeedVersion(await response.text())
    if (!version) throw new Error('Invalid latest update metadata')
    if (!isOfferableVersion(version, currentVersion)) return { updateAvailable: false }
    return { updateAvailable: true, version, feedUrl }
  } finally {
    clearTimeout(timer)
  }
}

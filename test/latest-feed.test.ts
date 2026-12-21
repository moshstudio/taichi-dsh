import { afterEach, describe, expect, it, vi } from 'vitest'
import { PRODUCTION_GATEWAY_URL } from '../src/main/development-environment'
import {
  fetchLatestPublishedUpdate,
  latestFeedMetadataUrl,
  parseLatestFeedVersion
} from '../src/main/update/latest-feed'
import { setDesktopUpdateOrigin, stableFeedUrl } from '../src/main/update/version-catalog'

describe('latest feed metadata', () => {
  afterEach(() => {
    setDesktopUpdateOrigin(PRODUCTION_GATEWAY_URL)
  })

  it('reads Windows latest.yml and macOS latest-mac.yml from the published channel', () => {
    expect(latestFeedMetadataUrl('win32')).toBe(`${PRODUCTION_GATEWAY_URL}/updates/latest/latest.yml`)
    expect(latestFeedMetadataUrl('darwin')).toBe(`${PRODUCTION_GATEWAY_URL}/updates/latest/latest-mac.yml`)
    expect(setDesktopUpdateOrigin('https://updates.example/desktop')).toBe(true)
    expect(latestFeedMetadataUrl('win32')).toBe('https://updates.example/desktop/updates/latest/latest.yml')
  })

  it('parses quoted and unquoted published versions', () => {
    expect(parseLatestFeedVersion('version: 0.12.6\npath: setup.exe\n')).toBe('0.12.6')
    expect(parseLatestFeedVersion("version: '0.12.6'\n")).toBe('0.12.6')
    expect(parseLatestFeedVersion('version: "0.13.0-rc.1"\n')).toBe('0.13.0-rc.1')
    expect(parseLatestFeedVersion('path: setup.exe\n')).toBeUndefined()
    expect(parseLatestFeedVersion('version: latest\n')).toBeUndefined()
  })

  it('offers a newer published version without a rollout rule', async () => {
    const request = vi.fn(async (url: string) => {
      expect(url).toBe(`${stableFeedUrl()}latest.yml`)
      return { ok: true, status: 200, text: async () => 'version: 0.12.6\n' }
    })
    await expect(fetchLatestPublishedUpdate('0.12.5', 'win32', request)).resolves.toEqual({
      updateAvailable: true,
      version: '0.12.6',
      feedUrl: `${PRODUCTION_GATEWAY_URL}/updates/latest/`
    })
  })

  it('does not offer the current, older, or stable-to-prerelease versions', async () => {
    const request = vi.fn(async () => ({ ok: true, status: 200, text: async () => 'version: 0.12.5\n' }))
    await expect(fetchLatestPublishedUpdate('0.12.5', 'win32', request)).resolves.toEqual({ updateAvailable: false })
    request.mockResolvedValueOnce({ ok: true, status: 200, text: async () => 'version: 0.12.4\n' })
    await expect(fetchLatestPublishedUpdate('0.12.5', 'win32', request)).resolves.toEqual({ updateAvailable: false })
    request.mockResolvedValueOnce({ ok: true, status: 200, text: async () => 'version: 0.13.0-rc.1\n' })
    await expect(fetchLatestPublishedUpdate('0.12.5', 'win32', request)).resolves.toEqual({ updateAvailable: false })
  })

  it('fails closed when the published metadata is missing or malformed', async () => {
    await expect(fetchLatestPublishedUpdate('0.12.5', 'darwin', async () => ({
      ok: false, status: 404, text: async () => ''
    }))).rejects.toThrow('Latest update metadata request failed: 404')
    await expect(fetchLatestPublishedUpdate('0.12.5', 'win32', async () => ({
      ok: true, status: 200, text: async () => 'not a feed'
    }))).rejects.toThrow('Invalid latest update metadata')
  })
})

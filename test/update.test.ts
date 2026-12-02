import { execFile as execFileCallback } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { afterEach, describe, expect, it } from 'vitest'
import { parse, stringify } from 'yaml'
import {
  AUTO_INSTALL_ON_APP_QUIT,
  shouldCheckAfterResume,
  supportsAutoUpdates,
  supportsInAppInstall,
  supportsUpdateCheck,
  UPDATE_CHECK_INTERVAL_MS
} from '../src/main/update/update-policy'

const execFile = promisify(execFileCallback)
const projectRoot = path.resolve(import.meta.dirname, '..')
const temporaryRoots: string[] = []

afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map((root) => rm(root, { recursive: true })))
})

describe('desktop update policy', () => {
  it('only installs a downloaded update after explicit user confirmation', () => {
    expect(AUTO_INSTALL_ON_APP_QUIT).toBe(false)
  })

  it('checks installed macOS and Windows builds, and installs in-app only on Windows', () => {
    expect(supportsUpdateCheck(true, 'darwin')).toBe(true)
    expect(supportsUpdateCheck(true, 'win32')).toBe(true)
    expect(supportsUpdateCheck(true, 'linux')).toBe(false)
    expect(supportsUpdateCheck(false, 'darwin')).toBe(false)
    expect(supportsInAppInstall(true, 'win32')).toBe(true)
    expect(supportsInAppInstall(true, 'darwin')).toBe(false)
    expect(supportsInAppInstall(false, 'win32')).toBe(false)
    expect(supportsAutoUpdates(true, 'darwin')).toBe(supportsUpdateCheck(true, 'darwin'))
  })

  it('checks after resume only when the interval has elapsed', () => {
    const now = 20_000_000
    expect(shouldCheckAfterResume(now - UPDATE_CHECK_INTERVAL_MS, now)).toBe(true)
    expect(shouldCheckAfterResume(now - UPDATE_CHECK_INTERVAL_MS + 1, now)).toBe(false)
  })
})

describe('macOS update metadata', () => {
  it('merges both architectures and keeps only ZIP update payloads', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'dsh-update-metadata-'))
    temporaryRoots.push(root)
    const armPath = path.join(root, 'latest-mac-arm64.yml')
    const x64Path = path.join(root, 'latest-mac-x64.yml')
    const outputPath = path.join(root, 'latest-mac.yml')

    await Promise.all([
      writeFile(
        armPath,
        stringify(metadata('arm64', '2026-08-14T01:00:00.000Z')),
        'utf8'
      ),
      writeFile(x64Path, stringify(metadata('x64', '2026-08-14T02:00:00.000Z')), 'utf8')
    ])
    await execFile(process.execPath, [
      path.join(projectRoot, 'scripts', 'release', 'merge-mac-update-metadata.mjs'),
      armPath,
      x64Path,
      outputPath
    ])

    const merged = parse(await readFile(outputPath, 'utf8')) as {
      version: string
      files: Array<{ url: string; sha512: string }>
      path: string
      releaseDate: string
    }
    expect(merged.version).toBe('0.2.0')
    expect(merged.files.map((file) => file.url)).toEqual([
      'taichi-dsh-mac-arm64.zip',
      'taichi-dsh-mac-x64.zip'
    ])
    expect(merged.path).toBe('taichi-dsh-mac-arm64.zip')
    expect(merged.releaseDate).toBe('2026-08-14T02:00:00.000Z')
  })
})

function metadata(architecture: 'arm64' | 'x64', releaseDate: string) {
  return {
    version: '0.2.0',
    files: [
      {
        url: `taichi-dsh-mac-${architecture}.zip`,
        sha512: `zip-${architecture}`,
        size: 100
      },
      {
        url: `taichi-dsh-mac-${architecture}.dmg`,
        sha512: `dmg-${architecture}`,
        size: 200
      }
    ],
    releaseDate
  }
}

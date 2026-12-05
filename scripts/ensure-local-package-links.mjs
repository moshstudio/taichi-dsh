import { realpathSync } from 'node:fs'
import { lstat, mkdir, readFile, realpath, rm, symlink } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Local `file:` packages in package-lock.json are marked `"link": true`.
 * Host and packaging resolve them through `node_modules/<name>`. When that
 * entry is a stale directory copy instead of a junction/symlink, builds that
 * write into `packages/...` never reach the running app.
 *
 * PPT packages stay out: `scripts/ppt/prepare-ppt-runtime.mjs` projects built
 * copies from `.build/ppt-runtime` into `node_modules/dsh-ppt*`. Relinking them
 * to `packages/ppt-runtime` would undo that projection.
 */
const PROJECTED_PACKAGE_NAMES = new Set(['dsh-ppt', 'dsh-ppt-composer'])

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * @param {string} root
 * @param {string[]} [only]
 * @returns {Promise<Array<{ name: string, linkPath: string, targetPath: string }>>}
 */
export async function listLinkedLocalPackages(root, only) {
  const lock = JSON.parse(await readFile(path.join(root, 'package-lock.json'), 'utf8'))
  if (!isRecord(lock) || !isRecord(lock.packages)) {
    throw new Error('package-lock.json is missing a packages map')
  }

  const wanted = only === undefined || only.length === 0
    ? null
    : new Set(only.map(name => name.replace(/^node_modules\//u, '')))

  /** @type {Array<{ name: string, linkPath: string, targetPath: string }>} */
  const entries = []
  for (const [key, value] of Object.entries(lock.packages)) {
    if (!key.startsWith('node_modules/') || !isRecord(value) || value.link !== true) continue
    if (typeof value.resolved !== 'string' || value.resolved === '') {
      throw new Error(`linked package ${key} is missing a resolved path`)
    }
    const name = key.slice('node_modules/'.length)
    if (PROJECTED_PACKAGE_NAMES.has(name)) continue
    if (wanted && !wanted.has(name)) continue
    entries.push({
      name,
      linkPath: path.join(root, key),
      targetPath: path.resolve(root, value.resolved),
    })
  }

  entries.sort((left, right) => left.name.localeCompare(right.name))
  return entries
}

/**
 * @param {string} linkPath
 * @param {string} targetPath
 * @returns {Promise<boolean>}
 */
async function alreadyPointsAt(linkPath, targetPath) {
  try {
    const stats = await lstat(linkPath)
    if (!stats.isSymbolicLink()) return false
    const resolved = await realpath(linkPath)
    return path.resolve(resolved).toLowerCase() === path.resolve(targetPath).toLowerCase()
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') return false
    throw error
  }
}

/**
 * @param {string} linkPath
 * @param {string} targetPath
 */
async function replaceWithLink(linkPath, targetPath) {
  await rm(linkPath, { recursive: true, force: true })
  await mkdir(path.dirname(linkPath), { recursive: true })
  const type = process.platform === 'win32' ? 'junction' : 'dir'
  await symlink(targetPath, linkPath, type)
}

/**
 * Ensure `node_modules` entries for lockfile `link: true` packages point at
 * their `packages/` sources instead of stale copies.
 *
 * @param {{ root?: string, only?: string[] }} [options]
 * @returns {Promise<{ checked: number, repaired: string[], skipped: string[] }>}
 */
export async function ensureLocalPackageLinks(options = {}) {
  const root = options.root ?? projectRoot
  const entries = await listLinkedLocalPackages(root, options.only)
  /** @type {string[]} */
  const repaired = []
  /** @type {string[]} */
  const skipped = []

  for (const entry of entries) {
    try {
      await lstat(entry.targetPath)
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      throw new Error(`linked package target missing for ${entry.name}: ${entry.targetPath} (${detail})`)
    }

    if (await alreadyPointsAt(entry.linkPath, entry.targetPath)) {
      skipped.push(entry.name)
      continue
    }

    try {
      await replaceWithLink(entry.linkPath, entry.targetPath)
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      throw new Error(
        `failed to link node_modules/${entry.name} -> ${path.relative(root, entry.targetPath)}: ${detail}. `
        + 'Close the running Desktop app if it still holds the old copy open, then retry.'
      )
    }
    repaired.push(entry.name)
  }

  return { checked: entries.length, repaired, skipped }
}

// Node resolves import.meta.url but leaves argv[1] linked. macOS temp dirs
// are reached through /var -> /private/var, so a string compare skips the CLI.
function invokedDirectly() {
  try {
    return process.argv[1] !== undefined
      && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])
  } catch {
    return false
  }
}

if (invokedDirectly()) {
  const only = process.argv.slice(2)
  const result = await ensureLocalPackageLinks({ only })
  const repaired = result.repaired.length === 0 ? 'none' : result.repaired.join(', ')
  console.log(`local package links: checked ${result.checked}, repaired ${repaired}`)
}

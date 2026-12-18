/**
 * Profile-local model window preferences.
 * Records are keyed by provider id and model id, never by display name or session.
 */

import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export const PREFERENCE_FILE = 'dsh-taichi-context-window.json'
const VERSION = 1
const MAX_ID_LENGTH = 200

/**
 * @param {unknown} value
 * @returns {value is string}
 */
export function isRouteId(value) {
  return typeof value === 'string'
    && value.length > 0
    && value.length <= MAX_ID_LENGTH
    && !value.includes('\u0000')
    && !value.includes('\n')
    && !value.includes('\r')
}

/**
 * @param {unknown} parsed
 * @returns {{ provider: string, model: string, window: number }[]}
 */
function recordsOf(parsed) {
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('preference file must be an object')
  }
  if (parsed.version !== VERSION) throw new Error('unsupported preference version')
  if (!Array.isArray(parsed.records)) throw new Error('preference records must be a list')
  /** @type {{ provider: string, model: string, window: number }[]} */
  const records = []
  for (const entry of parsed.records) {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error('preference record must be an object')
    }
    if (!isRouteId(entry.provider) || !isRouteId(entry.model)) throw new Error('invalid preference route')
    if (!Number.isInteger(entry.window) || entry.window <= 0) throw new Error('invalid preference window')
    const index = records.findIndex((item) => item.provider === entry.provider && item.model === entry.model)
    const next = { provider: entry.provider, model: entry.model, window: entry.window }
    if (index >= 0) records[index] = next
    else records.push(next)
  }
  return records
}

/**
 * @param {string} directory Profile directory. The file name is fixed; ids are not path segments.
 */
export function createPreferenceStore(directory) {
  const file = join(directory, PREFERENCE_FILE)
  /** @type {{ provider: string, model: string, window: number }[]} */
  let records = []
  let degraded = false
  let chain = Promise.resolve()

  async function replaceFile(temporary) {
    try {
      await rename(temporary, file)
      return
    } catch (error) {
      const code = error !== null && typeof error === 'object' && 'code' in error ? error.code : undefined
      // Node on Windows refuses to rename over an existing file.
      if ((code !== 'EPERM' && code !== 'EEXIST') || !existsSync(file)) throw error
    }
    const displaced = `${file}.${randomUUID()}.old`
    await rename(file, displaced)
    try {
      await rename(temporary, file)
    } catch (error) {
      await rename(displaced, file).catch(() => undefined)
      throw error
    }
    await rm(displaced, { force: true }).catch(() => undefined)
  }

  async function writeRecords(next) {
    const temporary = `${file}.${randomUUID()}.tmp`
    const body = `${JSON.stringify({ version: VERSION, records: next })}\n`
    try {
      await writeFile(temporary, body, 'utf8')
      await replaceFile(temporary)
    } finally {
      await rm(temporary, { force: true }).catch(() => undefined)
    }
  }

  return {
    file,
    get degraded() {
      return degraded
    },
    /**
     * @param {string} provider
     * @param {string} model
     */
    get(provider, model) {
      return records.find((item) => item.provider === provider && item.model === model)?.window
    },
    load() {
      let text
      try {
        text = readFileSync(file, 'utf8')
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
          degraded = false
          records = []
          return
        }
        degraded = true
        records = []
        return
      }
      try {
        records = recordsOf(JSON.parse(text))
        degraded = false
      } catch {
        degraded = true
        records = []
      }
    },
    /**
     * @param {string} provider
     * @param {string} model
     * @param {number} window
     */
    set(provider, model, window) {
      if (degraded) return Promise.reject(new Error('preference file is unreadable'))
      const run = chain.then(async () => {
        const next = records.filter((item) => item.provider !== provider || item.model !== model)
        next.push({ provider, model, window })
        await writeRecords(next)
        records = next
      })
      chain = run.then(() => undefined, () => undefined)
      return run
    },
    /**
     * @param {string} provider
     * @param {string} model
     */
    clear(provider, model) {
      if (degraded) return Promise.reject(new Error('preference file is unreadable'))
      const run = chain.then(async () => {
        const next = records.filter((item) => item.provider !== provider || item.model !== model)
        await writeRecords(next)
        records = next
      })
      chain = run.then(() => undefined, () => undefined)
      return run
    },
  }
}

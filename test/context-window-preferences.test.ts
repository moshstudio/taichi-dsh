import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createPreferenceStore, PREFERENCE_FILE } from '../packages/dsh-taichi-context-window/preferences.js'

async function profile(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'dsh-context-window-pref-'))
}

describe('context window preferences', () => {
  it('keeps one window for a provider and model across reloads and conversations', async () => {
    const dir = await profile()
    try {
      const first = createPreferenceStore(dir)
      first.load()
      await first.set('alpha', 'shared-model', 262144)
      await first.set('beta', 'shared-model', 131072)
      const second = createPreferenceStore(dir)
      second.load()
      expect(second.get('alpha', 'shared-model')).toBe(262144)
      expect(second.get('beta', 'shared-model')).toBe(131072)
      expect(second.get('alpha', 'other-model')).toBeUndefined()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('isolates profiles and drops only the cleared model', async () => {
    const left = await profile()
    const right = await profile()
    try {
      const saved = createPreferenceStore(left)
      saved.load()
      await saved.set('alpha', 'model-a', 262144)
      await saved.set('alpha', 'model-b', 524288)
      await saved.clear('alpha', 'model-a')
      const reloaded = createPreferenceStore(left)
      reloaded.load()
      expect(reloaded.get('alpha', 'model-a')).toBeUndefined()
      expect(reloaded.get('alpha', 'model-b')).toBe(524288)
      const other = createPreferenceStore(right)
      other.load()
      expect(other.get('alpha', 'model-b')).toBeUndefined()
    } finally {
      await rm(left, { recursive: true, force: true })
      await rm(right, { recursive: true, force: true })
    }
  })

  it('serializes concurrent writes', async () => {
    const dir = await profile()
    try {
      const store = createPreferenceStore(dir)
      store.load()
      await Promise.all([
        store.set('alpha', 'one', 131072),
        store.set('alpha', 'two', 262144),
      ])
      const text = await readFile(join(dir, PREFERENCE_FILE), 'utf8')
      const parsed = JSON.parse(text) as { records: { model: string; window: number }[] }
      expect(parsed.records).toEqual(expect.arrayContaining([
        expect.objectContaining({ model: 'one', window: 131072 }),
        expect.objectContaining({ model: 'two', window: 262144 }),
      ]))
      expect(store.get('alpha', 'one')).toBe(131072)
      expect(store.get('alpha', 'two')).toBe(262144)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('keeps a damaged file and refuses to replace it', async () => {
    const dir = await profile()
    try {
      const file = join(dir, PREFERENCE_FILE)
      await writeFile(file, '{', 'utf8')
      const store = createPreferenceStore(dir)
      store.load()
      expect(store.degraded).toBe(true)
      expect(store.get('alpha', 'model-a')).toBeUndefined()
      await expect(store.set('alpha', 'model-a', 262144)).rejects.toThrow(/unreadable/u)
      expect(await readFile(file, 'utf8')).toBe('{')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('leaves memory unchanged when the write fails', async () => {
    const dir = await profile()
    try {
      const store = createPreferenceStore(dir)
      store.load()
      await store.set('alpha', 'model-a', 262144)
      await rm(dir, { recursive: true, force: true })
      await expect(store.set('alpha', 'model-b', 131072)).rejects.toThrow()
      expect(store.get('alpha', 'model-a')).toBe(262144)
      expect(store.get('alpha', 'model-b')).toBeUndefined()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

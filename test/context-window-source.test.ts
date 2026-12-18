import { readFile } from 'node:fs/promises'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadOverlayPatches } from '@deepseek-ai/dsh-app-boot'
import { describe, expect, it } from 'vitest'
import { writeDesktopProductPatch } from '../src/main/shell/product-patch'

const root = process.cwd()
const packageDir = join(root, 'packages', 'dsh-taichi-context-window')
const sourceCommit = 'd6a543a657293f2eab1807e9a8c977049aa3b5dd'

function inserted(file: string): { id?: string; name?: string }[] {
  return loadOverlayPatches('test', file).flatMap((row) => row.insert ?? [])
}

describe('vendored context window source', () => {
  it('keeps a package identity that can stay beside the community plugin', async () => {
    const manifest = JSON.parse(await readFile(join(packageDir, 'package.json'), 'utf8')) as {
      name: string
      version: string
      private: boolean
      description: string
    }
    expect(manifest.name).toBe('dsh-taichi-context-window')
    expect(manifest.version).toBe('0.1.0')
    expect(manifest.private).toBe(true)
    expect(manifest.description).toContain('https://github.com/luyiheng1111/dsh-context-window-picker')
    expect(manifest.description).toContain(sourceCommit)
    const host = await readFile(join(packageDir, 'index.js'), 'utf8')
    const client = await readFile(join(packageDir, 'client.js'), 'utf8')
    expect(host).toContain("export const name = 'taichi-context-window'")
    expect(host).toContain("export const inject = ['llm']")
    expect(host).not.toContain('prototype.prepareCall')
    expect(host).toContain('contextWindowLimit')
    expect(host).toContain('contextWindowBudget')
    expect(client).toContain("const SLOT = 'conversation.input.model.options'")
    expect(client).not.toContain('conversation.input.model.label')
    expect(client).not.toContain('dcwp_')
    expect(client).toContain('dsh-taichi-context-window')
  })

  it('mounts on the normal profile and stays out of Safe Mode', async () => {
    const bundled = inserted(join(packageDir, 'cordis.patch.yml'))
    expect(bundled.map((row) => row.id)).toContain('taichi-context-window')
    const desktop = inserted(join(root, 'build', 'dsh-desktop.patch.yml'))
    const safe = inserted(join(root, 'build', 'dsh-desktop-safe.patch.yml'))
    const home = await mkdtemp(join(tmpdir(), 'dsh-context-window-source-'))
    try {
      const shell = inserted(await writeDesktopProductPatch(home))
      const shellSafe = inserted(await writeDesktopProductPatch(home, 'safe'))
      for (const row of bundled) {
        expect(row.name).toBe('dsh-taichi-context-window')
        expect(desktop.find((entry) => entry.id === row.id)?.name).toBe(row.name)
        expect(shell.find((entry) => entry.id === row.id)?.name).toBe(row.name)
        expect(safe.find((entry) => entry.id === row.id)).toBeUndefined()
        expect(shellSafe.find((entry) => entry.id === row.id)).toBeUndefined()
      }
    } finally {
      await rm(home, { recursive: true, force: true })
    }
  })

  it('resolves the model window through the llm seam instead of a prototype replacement', async () => {
    const patch = await readFile(join(root, 'patches', '@deepseek-ai+dsh-llm+0.2.2-rc.5.patch'), 'utf8')
    expect(patch).toContain('applyContextWindowLimit')
    expect(patch).toContain('this.contextWindowLimit')
    expect(patch).toContain('cappedRequestMaxTokens')
    expect(patch).not.toContain('prototype.prepareCall')
    const compaction = await readFile(join(root, 'patches', '@deepseek-ai+dsh-compaction-basic+0.2.2-rc.5.patch'), 'utf8')
    expect(compaction).toContain('applyWindowBudget')
    expect(compaction).toContain('contextWindowBudget')
    expect(compaction).not.toContain('prototype.prepareCall')
  })
})

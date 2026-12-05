import { execFileSync } from 'node:child_process'
import { lstat, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const scriptSource = await readFile(
  new URL('../scripts/ensure-local-package-links.mjs', import.meta.url),
  'utf8'
)

/**
 * @param {(root: string) => Promise<void>} run
 */
async function withFixture(run) {
  const root = await mkdtemp(path.join(tmpdir(), 'dsh-local-links-'))
  try {
    await mkdir(path.join(root, 'scripts'), { recursive: true })
    await writeFile(path.join(root, 'scripts/ensure-local-package-links.mjs'), scriptSource)
    await run(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

describe('ensure-local-package-links', () => {
  it('replaces a stale node_modules copy with a link to packages/', async () => {
    await withFixture(async root => {
      const packageDir = path.join(root, 'packages/demo-plugin')
      const linkPath = path.join(root, 'node_modules/demo-plugin')
      await mkdir(path.join(packageDir, 'lib'), { recursive: true })
      await writeFile(path.join(packageDir, 'lib/index.js'), 'export const version = "fresh"\n')
      await mkdir(path.join(linkPath, 'lib'), { recursive: true })
      await writeFile(path.join(linkPath, 'lib/index.js'), 'export const version = "stale"\n')
      await writeFile(path.join(root, 'package-lock.json'), JSON.stringify({
        packages: {
          'node_modules/demo-plugin': {
            resolved: 'packages/demo-plugin',
            link: true,
          },
        },
      }))

      execFileSync(process.execPath, [path.join(root, 'scripts/ensure-local-package-links.mjs')], {
        cwd: root,
        encoding: 'utf8',
        stdio: 'pipe',
      })

      expect((await lstat(linkPath)).isSymbolicLink()).toBe(true)
      // macOS tmpdir is /var/folders, which realpath resolves through /private/var.
      expect(path.resolve(await realpath(linkPath))).toBe(path.resolve(await realpath(packageDir)))
      expect(await readFile(path.join(linkPath, 'lib/index.js'), 'utf8')).toContain('fresh')

      const second = execFileSync(process.execPath, [path.join(root, 'scripts/ensure-local-package-links.mjs')], {
        cwd: root,
        encoding: 'utf8',
        stdio: 'pipe',
      })
      expect(second).toContain('repaired none')
    })
  })

  it('can repair a single package name filter', async () => {
    await withFixture(async root => {
      for (const name of ['keep-copy', 'fix-me']) {
        const packageDir = path.join(root, 'packages', name)
        const linkPath = path.join(root, 'node_modules', name)
        await mkdir(path.join(packageDir, 'lib'), { recursive: true })
        await writeFile(path.join(packageDir, 'lib/index.js'), `${name}-fresh`)
        await mkdir(path.join(linkPath, 'lib'), { recursive: true })
        await writeFile(path.join(linkPath, 'lib/index.js'), `${name}-stale`)
      }
      await writeFile(path.join(root, 'package-lock.json'), JSON.stringify({
        packages: {
          'node_modules/keep-copy': { resolved: 'packages/keep-copy', link: true },
          'node_modules/fix-me': { resolved: 'packages/fix-me', link: true },
        },
      }))

      execFileSync(
        process.execPath,
        [path.join(root, 'scripts/ensure-local-package-links.mjs'), 'fix-me'],
        { cwd: root, encoding: 'utf8', stdio: 'pipe' }
      )

      expect((await lstat(path.join(root, 'node_modules/fix-me'))).isSymbolicLink()).toBe(true)
      expect((await lstat(path.join(root, 'node_modules/keep-copy'))).isSymbolicLink()).toBe(false)
      expect(await readFile(path.join(root, 'node_modules/keep-copy/lib/index.js'), 'utf8')).toBe('keep-copy-stale')
    })
  })

  it('does not relink PPT packages that are projected into node_modules', async () => {
    await withFixture(async root => {
      const packageDir = path.join(root, 'packages/ppt-runtime/core')
      const linkPath = path.join(root, 'node_modules/dsh-ppt')
      await mkdir(packageDir, { recursive: true })
      await writeFile(path.join(packageDir, 'from-source.js'), 'source')
      await mkdir(linkPath, { recursive: true })
      await writeFile(path.join(linkPath, 'from-stage.js'), 'staged')
      await writeFile(path.join(root, 'package-lock.json'), JSON.stringify({
        packages: {
          'node_modules/dsh-ppt': { resolved: 'packages/ppt-runtime/core', link: true },
        },
      }))

      const output = execFileSync(process.execPath, [path.join(root, 'scripts/ensure-local-package-links.mjs')], {
        cwd: root,
        encoding: 'utf8',
        stdio: 'pipe',
      })
      expect(output).toContain('checked 0')
      expect((await lstat(linkPath)).isSymbolicLink()).toBe(false)
      expect(await readFile(path.join(linkPath, 'from-stage.js'), 'utf8')).toBe('staged')
    })
  })

  it('leaves an already-correct link alone', async () => {
    await withFixture(async root => {
      const packageDir = path.join(root, 'packages/demo-plugin')
      const linkPath = path.join(root, 'node_modules/demo-plugin')
      await mkdir(packageDir, { recursive: true })
      await writeFile(path.join(packageDir, 'marker.txt'), 'ok')
      await mkdir(path.dirname(linkPath), { recursive: true })
      await symlink(
        packageDir,
        linkPath,
        process.platform === 'win32' ? 'junction' : 'dir'
      )
      await writeFile(path.join(root, 'package-lock.json'), JSON.stringify({
        packages: {
          'node_modules/demo-plugin': { resolved: 'packages/demo-plugin', link: true },
        },
      }))

      const output = execFileSync(process.execPath, [path.join(root, 'scripts/ensure-local-package-links.mjs')], {
        cwd: root,
        encoding: 'utf8',
        stdio: 'pipe',
      })
      expect(output).toContain('repaired none')
      expect((await lstat(linkPath)).isSymbolicLink()).toBe(true)
    })
  })
})

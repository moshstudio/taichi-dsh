import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { patchPath, projectRoot } from './patch-path'

const limitDescription = 'Maximum and default are both ${caps.limit} lines. Do not send a larger limit; it is rejected. Omit limit to use the default, and pass a higher offset to continue a longer file.'

describe('read limit description', () => {
  it('states that the default line count is also the maximum', async () => {
    const src = await readFile(path.join(projectRoot, 'node_modules/@deepseek-ai/dsh-tool-fs/src/read.ts'), 'utf8')
    const lib = await readFile(path.join(projectRoot, 'node_modules/@deepseek-ai/dsh-tool-fs/lib/index.js'), 'utf8')
    expect(src).toContain(limitDescription)
    expect(lib).toContain(limitDescription)
    expect(src).not.toContain('Maximum number of lines to return. Defaults to ${caps.limit}.')
  })

  it('keeps the limit wording in the filesystem patch', async () => {
    const patch = await readFile(patchPath('@deepseek-ai/dsh-tool-fs'), 'utf8')
    expect(patch).toContain('Maximum and default are both ${caps.limit} lines.')
  })
})

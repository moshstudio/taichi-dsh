import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  normalizeEscalationArgs as normalizeLib,
  validateEscalationArgs as validateLib,
} from '@deepseek-ai/dsh-sandbox'
import {
  normalizeEscalationArgs as normalizeSrc,
  validateEscalationArgs as validateSrc,
} from '@deepseek-ai/dsh-sandbox/src/escalation.ts'
import { patchPath, projectRoot } from './patch-path'

const implementations = [
  ['src', normalizeSrc, validateSrc],
  ['lib', normalizeLib, validateLib],
] as const

const omitted = { sandboxPermissions: undefined, justification: undefined }

describe('sandbox escalation placeholder arguments', () => {
  it.each(implementations)('%s ignores a repeated mode and a blank justification with no mode', (_label, normalize) => {
    expect(normalize('workspace-write', '', 'workspace-write')).toEqual(omitted)
    expect(normalize('workspace-write', 'need registry', 'workspace-write')).toEqual(omitted)
    expect(normalize(undefined, '', 'workspace-write')).toEqual(omitted)
    expect(normalize(undefined, '   ', undefined)).toEqual(omitted)
    expect(normalize(undefined, undefined, undefined)).toEqual(omitted)
  })

  it.each(implementations)('%s keeps a wider mode so a blank sentence still fails validation', (_label, normalize, validate) => {
    expect(normalize('danger-full-access', '', 'workspace-write')).toEqual({
      sandboxPermissions: 'danger-full-access',
      justification: '',
    })
    expect(() => validate('danger-full-access', '')).toThrow('invalid justification: expected a non-empty sentence')
    expect(() => validate(undefined, 'need registry')).toThrow(
      'invalid escalation: justification is only valid together with sandbox_permissions',
    )
    expect(() => validate('danger-full-access', 'need registry access.')).not.toThrow()
  })
})

describe('sandbox escalation call sites', () => {
  it('collapses escalation after the standing mode is known', async () => {
    const files = [
      'node_modules/@deepseek-ai/dsh-tool-pwsh/lib/index.js',
      'node_modules/@deepseek-ai/dsh-tool-bash/lib/index.js',
      'node_modules/@deepseek-ai/dsh-tool-fs/lib/index.js',
      'node_modules/@deepseek-ai/dsh-tool-executor-ptc/lib/index.js',
    ]
    for (const relative of files) {
      const source = await readFile(path.join(projectRoot, relative), 'utf8')
      expect(source, relative).toContain(
        'normalizeEscalationArgs(args.sandbox_permissions, args.justification, standingPolicy?.mode)',
      )
      expect(source, relative).not.toContain('validateEscalationArgs(args.sandbox_permissions, args.justification)')
    }
  })

  it('keeps the escalation collapse in the sandbox patch', async () => {
    const patch = await readFile(patchPath('@deepseek-ai/dsh-sandbox'), 'utf8')
    expect(patch).toContain('normalizeEscalationArgs')
    expect(patch).toContain('Repeating the effective mode is not an escalation')
  })
})

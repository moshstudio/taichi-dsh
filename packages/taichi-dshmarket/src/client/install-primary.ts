/**
 * One install-primary decision for browse cards and the confirm/detail footer.
 * Cards and the dialog must call this — do not fork a third set of rules.
 */

import type { OperationRecord } from './operations.ts'

export type InstallPrimary =
  | { action: 'installed' }
  | { action: 'installing' }
  | { action: 'open-task'; reason: 'queued' | 'blocked' | 'failed' }
  | { action: 'confirm'; blockedByOther: boolean; envBlocked: boolean }

export function resolveInstallPrimary(input: {
  installed: boolean
  doneOrHot: boolean
  url: string
  busyUrl: string | null
  envReady: boolean
  record: Pick<OperationRecord, 'state'> | null
}): InstallPrimary {
  if (input.doneOrHot || input.installed) return { action: 'installed' }
  if (input.busyUrl === input.url) return { action: 'installing' }
  const state = input.record?.state
  if (state === 'queued') return { action: 'open-task', reason: 'queued' }
  if (state === 'input') return { action: 'open-task', reason: 'blocked' }
  if (state === 'failed') return { action: 'open-task', reason: 'failed' }
  return {
    action: 'confirm',
    blockedByOther: input.busyUrl !== null && input.busyUrl !== input.url,
    envBlocked: !input.envReady,
  }
}

/** True when the confirm footer may call doInstall. */
export function canSubmitInstall(primary: InstallPrimary): boolean {
  return primary.action === 'confirm' && !primary.blockedByOther && !primary.envBlocked
}

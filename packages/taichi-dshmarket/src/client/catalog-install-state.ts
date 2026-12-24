import type { OperationRecord } from './operations.ts'

/** The same eligibility rule applies whether a visitor clicks a card or its title. */
export function catalogInstallState(installed: boolean, url: string, busyUrl: string | null, envReady: boolean, record: OperationRecord | null) {
  if (installed) return 'installed'
  if (busyUrl === url || record?.state === 'running') return 'running'
  if (record && (record.state === 'queued' || record.state === 'input' || record.state === 'failed')) return 'tasks'
  if (!envReady) return 'environment'
  if (busyUrl !== null) return 'busy'
  return 'available'
}
export type CatalogInstallState = ReturnType<typeof catalogInstallState>

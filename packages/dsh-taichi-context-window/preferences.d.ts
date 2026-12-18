export const PREFERENCE_FILE: string

export function isRouteId(value: unknown): value is string

export interface PreferenceStore {
  readonly file: string
  readonly degraded: boolean
  get(provider: string, model: string): number | undefined
  load(): void
  set(provider: string, model: string, window: number): Promise<void>
  clear(provider: string, model: string): Promise<void>
}

export function createPreferenceStore(directory: string): PreferenceStore

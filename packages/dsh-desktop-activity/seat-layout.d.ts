export const SEAT_STORAGE_KEY: string
export const LAYOUT_EVENT: string

export interface SeatLayout {
  order: string[]
  hidden: Record<string, boolean>
}

export interface SeatEntry {
  id: string
  order?: number
}

export function readSeatLayout(storage?: Storage): SeatLayout
export function writeSeatLayout(layout: SeatLayout, storage?: Storage): SeatLayout
export function subscribeSeatLayout(listener: () => void): () => void
export function activitySeatOrder(id: string, fallback: number, layout?: SeatLayout): number
export function isSeatHidden(id: string, layout?: SeatLayout, locked?: boolean): boolean
export function arrangeSeats<T extends SeatEntry>(entries: readonly T[], layout?: SeatLayout): T[]
export function splitOverflow(visibleCount: number, capacity: number): { shown: number, overflow: number }
export function focusStep(index: number, key: string, count: number): number
export function moveSeat(ids: readonly string[], id: string, delta: number): string[]
export function withSeatHidden(layout: SeatLayout, id: string, hidden: boolean, locked?: boolean): SeatLayout

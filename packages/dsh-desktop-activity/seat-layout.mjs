/**
 * Saved order and visibility for the desktop activity rail.
 *
 * The document is replaced as a whole. A missing id stays visible. Hiding is
 * only `hidden[id] === true`; an explicit false means shown, because a deleted
 * key cannot survive a deep merge if a host later stores this object.
 */

export const SEAT_STORAGE_KEY = 'dsh-desktop-activity:seats'
export const LAYOUT_EVENT = 'dsh-activity-layout'

/** Saved seats sort before any registration fallback. */
const UNSAVED_ORDER = 1_000_000

const EMPTY = { order: [], hidden: {} }

let current = EMPTY

function storageOf(storage) {
  if (storage) return storage
  try {
    if (typeof localStorage !== 'undefined') return localStorage
  } catch {
    // Private mode and some webviews throw on access.
  }
  return null
}

function normalize(value) {
  const order = Array.isArray(value?.order)
    ? value.order.filter(id => typeof id === 'string' && id !== '')
    : []
  const hidden = {}
  const source = value?.hidden
  if (source && typeof source === 'object' && !Array.isArray(source)) {
    for (const [key, flag] of Object.entries(source)) {
      if (typeof flag === 'boolean') hidden[key] = flag
    }
  }
  return { order, hidden }
}

function sameLayout(left, right) {
  if (left.order.length !== right.order.length) return false
  for (let index = 0; index < left.order.length; index += 1) {
    if (left.order[index] !== right.order[index]) return false
  }
  const keys = new Set([...Object.keys(left.hidden), ...Object.keys(right.hidden)])
  for (const key of keys) {
    if (left.hidden[key] !== right.hidden[key]) return false
  }
  return true
}

function publish() {
  if (typeof document === 'undefined') return
  document.dispatchEvent(new CustomEvent(LAYOUT_EVENT))
}

/** The cached document. The same reference is returned until the document changes. */
export function readSeatLayout(storage) {
  const store = storageOf(storage)
  if (!store) return current
  let parsed = null
  try {
    const raw = store.getItem(SEAT_STORAGE_KEY)
    parsed = raw ? JSON.parse(raw) : null
  } catch {
    return current
  }
  const next = normalize(parsed)
  if (sameLayout(current, next)) return current
  current = next
  return current
}

/** Replace the saved document and tell seats to register again. */
export function writeSeatLayout(layout, storage) {
  const next = normalize(layout)
  if (sameLayout(current, next)) return current
  current = next
  try {
    storageOf(storage)?.setItem(SEAT_STORAGE_KEY, JSON.stringify(current))
  } catch {
    // The in-memory document still applies for this page.
  }
  publish()
  return current
}

/** @param {() => void} listener */
export function subscribeSeatLayout(listener) {
  if (typeof document === 'undefined') return () => {}
  const onChange = () => { listener() }
  document.addEventListener(LAYOUT_EVENT, onChange)
  return () => { document.removeEventListener(LAYOUT_EVENT, onChange) }
}

/**
 * Host list order. Saved ids use their index. Everyone else keeps the
 * registration fallback above the saved range, so a short saved list cannot
 * tie with a plugin's own order.
 */
export function activitySeatOrder(id, fallback, layout = readSeatLayout()) {
  const index = layout.order.indexOf(id)
  const base = Number.isFinite(fallback) ? fallback : 0
  return index === -1 ? UNSAVED_ORDER + base : index
}

/** Locked seats stay visible even when the saved document hides them. */
export function isSeatHidden(id, layout = readSeatLayout(), locked = false) {
  if (locked) return false
  return layout.hidden[id] === true
}

/**
 * Saved ids first, in the saved order. Remaining ids follow their registration
 * order, then id, so two unsaved seats do not swap between renders.
 * @param {readonly { id: string, order?: number }[]} entries
 */
export function arrangeSeats(entries, layout = readSeatLayout()) {
  const prefs = normalize(layout)
  const byId = new Map()
  for (const entry of entries) {
    if (!entry || typeof entry.id !== 'string' || entry.id === '') continue
    if (!byId.has(entry.id)) byId.set(entry.id, entry)
  }
  const placed = new Set()
  const ordered = []
  for (const id of prefs.order) {
    const entry = byId.get(id)
    if (!entry || placed.has(id)) continue
    placed.add(id)
    ordered.push(entry)
  }
  const rest = []
  for (const entry of byId.values()) {
    if (!placed.has(entry.id)) rest.push(entry)
  }
  rest.sort((left, right) => {
    const leftOrder = Number.isFinite(left.order) ? left.order : 0
    const rightOrder = Number.isFinite(right.order) ? right.order : 0
    if (leftOrder !== rightOrder) return leftOrder - rightOrder
    if (left.id < right.id) return -1
    if (left.id > right.id) return 1
    return 0
  })
  return [...ordered, ...rest]
}

/** How many of the visible seats fit, and how many move into More. */
export function splitOverflow(visibleCount, capacity) {
  const count = Number.isFinite(visibleCount) ? Math.max(0, Math.floor(visibleCount)) : 0
  const room = capacity === Number.POSITIVE_INFINITY
    ? count
    : Math.max(0, Math.floor(Number.isFinite(capacity) ? capacity : 0))
  const shown = Math.min(count, room)
  return { shown, overflow: count - shown }
}

/** Arrow keys, Home, and End. Any other key leaves the index unchanged. */
export function focusStep(index, key, count) {
  if (!Number.isFinite(count) || count <= 0 || !Number.isFinite(index)) return index
  if (key === 'ArrowDown') return Math.min(index + 1, count - 1)
  if (key === 'ArrowUp') return Math.max(index - 1, 0)
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return index
}

/** Swap one id with its neighbour. An unknown id or a blocked edge returns the same list. */
export function moveSeat(ids, id, delta) {
  const order = ids.filter(item => typeof item === 'string' && item !== '')
  const index = order.indexOf(id)
  const next = index + delta
  if (index < 0 || next < 0 || next >= order.length) return order
  const swapped = order.slice()
  const [item] = swapped.splice(index, 1)
  swapped.splice(next, 0, item)
  return swapped
}

/** Explicit boolean. A locked seat is returned unchanged. */
export function withSeatHidden(layout, id, hidden, locked = false) {
  const next = normalize(layout)
  if (locked || typeof id !== 'string' || id === '') return next
  return { order: next.order.slice(), hidden: { ...next.hidden, [id]: hidden === true } }
}

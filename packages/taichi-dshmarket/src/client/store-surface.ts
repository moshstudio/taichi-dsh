/**
 * Shared store-surface contracts for Discover cards, the install-confirm
 * detail layer, Installed library rows, and page notices.
 *
 * Dual entry (activity rail + host Plugins tab) must show the same fields and
 * the same primary actions; only chrome (title row, scroll owner, page size)
 * may differ by surface.
 */

/** Fields a browse tile may show before the user opens detail. */
export const BROWSE_TILE_FIELDS = [
  'icon',
  'name',
  'threeLinePurpose',
  'favorite',
] as const

/** Fields reserved for the detail / confirm layer. */
export const DETAIL_LAYER_FIELDS = [
  'publisher',
  'version',
  'stats',
  'comments',
  'repo',
  'block',
  'screenshots',
  'capabilities',
  'installCommand',
  'primaryAction',
  'risks',
  'disclaimer',
] as const

/** Default Installed library row: identity + status + one action + overflow. */
export const INSTALLED_ROW_FIELDS = [
  'name',
  'status',
  'enableSwitch',
  'primaryAction',
  'more',
] as const

/** Installed facts that stay inside the row details disclosure. */
export const INSTALLED_DETAIL_FIELDS = [
  'version',
  'path',
  'timestamps',
  'notes',
  'hostRequirement',
  'fullReason',
] as const

/** Notice severity order used by NoticeStack (highest first). */
export const NOTICE_SEVERITY_ORDER = ['blocking', 'error', 'action', 'info'] as const

export type BrowseTileField = (typeof BROWSE_TILE_FIELDS)[number]
export type DetailLayerField = (typeof DETAIL_LAYER_FIELDS)[number]
export type InstalledRowField = (typeof INSTALLED_ROW_FIELDS)[number]
export type NoticeSeverity = (typeof NOTICE_SEVERITY_ORDER)[number]

/** Container width where Discover switches chips → left rail. */
export const DISCOVER_RAIL_MIN_WIDTH = 760

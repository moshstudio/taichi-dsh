/**
 * Shared ordering for agent system-prompt sections owned by this plugin.
 *
 * Image / canvas tool guidance lives in on-demand skills
 * (`taichi-image`, `taichi-canvas`). This plugin does not publish a video
 * generation skill. This constant remains for the heavy canvas-skill agent
 * body injection in `index.ts`.
 */

/** Order of plugin-owned system-prompt sections within the tool-guidance band. */
export const AGENT_TOOL_GUIDANCE_ORDER = 150

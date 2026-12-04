import { definitions as businessDefinitions } from './business-skills.js'

/** Tools contributed for Desktop Office that must leave the model set when folded. */
export const OFFICE_SURFACE_TOOLS = Object.freeze([
  'office_render',
  'office_convert',
  'office_recalculate',
  'office_template',
  'office_template_write',
  'load_workspace_dependencies',
])

/** Skills that belong to the Office surface (catalog entries + business methods). */
export const OFFICE_SURFACE_SKILLS = Object.freeze([
  'office',
  'office-docx',
  'office-pptx',
  'office-xlsx',
  ...businessDefinitions.map(item => item.name),
])

const foldedRestrictions = new WeakMap()

function isFolded(state) {
  return state?.officeCluster === 'folded'
}

/**
 * Hide Office tools/skills for one session while the composer cluster is folded.
 * Uses agent-scoped tool restrictions (covers upstream office_* tools) and the
 * skills/invocation waterfall (covers catalog + slash visibility).
 */
export function registerOfficeSurfaceGating(ctx, modes) {
  if (!modes) return

  ctx.on('skills/invocation', async (policy, skill, options, next) => {
    const inherited = await next()
    const scope = options?.scope && typeof options.scope === 'object' ? options.scope : null
    const sessionId = options?.sessionId ?? scope?.id
    if (typeof sessionId !== 'string' || !OFFICE_SURFACE_SKILLS.includes(skill.name)) return inherited
    if (!isFolded(await modes.state(sessionId))) return inherited
    return { ...inherited, modelInvocable: false, userInvocable: false }
  })

  ctx.on('agent/pre-step', async ({ agent }, next) => {
    const folded = isFolded(await modes.state(agent.id))
    const current = foldedRestrictions.get(agent)
    if (folded && !current) {
      try {
        foldedRestrictions.set(agent, agent.ctx.tools.restrict({ deny: [...OFFICE_SURFACE_TOOLS] }))
      } catch (error) {
        ctx.logger?.warn?.(`desktop-office: unable to restrict Office tools while folded: ${error instanceof Error ? error.message : error}`)
      }
    } else if (!folded && current) {
      current()
      foldedRestrictions.delete(agent)
    }
    return next()
  }, { prepend: true })
}

/** Step-time activation for tools registered by this plugin. */
export function officeSurfaceWhen(modes) {
  return async ({ agent, signal }) => {
    signal?.throwIfAborted?.()
    return !isFolded(await modes.state(agent.id))
  }
}

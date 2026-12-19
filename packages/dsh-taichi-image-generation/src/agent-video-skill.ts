/** Live video-generation skill. Catalog line stays short; per-model options come from the local catalog when loaded. */

import type { Context } from '@deepseek-ai/cordis'
import { BUNDLED_SKILL_RANK, type SkillCandidate, type SkillDefinition, type SkillProvider } from '@deepseek-ai/dsh-skill'
import { agentVideoChannelReady, type AgentVideoToolConfig } from './agent-video-tools.ts'
import { describePublishedVideoModel, durationsOf, type VideoCatalogEntry } from './video-model-catalog.ts'
import { cachedVideoModelsSnapshot, ensureVideoModels } from './taichi-gateway.ts'

export const TAICHI_VIDEO_SKILL_NAME = 'taichi-video'
export const TAICHI_VIDEO_SKILL_DESCRIPTION = '用户要生成视频时，先加载本 skill，再调用太极视频工具。'

const PROVIDER = 'dsh-taichi-imagegen-video'
const INVOCATION = { modelInvocable: true, userInvocable: true } as const

/** Hide the catalog until video tools would be admitted and the agent announcement is on. */
export function agentVideoSkillListed(config: AgentVideoToolConfig): boolean {
  return config.enabled
    && config.allowAgentVideoGeneration
    && config.announceToAgent !== false
    && agentVideoChannelReady(config)
}

function videoEntries(config: AgentVideoToolConfig): { alias: string; id: string }[] {
  const seen = new Set<string>()
  const entries: { alias: string; id: string }[] = []
  for (const channel of config.channels) {
    for (const model of channel.videoModels ?? []) {
      const alias = model.alias.trim()
      if (alias === '' || seen.has(alias)) continue
      seen.add(alias)
      entries.push({ alias, id: model.id.trim() })
    }
  }
  return entries
}

/** Which model an omitted `model` argument selects. Matches `resolveAgentVideoModel`. */
function defaultModelNote(config: AgentVideoToolConfig, aliases: readonly string[]): string {
  const configured = (config.defaultVideoModel ?? '').trim()
  if (configured !== '') return `未指定模型时使用「${configured}」。`
  if (aliases.length === 1) return `未指定模型时使用「${aliases[0] ?? ''}」。`
  return '多个模型且没有默认时，先向用户确认要用哪一个，再传入模型别名。不要使用列表第一项，也不要传入「通道 · 别名」。'
}

function formatVideoModelParams(entry: VideoCatalogEntry): string[] {
  const modes = entry.modes.length === 0 ? '无' : entry.modes.join('、')
  const resolutions = entry.resolutions.length === 0 ? '无' : entry.resolutions.join('、')
  const ratios = entry.aspectRatios.length === 0 ? '未限制（按模型默认）' : entry.aspectRatios.join('、')
  const seconds = durationsOf(entry)
  const duration = seconds.length === 0 ? '无' : seconds.join('、')
  return [
    `- mode：${modes}`,
    `- resolution：${resolutions}`,
    `- aspect_ratio：${ratios}`,
    `- seconds：${duration}`,
  ]
}

/** Per-model allow-lists from the gateway catalog, keyed by the agent-facing alias. */
function modelParameterSection(entries: readonly { alias: string; id: string }[]): string[] {
  if (entries.length === 0) return ['## 各模型参数', '当前没有可用视频模型。']
  const published = cachedVideoModelsSnapshot()
  const lines: string[] = ['## 各模型参数']
  for (const entry of entries) {
    const catalog = describePublishedVideoModel(entry.id, published)
    lines.push(`### ${entry.alias}`)
    if (catalog.family === 'unknown') {
      lines.push('该模型协议家族未知，无法生成；请换用已配置的已知视频模型。')
      continue
    }
    lines.push(...formatVideoModelParams(catalog))
  }
  return lines
}

/**
 * Instructions for the moment the skill is loaded.
 *
 * Tool schemas already expose parameter types; this body adds live model
 * allow-lists and the differences between tools.
 */
export function agentVideoSkillBody(config: AgentVideoToolConfig): string {
  const entries = videoEntries(config)
  const aliases = entries.map(entry => entry.alias)
  const names = aliases.length === 0 ? '当前没有可用视频模型。' : aliases.join('、')
  return [
    '使用视频前需要先登录。未登录时只告诉用户先登录，不要描述服务本身。',
    defaultModelNote(config, aliases),
    `可用视频模型：${names}。model 只传这些别名，不要传「通道 · 别名」。`,
    '成片通常需要数分钟。图片和视频链接 2 小时后失效。',
    'aspect_ratio / resolution / seconds / mode 的允许值只在「各模型参数」中；引擎会对不匹配的值做就近对齐。',
    '',
    '## 工具参数',
    '参数名与工具 schema 一致。',
    'taichi_generate_video：文生视频。参数：prompt（必填）、model、aspect_ratio（默认 16:9）、resolution、seconds（默认该模型最短时长）、wait_for_completion（默认 true）。',
    'taichi_generate_video_from_image：图生视频。参数：prompt（必填）、mode（必填，image|keyframe|reference）、image（mode=image/reference 时必填）、first_frame（mode=keyframe 时必填）、last_frame（keyframe 可选）、model、aspect_ratio、resolution、seconds、wait_for_completion（默认 true）。图片引用原样回传。',
    'taichi_video_generation_task：查询或取消本地任务。参数：action（必填，get|cancel）、task_id（必填）。断线后用 get；不要紧密循环轮询。',
    '',
    ...modelParameterSection(entries),
  ].join('\n')
}

function candidate(): SkillCandidate {
  return {
    name: TAICHI_VIDEO_SKILL_NAME,
    description: TAICHI_VIDEO_SKILL_DESCRIPTION,
    invocation: INVOCATION,
    source: 'bundled',
    provider: PROVIDER,
    rank: BUNDLED_SKILL_RANK,
    locator: TAICHI_VIDEO_SKILL_NAME,
  }
}

function providerOf(resolve: () => AgentVideoToolConfig): SkillProvider {
  return {
    name: PROVIDER,
    async list() {
      if (!agentVideoSkillListed(resolve())) return []
      return [candidate()]
    },
    async get(item): Promise<SkillDefinition | undefined> {
      if (item.name !== TAICHI_VIDEO_SKILL_NAME) return undefined
      const config = resolve()
      if (!agentVideoSkillListed(config)) return undefined
      await ensureVideoModels()
      return {
        name: TAICHI_VIDEO_SKILL_NAME,
        description: TAICHI_VIDEO_SKILL_DESCRIPTION,
        invocation: INVOCATION,
        source: 'bundled',
        provider: PROVIDER,
        content: agentVideoSkillBody(config),
      }
    },
  }
}

/** Register the video skill and return a way to drop it and to refresh its catalog. */
export function registerAgentVideoSkill(
  ctx: Context,
  resolve: () => AgentVideoToolConfig,
): { dispose: () => void; invalidate: () => void } {
  let invalidate = (): void => {}
  const dispose = ctx.skills.registerProvider(control => {
    invalidate = () => {
      if (!control.signal.aborted) control.invalidate()
    }
    return providerOf(resolve)
  })
  return {
    dispose,
    invalidate: () => invalidate(),
  }
}

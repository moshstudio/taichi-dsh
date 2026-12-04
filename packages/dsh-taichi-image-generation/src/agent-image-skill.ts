/** Live image-generation skill. The catalog line stays short; model options come from the gateway when the skill is loaded. */

import type { Context } from '@deepseek-ai/cordis'
import { BUNDLED_SKILL_RANK, type SkillCandidate, type SkillDefinition, type SkillProvider } from '@deepseek-ai/dsh-skill'
import { agentImageChannelReady, type AgentImageToolConfig } from './agent-image-tools.ts'
import {
  aspectsOf,
  findCatalogModel,
  outputFormatsOf,
  qualitiesFor,
  type ImageCatalogModel,
} from './image-request-options.ts'
import { cachedImageModels, ensureImageModels } from './taichi-gateway.ts'

export const TAICHI_IMAGE_SKILL_NAME = 'taichi-image'
export const TAICHI_IMAGE_SKILL_DESCRIPTION = '用户要生图或改图时，先加载本 skill，再调用太极生图工具。'

const PROVIDER = 'dsh-taichi-imagegen'
const INVOCATION = { modelInvocable: true, userInvocable: true } as const

/** Hide the catalog until image tools would be admitted and the agent announcement is on. */
export function agentImageSkillListed(config: AgentImageToolConfig): boolean {
  return config.enabled
    && config.allowAgentImageGeneration
    && config.announceToAgent !== false
    && agentImageChannelReady(config)
}

function imageEntries(config: AgentImageToolConfig): { alias: string; id: string }[] {
  const seen = new Set<string>()
  const entries: { alias: string; id: string }[] = []
  for (const channel of config.channels) {
    for (const model of channel.models) {
      const alias = model.alias.trim()
      if (alias === '' || seen.has(alias)) continue
      seen.add(alias)
      entries.push({ alias, id: model.id.trim() })
    }
  }
  return entries
}

/** Which model an omitted `model` argument selects. Matches `resolveAgentImageModel`. */
function defaultModelNote(config: AgentImageToolConfig, aliases: readonly string[]): string {
  const configured = (config.defaultModel ?? '').trim()
  if (configured !== '') return `未指定模型时使用「${configured}」。`
  if (aliases.length === 1) return `未指定模型时使用「${aliases[0] ?? ''}」。`
  return '多个模型且没有默认时，先向用户确认要用哪一个，再传入模型别名。不要使用列表第一项，也不要传入「通道 · 别名」。'
}

function formatCatalogModelParams(model: ImageCatalogModel): string[] {
  const aspects = aspectsOf(model)
  const lines: string[] = []
  if (aspects.length === 0) {
    lines.push('- size / quality：无可用比例')
  } else {
    lines.push('- size / quality：')
    for (const aspect of aspects) {
      const tiers = qualitiesFor(model, aspect)
      lines.push(tiers.length === 0
        ? `  - ${aspect}（无清晰度档位）`
        : `  - ${aspect} → ${tiers.join('、')}`)
    }
  }
  const renders = (model.render_quality_options ?? []).map(item => item.toLowerCase())
  lines.push(renders.length === 0
    ? '- render_quality：不支持'
    : `- render_quality：${renders.join('、')}`)
  const backgrounds = (model.background_options ?? []).map(item => item.toLowerCase())
  lines.push(backgrounds.includes('transparent')
    ? '- background：可传 transparent'
    : '- background：不支持 transparent')
  const formats = outputFormatsOf(model, 'text')
  lines.push(`- output_format：${formats.join('、')}（仅 taichi_generate_image）`)
  return lines
}

/** Per-model allow-lists from `GET /v1/images/models`, keyed by the agent-facing alias. */
function modelParameterSection(
  entries: readonly { alias: string; id: string }[],
  catalog: readonly ImageCatalogModel[],
): string[] {
  if (entries.length === 0) return ['## 各模型参数', '当前没有可用生图模型。']
  const lines: string[] = ['## 各模型参数']
  for (const entry of entries) {
    const model = findCatalogModel(catalog, entry.alias) ?? findCatalogModel(catalog, entry.id)
    lines.push(`### ${entry.alias}`)
    if (model === undefined) {
      lines.push('网关尚未返回该模型的参数；调用时若传入非法值会被拒绝并带回允许列表。')
      continue
    }
    lines.push(...formatCatalogModelParams(model))
  }
  return lines
}

/**
 * Instructions for the moment the skill is loaded.
 *
 * Tool schemas already expose parameter types; this body only adds live model
 * allow-lists and the differences between tools, without restating each field twice.
 */
export function agentImageSkillBody(
  config: AgentImageToolConfig,
  catalog: readonly ImageCatalogModel[] = cachedImageModels(),
): string {
  const entries = imageEntries(config)
  const aliases = entries.map(entry => entry.alias)
  const names = aliases.length === 0 ? '当前没有可用生图模型。' : aliases.join('、')
  return [
    '使用图像前需要先登录。未登录时只告诉用户先登录，不要描述服务本身。',
    defaultModelNote(config, aliases),
    `可用生图模型：${names}。model 只传这些别名，不要传「通道 · 别名」。`,
    '图片和视频链接 2 小时后失效。',
    '',
    '## 工具参数',
    '参数名与工具 schema 一致。size / quality / render_quality / background / output_format 的允许值只在「各模型参数」中；非法值会被拒绝并带回允许列表。',
    'taichi_generate_image：文生图，等到完成。参数：prompt（必填）、model、size、quality、render_quality、background、output_format（默认 png，仅文生图）、count（1–4，默认 1）。',
    'taichi_edit_image：改图，等到完成。参数：prompt（必填）、source_image（必填，原样回传生成或任务查询返回的图片引用）、model、size、quality、render_quality、background、count（1–4，默认 1）。无 output_format。',
    'taichi_image_generation_task：查询或取消本地任务。参数：action（必填，get|cancel）、task_id（必填）。断线后用 get；完成后的图片引用可再传给 taichi_edit_image。',
    '',
    ...modelParameterSection(entries, catalog),
  ].join('\n')
}

function candidate(): SkillCandidate {
  return {
    name: TAICHI_IMAGE_SKILL_NAME,
    description: TAICHI_IMAGE_SKILL_DESCRIPTION,
    invocation: INVOCATION,
    source: 'bundled',
    provider: PROVIDER,
    rank: BUNDLED_SKILL_RANK,
    locator: TAICHI_IMAGE_SKILL_NAME,
  }
}

function providerOf(resolve: () => AgentImageToolConfig): SkillProvider {
  return {
    name: PROVIDER,
    async list() {
      if (!agentImageSkillListed(resolve())) return []
      return [candidate()]
    },
    async get(item): Promise<SkillDefinition | undefined> {
      if (item.name !== TAICHI_IMAGE_SKILL_NAME) return undefined
      const config = resolve()
      if (!agentImageSkillListed(config)) return undefined
      await ensureImageModels()
      return {
        name: TAICHI_IMAGE_SKILL_NAME,
        description: TAICHI_IMAGE_SKILL_DESCRIPTION,
        invocation: INVOCATION,
        source: 'bundled',
        provider: PROVIDER,
        content: agentImageSkillBody(config, cachedImageModels()),
      }
    },
  }
}

/** Register the image skill and return a way to drop it and to refresh its catalog. */
export function registerAgentImageSkill(
  ctx: Context,
  resolve: () => AgentImageToolConfig,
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

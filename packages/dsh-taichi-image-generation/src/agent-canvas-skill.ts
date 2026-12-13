/** Canvas structure skill. Catalog line stays short; workflow rules load on demand. */

import type { Context } from '@deepseek-ai/cordis'
import { BUNDLED_SKILL_RANK, type SkillCandidate, type SkillDefinition, type SkillProvider } from '@deepseek-ai/dsh-skill'

export const TAICHI_CANVAS_SKILL_NAME = 'taichi-canvas'
export const TAICHI_CANVAS_SKILL_DESCRIPTION = '用户要读写或编排画布时，先加载本 skill，再调用太极画布工具。'

const PROVIDER = 'dsh-taichi-imagegen-canvas'
const INVOCATION = { modelInvocable: true, userInvocable: true } as const

export interface AgentCanvasSkillConfig {
  enabled: boolean
  announceToAgent?: boolean
}

/** Hide the catalog until canvas tools would be admitted and the agent announcement is on. */
export function agentCanvasSkillListed(config: AgentCanvasSkillConfig): boolean {
  return config.enabled && config.announceToAgent !== false
}

/**
 * Instructions for the moment the skill is loaded.
 *
 * Tool schemas already expose parameter types; this body adds proposal rules,
 * node/connection semantics, and the compact parameter tables.
 */
export function agentCanvasSkillBody(): string {
  return [
    '画布工具只改图结构并形成提案，用户在画布窗口接受后才生效，不会直接开始渲染，也不会花钱。',
    '读到的内容 = 真实文档 + 尚未接受的提案。写完后用 taichi_read_canvas 再读一次确认。',
    '不要启动渲染；生成仍由用户在画布上点 Run。',
    '',
    '## 节点与连线',
    '节点类型：image、text、file、config、video、storyboard。',
    'config 节点的 mode：image（默认）、video、text，决定用户点 Run 时的输出种类。',
    '连线 role：input（默认）、first / last（视频配置的首尾帧）、reference。',
    '省略 x / y 时自动摆到现有节点右侧。model 传配置别名；省略则用画布默认。细粒度生图参数见 taichi-image。视频由用户在画布或工作台点 Run 发起。',
    '',
    '## 工具参数',
    '参数名与工具 schema 一致。',
    'taichi_list_canvases：列出画布。无参数。返回 id、标题、节点数、待接受提案数、revision。',
    'taichi_read_canvas：读一张画布（含未接受提案）。参数：canvas_id（必填）。',
    'taichi_create_canvas：新建空画布。参数：title。之后用 taichi_canvas_node 加节点。',
    'taichi_canvas_node：提案增/改/删节点。参数：action（必填，add|update|remove）、canvas_id（必填）；add 另需 type；update/remove 另需 node_id；内容字段（title、prompt、model、text、mode、x、y、width、height）仅 add/update，mode 仅 config。',
    'taichi_canvas_connection：提案连接或断开。参数：action（必填，connect|disconnect）、canvas_id（必填）、from_node_id（必填）、to_node_id（必填）、role（仅 connect，默认 input）。',
  ].join('\n')
}

function candidate(): SkillCandidate {
  return {
    name: TAICHI_CANVAS_SKILL_NAME,
    description: TAICHI_CANVAS_SKILL_DESCRIPTION,
    invocation: INVOCATION,
    source: 'bundled',
    provider: PROVIDER,
    rank: BUNDLED_SKILL_RANK,
    locator: TAICHI_CANVAS_SKILL_NAME,
  }
}

function providerOf(resolve: () => AgentCanvasSkillConfig): SkillProvider {
  return {
    name: PROVIDER,
    async list() {
      if (!agentCanvasSkillListed(resolve())) return []
      return [candidate()]
    },
    async get(item): Promise<SkillDefinition | undefined> {
      if (item.name !== TAICHI_CANVAS_SKILL_NAME) return undefined
      if (!agentCanvasSkillListed(resolve())) return undefined
      return {
        name: TAICHI_CANVAS_SKILL_NAME,
        description: TAICHI_CANVAS_SKILL_DESCRIPTION,
        invocation: INVOCATION,
        source: 'bundled',
        provider: PROVIDER,
        content: agentCanvasSkillBody(),
      }
    },
  }
}

/** Register the canvas skill and return a way to drop it and to refresh its catalog. */
export function registerAgentCanvasSkill(
  ctx: Context,
  resolve: () => AgentCanvasSkillConfig,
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

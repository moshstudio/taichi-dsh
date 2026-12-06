# 子代理空路由字段兼容补丁

## 范围与版本

目标：`@deepseek-ai/dsh-tool-subagent@0.2.2-rc.5`。

`subagent` 在 Desktop web preset 下开启了 `modelSelection`。工具把 `provider` / `model` / `reasoning_effort` 暴露为可选字符串，语义是「省略则继承父路由」。部分走 `openai-completions` 的模型（包括太极账号的 `gpt-6.2-sol`）会把未使用的可选字段写成 `""`。上游把空串当成显式选择，再被 `assertNonEmpty` 拒绝，表现为：

- `child LLM \`provider\` must be non-empty`
- `child LLM \`model\` must be non-empty`
- `child LLM \`reasoning_effort\` must be non-empty`

父会话路由本身是完整的（如 `taichi` / `gpt-6.2-sol`），账号 provider 配置也不是根因。

补丁在校验前把空串收成省略，使「三个字段都是空串」回到继承父路由；只填了其中一个非空字段时，仍要求 `provider` 与 `model` 成对出现。

权威输入在 `patches/@deepseek-ai+dsh-tool-subagent+0.2.2-rc.5.patch`；`node_modules` 仅供重放及行为验证。移除条件：上游在工具边界把空串视为省略（或等价地在 schema/执行路径拒绝并自动回落继承），并通过本次行为回归。

## 验证与限制

行为回归：`test/subagent-empty-route-fields.test.ts`，覆盖空串折叠、父路由继承、部分显式选择仍失败，以及补丁文件仍包含归一化逻辑。

未重启已安装的正式应用；已安装旧版本未重建时，该修复不会自动进入正式版。未做真实子代理端到端 UI 验收。

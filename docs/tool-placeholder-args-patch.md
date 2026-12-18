# 工具占位参数兼容补丁

## 范围与版本

目标均为 `0.2.2-rc.5`：

- `@deepseek-ai/dsh-tool-agent-team`
- `@deepseek-ai/dsh-sandbox`
- `@deepseek-ai/dsh-tool-pwsh`
- `@deepseek-ai/dsh-tool-bash`
- `@deepseek-ai/dsh-tool-fs`
- `@deepseek-ai/dsh-tool-executor-ptc`

部分模型会把未使用的可选参数也传出来：字符串写成 `""`，布尔写成 `false`。这三处因此在参数已表达「不用该过滤 / 不升级沙箱 / 使用默认行数」时仍失败。

`team_task_list` 把任意同时出现的 `owner` 和 `unowned` 当成组合过滤。空 `owner` 和旁边的 `unowned: false` 现在先收成省略。只传 `unowned: false` 仍表示「只要有负责人的任务」。非空 `owner` 加 `unowned: true` 仍然拒绝。

`pwsh` 在知道当前沙箱模式之前就校验 `justification`。会话已经是 `workspace-write` 时，再传同一档权限和空说明会被拒绝。文件系统工具原先已把「重复当前模式」视为不升级。补丁把这条规则放进 `normalizeEscalationArgs`，`pwsh`、`bash`、文件变更和 PTC 都在读到当前模式之后调用它。更宽模式加空白说明仍然拒绝，非空说明却没有 `sandbox_permissions` 也仍然拒绝。

`read` 的 `limit` 说明原来只写默认 2000。现在写明默认值和上限相同，更大的值会被拒绝。校验本身不改，超限仍然报错。

权威输入在 `patches/` 里上述包的 patch 文件；`node_modules` 仅供重放及行为验证。移除条件：上游在这些工具边界把空串和「重复当前沙箱模式」视为省略，并在 `read` 的参数说明中写明行数上限。

## 验证与限制

行为回归：

- `test/team-task-list-filters.test.ts`
- `test/sandbox-escalation-args.test.ts`
- `test/read-limit-description.test.ts`

未重启已安装的正式应用。已安装旧版本未重建时，该修复不会进入正在运行的开发版或正式版。

<h1 align="center">
  <img src="docs/images/readme-logo-black-rounded.svg" width="64" alt="太极-dsh" valign="middle" />
  太极-dsh
</h1>

<p align="center">
  <strong>太极-dsh</strong> 由陌上网络维护，是基于 DeepSeek Harness 的跨平台桌面 Agent 应用。<br />
  官网：<a href="https://moshangwangluo.com">moshangwangluo.com</a> ·
  源码：<a href="https://github.com/moshstudio/dsh-desktop">github.com/moshstudio/dsh-desktop</a>
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <a href="README.en.md">English</a> · <a href="README.ja.md">日本語</a> · <a href="README.ru.md">Русский</a> · <a href="README.es.md">Español</a> · <a href="README.pt.md">Português</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-171513.svg" /></a>
  <img alt="macOS" src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%7C%20Intel-171513.svg" />
  <img alt="Windows" src="https://img.shields.io/badge/Windows-x64-171513.svg" />
</p>

基于 DeepSeek Harness，内置账号与模型网关、插件市场、生图与生视频、Word / Excel / PPT 模板、网页搜索，以及启动恢复和工作台。

## 下载与更新

已安装的 macOS、Windows 包会自动检查更新。未签名发布也会写入更新源并先按比例放开，再扩大到全部安装。操作步骤见 [未签名更新指引](docs/unsigned-update-guide.zh.md)。

Windows 在你同意后下载安装包并重启升级。macOS 打开对应安装包的下载链接，不在应用内替换。已发布的安装包也会出现在 [GitHub Releases](https://github.com/moshstudio/dsh-desktop/releases)。没有代码签名证书时，在 Actions 里选择 `unsigned`、平台 `all` 并填写版本号；macOS 与 Windows 可能会提示未知发布者。问题与贡献请使用 [Issues](https://github.com/moshstudio/dsh-desktop/issues)。

## 太极-dsh 带来了什么

DeepSeek Harness 提供 Agent Runtime、Web UI 和基础模型接入。太极-dsh 在此之上内置：

- **账号与模型网关**：用太极账号连接模型网关，不再依赖官方账号页。
- **插件市场**：内置 `taichi-dshmarket`，浏览、安装、更新和启停插件。插件目录由太极网关提供。它改自上游 [dsh-market](https://github.com/dsh-market/dsh-market) v1.77.1，可以和社区同名包并存。
- **生图与生视频**：文生图、图生图、文生视频、图生视频，以及无限画布、画廊、提示词模板、电商套图和服饰穿戴。
- **网页搜索**：通过太极网关提供网页搜索和抓取。
- **Office 三件套模板**：Word 原生套版、Excel 案例工作簿及 PPT 可编辑模板，结合业务技能生成 DOCX、XLSX、PPTX；桌面端随附 Python 和 Office 处理依赖。
- **启动异常与插件故障恢复**：结合启动和前端诊断定位问题，提供引导恢复、安全模式及修复 Agent 入口，尽量保留用户会话与配置。
- **工作台**：集中浏览、安装和打开工作台应用，支持市场安装与本地导入，并复用 Harness 会话。
- **Agent Preset 迁移**：通过 [`.dshpreset` 包](docs/preset-packages.md)导入导出自定义 Preset，安装前检查冲突并提示信任风险。
- **手机连接**：侧边栏配对后，通过局域网或可选公网隧道在手机上继续会话。
- **原生桌面体验**：自动管理 Harness 启停，集成系统目录选择、原生菜单与窗口；应用升级保留用户数据，并提供自动更新检查。

## Office 三件套

提供 Word、Excel、PPT 三种制作模式。选择模板并提供材料，即可让 Agent 按模板制作可继续编辑的文件。

- **Word**：沿用原生模板的版式与样式，适合通知、纪要、报告等文档，输出 DOCX。
- **Excel**：基于案例工作簿整理数据、制作分析与图表，输出 XLSX。
- **PPT**：内置 **16 套模板、192 种版式**，输出可编辑 PPTX，也支持导入个人模板。内置模板预览使用英文，另有中文源稿；预览语言不决定输出语言。

桌面端随附 Python 和 Office 处理依赖，无需另行安装这些运行环境。PPT 模板模式的自动提示词仅在当前会话启用该模式时生效。安全模式不加载 Office 和 PPT。

## 工作台

工作台把面向具体业务的操作界面与 Agent 会话结合起来，让常用任务不再只有聊天入口。

你可以在工作台市场浏览、收藏和安装应用，也可以导入本地开发的工作台。打开后，在业务界面中操作，并结合关联的 Agent 会话完成任务；安装或更新后，按界面提示重启即可加载。移除工作台不会删除已有会话和项目文件。

## 手机连接

侧边栏展开后，点击「连接手机」打开配对页，再扫描二维码。已经连上时，同一位置变为「管理手机连接」。Windows 也可以从标题栏「应用」菜单选择「连接手机…」。macOS 的「太极-dsh」菜单不包含这一项。

- WiFi 下扫码即可连接。
- 互联网隧道需要再输入电脑上显示的 6 位连接密码。默认是 5 分钟、只存在内存里的临时密码；只有在「连接手机」窗口勾选同意后，才会在本机生成长效密码。

Harness 本身始终运行在随机的 `127.0.0.1` 端口。手机访问由独立的配对 Bridge 提供。Cloudflare Quick Tunnel 是常态长连接路径；免费 Pinggy 是 Cloudflare 不可用时（如中国大陆）的备用通道，大约 60 分钟后失效。桌面端断开连接后，手机会话随即失效。

Cloudflare 启动失败时会尝试 Pinggy。若已显示 Cloudflare 配对链接，但手机无法打开，可点击“**扫码打不开？换一条线路**”切换到 Pinggy。

## 安全模式与故障恢复

如果第三方插件导致启动或页面渲染异常，太极-dsh 会结合 Runtime 与前端证据定位相关插件，并打开引导式恢复界面。

macOS 从「太极-dsh」菜单选择「以安全模式重启…」。Windows 从标题栏「应用」菜单选择同一项。安全模式暂时屏蔽第三方插件，同时保留 Agent、会话、模型配置和工作区。你可以在管理界面停用问题插件，再重启正常模式验证；停用不会删除插件和用户数据，之后可以重新启用。

恢复页面会检查插件是否有兼容更新；有可用版本时，可升级对应插件，安全模式还支持批量升级。

当正常界面无法进入时，也可以通过 `--safe-mode` 启动。例如 macOS：

```sh
open -a "太极-dsh" --args --safe-mode
```

## 本地数据与安全边界

- 会话与配置保存在本机用户数据目录，应用升级不会覆盖这些数据。
- 内置侧栏浏览器与应用权限隔离；普通外链交由系统浏览器打开。
- 手机通过扫码配对连接；互联网连接还需要输入电脑上显示的连接密码。
- Agent 的文件与命令操作受权限控制，请谨慎批准敏感操作，并只安装可信插件。

## 平台支持

当前安装包不代码签名。Windows 不校验 Authenticode，安装包完整性依赖 HTTPS 和 generic feed 的 sha512。

| 平台                | 分发形式          | 状态           |
| ------------------- | ----------------- | -------------- |
| macOS Apple Silicon | DMG/ZIP           | 支持           |
| macOS Intel         | DMG/ZIP           | 支持           |
| Windows x64         | NSIS 安装包       | 支持           |
| Windows ARM64       | —                 | 当前不支持     |
| Linux x64           | deb，本地资格验证 | 非正式发布渠道 |

Harness 包含目标平台原生依赖，因此每一种安装包都在对应操作系统与架构上构建。Linux 自动更新和应用回滚当前不可用。

## 开发与架构

欢迎参与贡献。工程说明已拆分为独立文档：

- [开发指南](docs/development.md) — 本地环境、验证、补丁维护与原生平台打包
- [运行架构](docs/architecture.md) — 启动流程、持久化数据、安全边界、故障恢复、手机连接与更新
- [发布手册](docs/release-runbook.md) — 签名与正式发布控制
- [Preset 包格式](docs/preset-packages.md) — 可移植 Agent Preset 契约

提交修改前请运行 `npm test`、`npm run typecheck` 和 `npm run build`，并实际操作受影响的应用流程。请勿在 Issue、日志、截图或测试数据中提交真实 API Key。

## 许可证

太极-dsh 采用 [MIT License](LICENSE) 开源，由陌上网络维护。

DeepSeek Harness 及其依赖仍遵循各自的上游许可证与商标规则。

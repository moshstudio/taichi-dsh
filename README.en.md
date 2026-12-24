<h1 align="center">
  <img src="docs/images/readme-logo-black-rounded.svg" width="64" alt="太极-dsh" valign="middle" />
  太极-dsh
</h1>

<p align="center">
  <strong>太极-dsh</strong> is a cross-platform desktop Agent app maintained by 陌上网络 on DeepSeek Harness.<br />
  Website: <a href="https://moshangwangluo.com">moshangwangluo.com</a> ·
  Source: <a href="https://github.com/moshstudio/taichi-dsh">github.com/moshstudio/taichi-dsh</a>
</p>

<p align="center">
  <a href="README.md">简体中文</a> · <a href="README.en.md">English</a> · <a href="README.ja.md">日本語</a> · <a href="README.ru.md">Русский</a> · <a href="README.es.md">Español</a> · <a href="README.pt.md">Português</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-171513.svg" /></a>
  <img alt="macOS" src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%7C%20Intel-171513.svg" />
  <img alt="Windows" src="https://img.shields.io/badge/Windows-x64-171513.svg" />
</p>

Built on DeepSeek Harness, with a built-in account and model gateway, plugin market, image and video studio, Word / Excel / PPT templates, web search, startup recovery, and workbenches.

## Download and updates

Installed macOS and Windows builds check for updates automatically. A release can roll out to a percentage of installs before it opens to everyone.

On Windows, the app downloads the installer and restarts only after you agree. On macOS, it opens the installer download link and does not replace the app in place. Published installers are also attached to [GitHub Releases](https://github.com/moshstudio/taichi-dsh/releases). Use [Issues](https://github.com/moshstudio/taichi-dsh/issues) for bugs and contributions.

## What 太极-dsh adds

DeepSeek Harness provides the Agent runtime, Web UI, and basic model access. 太极-dsh adds:

- **Account and model gateway**: sign in with a 太极 account and connect the model gateway. The official account page stays off.
- **Plugin market**: built-in `taichi-dshmarket` browses, installs, updates, and enables or disables plugins. The catalog comes from the 太极 gateway. It is adapted from upstream [dsh-market](https://github.com/dsh-market/dsh-market) v1.77.1 and can run beside the community package of the same origin.
- **Image and video**: text-to-image, image-to-image, text-to-video, and image-to-video, plus an infinite canvas, gallery, prompt templates, ecommerce sets, and outfit try-on.
- **Web search**: web search and fetch through the 太极 gateway.
- **Office templates**: native Word template editing, Excel example workbooks, and editable PPT templates, paired with business skills to create DOCX, XLSX, and PPTX. Python and Office processing dependencies ship with the desktop app.
- **Startup and plugin recovery**: startup and frontend diagnostics, guided recovery, Safe Mode, and a repair Agent entry point, designed to preserve user sessions and settings.
- **Workbenches**: browse, install, and open workbench apps through market installation or local import, reusing Harness conversations.
- **Portable Agent presets**: import and export custom presets as [`.dshpreset` packages](docs/preset-packages.md), with conflict checks and trust warnings before installation.
- **Phone access**: pair from the sidebar and continue sessions over the local network or an optional public tunnel.
- **Native desktop experience**: managed Harness startup and shutdown, system directory pickers, native menus and windows, user-data preservation across upgrades, and automatic update checks.

## Office suite

Word, Excel, and PPT modes let you choose a template and provide source material for the Agent to create editable files.

- **Word**: preserve native template layout and styles for notices, minutes, and reports, with DOCX output.
- **Excel**: organize data, analyses, and charts using example workbooks, with XLSX output.
- **PPT**: **16 built-in templates and 192 layouts** with editable PPTX output and support for importing personal templates. Built-in previews are English, with Chinese sources alongside them. Preview language does not determine output language.

Python and Office processing dependencies ship with the desktop app, so no separate runtime installation is needed. PPT template-mode instructions apply only when that mode is enabled for the current session. Safe Mode does not load Office or PPT.

## Workbenches

Workbenches combine task-specific business interfaces with Agent conversations, giving common workflows more than a chat-only entry point.

Browse, favorite, and install apps from the workbench market, or import a locally developed workbench. Use its business interface alongside the associated Agent conversations; after installation or updates, restart when prompted to load the changes. Removing a workbench preserves existing sessions and project files.

## Phone access

With the sidebar expanded, choose **Connect phone** to open the pairing page and scan the QR code. After a phone is connected, the same control becomes **Manage phone connection**. On Windows you can also choose **Connect Phone…** from the caption **Application** menu. The macOS **太极-dsh** menu does not include it.

- On Wi-Fi, scanning connects immediately.
- Over the internet tunnel, the phone enters a 6-digit pairing password shown only on the computer. By default the password is temporary (5 minutes, memory only). A durable password is created only after you opt in on the Connect Phone window.

Harness itself remains on a random `127.0.0.1` port. Phone access uses a separate paired bridge. Cloudflare Quick Tunnel is the usual long-lived remote path. Free Pinggy is the fallback when Cloudflare is unavailable (for example in mainland China) and expires after about 60 minutes. Disconnecting the phone from the desktop invalidates the mobile session.

If Cloudflare fails to start, the app tries Pinggy. If a Cloudflare pairing link appears but your phone cannot open it, choose **Can’t open? Try another link** to switch to Pinggy.

## Safe Mode and recovery

If a third-party plugin interferes with startup or rendering, 太极-dsh can identify the implicated plugin from runtime and frontend evidence and open a guided recovery surface.

On macOS, choose **Restart as Safe Mode…** from the **太极-dsh** menu. On Windows, choose the same item from the caption **Application** menu. Safe Mode temporarily blocks third-party plugins while keeping the Agent, sessions, model settings, and workspaces available. Disable a problematic plugin in the management screen, then restart normally to verify recovery. Disabling preserves the plugin and user data, and you can re-enable it later.

Recovery screens check for compatible plugin updates. When available, you can upgrade an affected plugin; Safe Mode also offers batch upgrades.

If the normal interface cannot be reached, start 太极-dsh with `--safe-mode`. On macOS:

```sh
open -a "太极-dsh" --args --safe-mode
```

## Local data and security

- Sessions and settings stay in your local user-data directory and are preserved across app upgrades.
- The built-in sidebar browser is isolated from application privileges; ordinary external links open in your system browser.
- Pair your phone by scanning the code; internet connections also require the pairing password shown on the computer.
- Agent file and command operations are subject to permission controls. Approve sensitive actions carefully and install only trusted plugins.

## Platform support

Current installers are not code-signed. Windows does not verify Authenticode. Installer integrity relies on HTTPS and the sha512 in the generic update feed.

| Platform            | Distribution             | Status                          |
| ------------------- | ------------------------ | ------------------------------- |
| macOS Apple Silicon | DMG/ZIP                  | Supported                       |
| macOS Intel         | DMG/ZIP                  | Supported                       |
| Windows x64         | NSIS installer           | Supported                       |
| Windows ARM64       | —                        | Not currently supported         |
| Linux x64           | deb, local qualification | Not an official release channel |

Harness includes target-native dependencies, so every installer is built on the matching operating system and architecture. Automatic update and application rollback are not available on Linux.

## Development and architecture

Contributions are welcome. Start with the public engineering documentation:

- [Development guide](docs/development.md) — setup, validation, patch maintenance, and target-native packaging
- [Architecture](docs/architecture.md) — runtime flow, persistent data, security boundaries, recovery, mobile access, and updates
- [Release runbook](docs/release-runbook.md) — signing and publication controls
- [Preset package format](docs/preset-packages.md) — portable Agent preset contract

Before submitting a change, run `npm test`, `npm run typecheck`, and `npm run build`, then exercise the affected real application flow. Never include real API keys in issues, logs, screenshots, or test data.

## License

太极-dsh is open source under the [MIT License](LICENSE) and is maintained by 陌上网络.

DeepSeek Harness and its dependencies remain subject to their respective upstream licenses and trademark policies.

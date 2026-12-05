# 未签名安装包更新指引

当前分发没有 Apple / Windows 代码签名。`unsigned` 是正式分发方式：安装包不签名，但会进入应用内更新通道。完整性靠 HTTPS，以及更新目录里 `latest.yml` / `latest-mac.yml` 的 sha512。macOS 可能提示无法验证开发者，Windows SmartScreen 可能拦截。

客户端只认网关策略返回的 HTTPS 目录，不再要求这个目录必须长在网关域名下。**现在这条 CI 仍把文件传到 ModelScope，并让索引里的地址指向网关：**

`https://taichi-gateway.moshangwangluo.com/updates/archive/<版本>/`

网关必须把 `/updates/` 代理到 ModelScope 仓库的 `releases/`。文件只放在 OSS、GitHub 或 Cloudflare、但策略仍返回上面这个地址时，客户端会向网关要包，不会自己改去外链。

## 一次性准备

1. GitHub Actions 变量与密钥：
   - `MODELSCOPE_REPO_ID`（当前为 `TomJerry/taichi-dsh-desktop`）
   - `MODELSCOPE_ENDPOINT`（当前为 `https://www.modelscope.ai`；国内站用 `https://modelscope.cn`）
   - `MODELSCOPE_TOKEN`（对应该站点用户中心的 AccessToken）
2. 在该 ModelScope 仓库创建 `releases/versions.json`，内容为 `{"versions":[]}`。没有这个文件时，发布会在写入历史索引前失败，不会把失败当成空历史。
3. 网关 `DESKTOP_UPDATE_UPSTREAM` 必须代理到**同一站点**上该仓库的 `releases/`（`.ai` 与 `.cn` 不互通），使下面三个地址能读到对应文件：
   - `/updates/latest/`
   - `/updates/archive/<版本>/`
   - `/updates/versions.json`
4. 密钥 `CRASH_ADMIN_TOKEN` 与网关 `DESKTOP_RELEASE_TOKEN` 相同。没有这个密钥时，安装包仍会上传，但不会写入灰度规则，已安装客户端不会自动收到更新。**当前运营选择：先不开灰度，因此先不配置该密钥。**
5. 飞书确认、UKey 和公证都不是这条流程的前置条件。

## 发一版

当前正式分发走 **unsigned**。版本号用比当前已安装版本更高的 SemVer，不要加 `v` 前缀，平台必须是 `all`。只打 macOS 或只打 Windows 会打包，但不会发布。

一键触发（未传版本时自动取现有最高版的下一 patch）：

```bash
npm run release:unsigned
# 或指定版本：
npm run release:unsigned -- 0.14.0
```

等价的手动命令：

```bash
gh workflow run release.yml --ref main -f mode=unsigned -f target=all \
  -f version=0.14.0 -f checks=standard
```

成功后 CI 会：

1. 创建或更新 GitHub Release，标题为「太极-dsh 0.14.0（未签名）」，供人工下载。
2. 把同一套安装包和 `latest.yml`、`latest-mac.yml` 上传到 ModelScope `releases/latest/`。
3. 再复制到 `releases/archive/0.14.0/`。
4. 把该版本追加进 `releases/versions.json`。已有版本不会重复追加。
5. 若配置了 `CRASH_ADMIN_TOKEN`，再为 `mac`、`mac-intel`、`windows` 写入 5% 灰度；当前不开灰度时会跳过这一步。手动检查更新会跳过百分比；自动检查只会命中分桶内的安装。

## 用户侧

- Windows：同意后按 feed 下载，再选择重启安装。不会校验 Authenticode。
- macOS：不在应用内替换，而是打开 `{feed}taichi-dsh-mac-arm64.dmg` 或 `taichi-dsh-mac-x64.dmg`。
- 历史版本来自 `versions.json`。回退同样使用其中的 `archiveUrl`。
- 开发包（`太极-dsh Dev`）不走这条更新。

## 扩大到全部安装

在有 `CRASH_ADMIN_TOKEN` 的环境执行，把 `5` 换成目标百分比：

```bash
node scripts/release/configure-rollout.mjs 0.14.0 100
```

## 改到 OSS、GitHub 或 Cloudflare

安装包和 `latest.yml` / `latest-mac.yml` 放到一个以 `/` 结尾的 HTTPS 目录。网关 `/v1/updates/check` 的 `feedUrl`，以及 `versions.json` 里该版本的 `archiveUrl`，都写成这个目录。客户端拒绝 `http:`、带账号密码、带查询参数或 hash、以及不以 `/` 结尾的地址。

这条 `unsigned` CI 不会自动改写发布地址。地址仍由仓库 `package.json` 的 `build.publish[0].url` 生成，当前是网关的 `/updates/latest/`，归档地址由其推导为 `/updates/archive/<版本>/`。

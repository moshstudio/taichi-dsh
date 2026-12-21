# 未签名安装包更新指引

当前分发没有 Apple / Windows 代码签名。`unsigned` 是正式分发方式：安装包不签名，但会进入应用内更新通道。完整性靠 HTTPS，以及更新目录里 `latest.yml` / `latest-mac.yml` 的 sha512。macOS 可能提示无法验证开发者，Windows SmartScreen 可能拦截。

已安装客户端读取网关 `/updates/latest/` 上的 `latest.yml` / `latest-mac.yml`。历史版本和回退使用 `versions.json` 里的 `archiveUrl`。**现在这条 CI 仍把文件传到 ModelScope，并让索引里的地址指向网关：**

`https://taichi-gateway.moshangwangluo.com/updates/archive/<版本>/`

网关必须把 `/updates/` 代理到 ModelScope 仓库的 `releases/`。文件只放在 OSS、GitHub 或 Cloudflare、但 latest 通道和索引仍指向网关时，客户端会向网关要包，不会自己改去外链。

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
4. 已安装且包含本次更新检查的客户端读取 `/updates/latest/`，发布 `latest.yml` / `latest-mac.yml` 后即可提示更新，不必再写网关发布规则。更早的安装包仍会请求 `/v1/updates/check`；那些旧客户端要收到更新，需要先手动装上新包，或临时补一条网关规则。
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
5. CI 仍可在配置了 `CRASH_ADMIN_TOKEN` 时写入旧的 5% 灰度规则，供尚未升级的旧客户端使用。新客户端不读这些规则。

## 用户侧

- Windows：同意后按 feed 下载，再选择重启安装。不会校验 Authenticode。
- macOS：不在应用内替换，而是打开 `{feed}taichi-dsh-mac-arm64.dmg` 或 `taichi-dsh-mac-x64.dmg`。
- 历史版本来自 `versions.json`。回退同样使用其中的 `archiveUrl`。
- 开发包（`太极-dsh Dev`）不走这条更新。

## 改到 OSS、GitHub 或 Cloudflare

当前客户端从网关 `/updates/latest/` 读取已发布通道。若要把安装包改放到其它 HTTPS 目录，需要同时改客户端读取的 latest 地址，以及 `versions.json` 里该版本的 `archiveUrl`。客户端拒绝 `http:`、带账号密码、带查询参数或 hash、以及不以 `/` 结尾的地址。

这条 `unsigned` CI 不会自动改写发布地址。地址仍由仓库 `package.json` 的 `build.publish[0].url` 生成，当前是网关的 `/updates/latest/`，归档地址由其推导为 `/updates/archive/<版本>/`。

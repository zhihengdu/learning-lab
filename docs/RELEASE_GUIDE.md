# 发布与维护规范

本仓库为 Monorepo，每个子项目独立维护版本号与发布节奏，不创建整个 Learning Lab 的全局版本号。本文档规定后续新增项目与发布版本的统一规范；历史 Tag 与历史 Release 保持不变。

## 1. Tag 命名

后续新版本统一使用：

```text
子项目目录名-vX.Y.Z
```

示例：

- `router-title-jump-v1.2.0`
- `instagram-downloader-v1.2.0`
- `api-debug-toolkit-v1.1.0`
- `qrcode-multi-scanner-web-v1.2.1`

历史 Tag（如 `v0.1.0`、`v0.2.0`、`v1.0.0`、`v1.0.0-web`、`v1.0.4-android`）保持不变。

## 2. 产物命名

后续新产物优先采用：

```text
项目名-版本号-平台-架构.扩展名
```

对于 HTML、VSIX 等无需区分平台与架构的产物，可省略相应部分。

不得为了符合新规范而重命名已经发布的历史产物。

## 3. Release 标题

统一格式：

```text
项目名称 · v主版本号.次版本号.修订号
```

需要区分平台时：

```text
项目名称 · 平台 · v主版本号.次版本号.修订号
```

项目名称以 `docs/release-projects.json` 中的 `name` 字段为准，必须在 Release 标题、根 README、子项目 README 与下载索引中保持一致。

当前展示名称对照：

| 子项目目录 | 展示名称 | 标题是否带平台 |
|---|---|---|
| `router-title-jump` | Router Title Jump | 否 |
| `api-debug-toolkit` | API Debug Toolkit | 否 |
| `vue-impact` | Vue Impact | 否 |
| `qrcode-multi-scanner-web` | 二维码数据接收端（Web/PWA） | 是（Web/PWA） |
| `qrcode-multi-scanner` | 二维码扫描器 | 是（Android） |
| `large-qrcode-transfer` | 大容量二维码文本传输工具 | 否 |
| `qrcode-transfer-web` | 大容量二维码文本传输工具（Web 生成端） | 否 |
| `instagram-downloader` | Instagram Downloader | 是（macOS） |
| `cocos-big-watermelon` | 合成大西瓜 | 是（Android） |

## 4. Release 正文模板

按以下顺序组织，不存在的小节可以省略：

```markdown
## 版本简介

## 下载文件

| 文件名称 | 支持平台 | 文件用途 | 下载 |
|---|---|---|---|

## 版本更新内容

### 新增功能
### 优化内容
### 修复问题

## 安装与使用

## 兼容性与已知限制

## 相关文档

## 历史版本
```

要求：

- 下载文件表格放在靠前位置，便于访问者快速找到产物。
- 更新内容使用简明列表，不重复堆积完整项目说明书。
- 保留重要的兼容性信息、安全限制、测试结果、未验证事项与安装要求。
- 未验证的功能不得写成已验证，不得虚构更新记录。
- 下载链接指向真实附件地址；校验文件单独列一行。

## 5. 发布流程

1. 确认子项目名称及版本号（展示名称与 `docs/release-projects.json` 一致）。
2. 确认真实构建产物存在且可安装/打开。
3. 创建独立 Tag：`<子项目目录名>-vX.Y.Z`。
4. 创建对应的独立 Release（一个子项目的一个版本对应一个独立 Release）。
5. 上传产物及校验文件（`SHA256SUMS.txt`，如有）。
6. 使用统一的 Release 标题与正文模板。
7. 更新根 README：在 `docs/release-projects.json` 的 `projects.<dir>.releases` 中登记新 Tag 与版本号。
8. 更新 `docs/RELEASES.md`：执行 `python3 scripts/update-release-index.py`。
9. 校验所有新增下载链接与 `SHA256SUMS.txt` 可访问。
10. 提交文档变更（`docs/`、`README.md`、必要时 `docs/release-projects.json`）。

不要统一提升所有子项目版本号，也不要创建整个 Learning Lab 的虚拟全局版本号。

## 6. 项目映射配置

`docs/release-projects.json` 是索引脚本的唯一配置来源，包含：

- `categories`：根 README 的项目分类与顺序。
- `projects`：子项目目录名 → 展示名称、简介、支持平台、文档路径、已知 Release 列表。
- `release_overrides`：历史 Tag 的归属、版本号、产物平台与用途说明；历史混合 Release 通过 `mixed: true` 与 `projects` 子映射拆分到各自子项目。
- `unreleased_tags`：存在但无对应 Release 的历史 Tag 说明。

新增子项目时：

1. 创建子项目目录与 README。
2. 在 `projects` 中登记条目，并加入某个 `categories[].projects` 列表。
3. 运行 `python3 scripts/update-release-index.py`。

## 7. 索引脚本

```bash
# 使用 gh CLI 获取全部 Release（自动分页）并刷新 README.md 与 docs/RELEASES.md
python3 scripts/update-release-index.py

# 使用预先导出的 JSON（离线 / 可复现）
gh api --paginate --slurp "repos/zhihengdu/learning-lab/releases?per_page=100" > /tmp/releases.json
python3 scripts/update-release-index.py --releases-json /tmp/releases.json

# 仅校验文档是否与 Release 同步（不同步返回退出码 1）
python3 scripts/update-release-index.py --check
```

脚本只读取 GitHub Releases，不会上传、删除或修改任何远程 Release；不覆盖 README 中 `<!-- AUTO:...:START/END -->` 标记之外的内容；重复运行结果一致。

## 8. 历史混合 Release

历史 Release `v1.0.0` 同时包含 `large-qrcode-transfer` 与 `router-title-jump` 两个子项目的产物。处理原则：

- 保留原始 Release、Tag 与全部附件，不删除、不拆分、不重新上传。
- 在 Release 正文与 `docs/RELEASES.md` 中按实际归属项目分组记录。
- 历史 Tag 保持不变；自后续版本起，每个子项目的一个版本对应一个独立 Release。

## 9. 二维码 Web/PWA 发布验收

1. 从默认分支的 [Pages 工作流](https://github.com/zhihengdu/learning-lab/actions/workflows/deploy-pages.yml) 选择目标 SHA，确认 verify、deploy 均成功。核对[在线版本](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/version.json)和实际部署的 SHA。客户端运行时、线上元数据及同次 CI 的接收端 ZIP 与单文件须共享 Build ID。仓库中提前生成的 dist 和本地单文件副本不能用于正式发布。
2. 运行 `node scripts/prepare-qrcode-compat.mjs`，再以 `QR_EXPECT_COMMIT=<部署 SHA>` 运行 `node qrcode-multi-scanner-web/tests/e2e/public-pwa.mjs`，核验公开站点、历史二维码、诊断样例与离线恢复。手机安装使用 [Pages 扫码入口](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/)，[安装与升级说明](../qrcode-multi-scanner-web/README.md#手机安装与升级)适用于主屏幕 PWA。
3. 将同一运行的 qrcode-web-release 下载至独立目录。运行 `node scripts/verify-qrcode-release.mjs <目录>` 和 `node scripts/verify-qrcode-pwa-release.mjs <目录>/qrcode-multi-scanner-web`。核对 SHA256 和版本后仅发布有变更的项目。将 Tag 指向已部署提交，草稿经附件核对后再公开。
4. 公开后重新下载三个附件，逐字节比较 CI 文件，复跑接收端产物测试，最后登记 Tag、附件和在线入口，刷新索引并执行 `python3 scripts/update-release-index.py --check`。

## 二维码项目自动发布（2027-01-02）

保持单个 deploy-pages.yml 工作流的依赖链：verify → deploy → online → publish。verify 使用 npm ci、锁定的 Chromium/WebKit，运行完整历史和独立原文回归；deploy 只有必要测试通过后执行；online 从线上生成端导出真实 PNG，独立识图确认 d/n，再经线上图片和摄像头视频入口核对原文、复制和 TXT。

publish 仅在默认分支工作，读取本次 verify 上传的 release-manifest.json、HTML、PWA ZIP 和 SHA256。scripts/publish-qrcode-release.py 检查必要 jobs、提交和线上 Build ID，创建草稿并上传缺少的附件，重新下载并运行 HTML/ZIP 后才公开；公开后再下载校验。已公开同版本不修改附件，已存在 Tag 必须指向正确提交。中断后可重新运行失败 jobs，保留已经上传且 SHA256 相同的草稿附件。

新增项目版本时更新 package.json / lock、CHANGELOG 和项目说明后正常推送；生成端没有代码变更时保持 1.1.0，脚本保留已发布版本。首次使用前确保仓库 Actions 默认 GITHUB_TOKEN 可获得工作流声明的 contents:write；Pages 部署只在 deploy job 拥有 pages:write / id-token:write。

同一工作流完成 Pages 和 Release，不依赖 GITHUB_TOKEN 推送 Tag 再触发其他工作流。发布后运行既有 update-release-index.py，机器人仅提交 README.md 和 docs/RELEASES.md；这些路径不触发二维码构建，且 GITHUB_TOKEN 提交不再触发流水线，避免循环。并发远程提交通过正常 rebase 合并，冲突时失败保留现场，禁止 force push。

历史 Release 整理用 python3 scripts/maintain-release-notes.py 预览，--apply 才应用。按 release-projects.json 的项目映射和实际 Release Assets 生成中文说明，保留原始正文档案、更正链接，并核对附件 ID、大小、digest 和发布时间未变；不修改 Tag 或历史二进制。

Android/iOS 安装入口为在线扫码 PWA，ZIP 是自主部署目录，HTML 受本地浏览器权限限制，APK 属于独立原生 Android 项目。仓库 Latest 不能代表所有项目，下载中心分别标注稳定版。

### 草稿续发与部署身份

公开前用已授权的 Release 列表找到草稿，再用数字 ID 回读。公开 Tag 查询在此阶段可能返回 404。已有附件的草稿必须使用原运行的 qrcode-web-release 和对应部署提交，逐个校验已有文件，只补缺失项。若附件摘要不符，停止发布并调查来源。空草稿在 Tag 尚不存在时才可调整目标提交。

只修改文档、发布脚本或工作流的 push 仍执行完整 verify，保留当前 Pages 与正式附件共同的 Build ID。应用、协议或构建代码变动仍走部署、线上验证及发布。需要明确重建时可手动运行 Pages 工作流，重新构建会产生新 Build ID，不会重写公开附件。

### 二维码 Web 历史下载

发送端和接收端各展示一个当前正式 Release。保留历史 Git Tag 和源码记录。仅在新版本公开下载验证完成且已迁移旧附件的测试依赖后，才整理对应项目的旧 Release。原生 Android 和 Electron 各自独立。

`scripts/fixtures/qr-upgrade.tar` 为旧接收端升级测试数据，收录原始的 1.0.0、1.2.0 和 1.2.1 部署包。测试从各包提取同版 single.html，逐一核对原发布的 ZIP 和 HTML SHA256。此文件不进入 Pages 或 Release。生成端 1.1.0 仍从正式 Release 下载，后续替换该版本前也要保留对应的回归数据。

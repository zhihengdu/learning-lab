# 二维码 Web 迭代接力记录

更新时间：2027-01-01（Asia/Shanghai）。压缩上下文或切换模型后先读本文。

## 初始状态与隔离

- 原工作区 `/Users/weicheng/code/learning-lab`，分支 `master`，初始 SHA `575a2f41ee0fe77cf43a8f54227e202c1af9e477`。最新 fetch 后 master 与 origin/master 仍一致；默认分支 master。
- 独立 worktree `/Users/weicheng/code/learning-lab-qrcode-web`，开发分支 `feat/qrcode-web-compression`。
- 原工作区小说阅读器等有无关未提交修改，保留原样；未 stash/reset，未修改或提交这些文件。合并前另存状态与 diff 供前后对照。
- 用户已授权开发、测试、构建、commit、合入 master、push、Actions、两个独立 Release 和 Pages。gh 已认证，仓库 push/admin 权限可用。没有适用 AGENTS.md。

## 原有结构与版本

- 生成端：Vite 6 / qrcode 1.5.4 / singlefile，src/main.js + index.html + src/style.css；输出 dist/index.html 和中文名单 HTML。源码与历史 Release 均 1.0.0（tag v1.0.0-web），本次升 1.1.0。
- 接收端：Vite 6 / pako 2.1 / zxing-wasm 3.1.9，protocol/session/camera/scanner/Worker/offline 分层，标准 PWA + 单文件。原源码 1.1.0、历史正式 Release 1.0.0，本次升 1.2.0。
- 已有 deploy-pages.yml 部署接收端。本次增量增加生成端入口与先测试后部署，保留其他入口。
- 遵循 docs/RELEASE_GUIDE.md：新 tag `<子项目>-vX.Y.Z`，版本独立；发布后登记 docs/release-projects.json，再运行 scripts/update-release-index.py。

## 已确认协议

1. 历史 Web/桌面实际 UI：每片最多 1200 UTF-8 字节，按码点切分，无编号/总数/会话/校验，只能按扫码顺序拼接。相同内容有歧义，保留显式追加。Android 原生也只有文本顺序接收。
2. 历史桌面 JSON：app=large-qrcode-transfer、version=1.0、id/index(1起)/total/checksum/data；整体 gzip + Base64、MD5 校验完整 Base64 字符串。解析器保留；原生/桌面项目未修改。
3. 新协议：`QRT:1|session|compression|encoding|index|total|size|crc32|payload`；会话 16 hex，n=无压缩、d=raw DEFLATE level 6、u=无填充 Base64URL；数字为规范 base36，CRC32 对原始 UTF-8；整体压缩编码后分片。正式定义见 docs/qrcode-web-protocol.md，唯一源码 qrcode-web-shared/protocol.js/planner.js，独立测试向量 vectors.json。
4. 不按 Base64 外观猜测协议。严格限制字段、实际解压输出、会话和累计大小；无效 UTF-8、CRC/长度错误不输出恢复结果。原文 2 MiB、单帧 4096 B、编码 3 MiB/任务、累计 8 MiB、4 会话、8192 片。

## 已完成阶段

- [x] 分析源码、历史协议、发布规范与远端，隔离用户修改。
- [x] 共享协议、固定向量、生成端默认智能压缩/旧模式/真实容量/Worker/按需图片/统计/播放/导出。
- [x] 接收端自动解压、旧协议兼容、进度/排序/去重/缺片/校验/会话隔离、可选 30 分钟 IndexedDB 恢复（默认关闭）。
- [x] 摄像头生命周期修复，单文件 WebKit Worker 和图片 FileReader 本地降级、移动端布局和复制/分享降级。
- [x] 全套自动化、8 类 benchmark、正式构建、许可证、离线审计、PWA 更新与打包后运行验证。
- [x] 两端 README/CHANGELOG/版本、根介绍、协议和实测报告；扩展现有 Actions 工作流。
- [ ] Git Commit、合入 master、远程 Push。
- [ ] 本次远端 Actions、Pages、从成功 CI 下载并核验发布产物。
- [ ] 两个正式 Release、下载校验、发布索引、最后文档提交。

## 实际命令与结果

- git status / branch / remote / log -10 / fetch origin --tags 与 gh auth status / repo view / release list --limit 100 均成功。最新查询仍为 9 个历史 Release，目标新 tag 尚不存在。
- Node 20.20.2 / npm 10.8.2；两端锁定依赖已安装。
- `node scripts/test-qrcode-web.mjs`：20 步骤退出 0，**344 通过、0 失败、0 跳过**。生成端 Node 76，接收端 Node 40；其余为 UI/真实 QR/Chromium/WebKit/相机模拟/离线/PWA/产物校验。原始摘要与覆盖说明在 docs/qrcode-web-reports/local-test-summary.json、validation.md。
- `npm run benchmark --prefix qrcode-transfer-web`：8 例全部无损，实际矩阵，同一 QRT/1 均衡 M/≤V25 关闭压缩 vs 开启。中文文章 10→6（40%）、JSON 53→4（92.45%）、JS 18→7（61.11%）、SQL 39→2（94.87%）、HTML 58→1（98.28%）、日志 42→3（92.86%）、高重复 65→1（98.46%）、随机字符串 47→39（17.02%）。完整字节/耗时/版本见 benchmark.json/.md。
- 许可证末尾空行规范化后重新构建，离线审计 19/19 与打包实际运行 8/8 再次通过。附加核验曾遇系统 Chrome 建立 context 卡住，终止本次测试进程后一次重试通过（原全套 344 项此前已通过）；未修改断言或跳过。
- `git diff --check` 通过；工作流 YAML 已解析。运行时不使用 CDN，不依赖浏览器 CompressionStream/DecompressionStream/BarcodeDetector。
- 以前失败的用例已修复复测；保留原断言，旧纯文本重复内容 fixture 使用既有显式追加解决协议歧义；没有删测试或跳过失败。

## 当前本地产物

以下为本机构建，仅供复验；正式 Release 将使用通过 Actions 的确切提交所产出附件。

- `qrcode-multi-scanner-web/SHA256SUMS.txt`：207 B
- `qrcode-multi-scanner-web/qrcode-multi-scanner-web-1.2.0-pwa.zip`：1,221,652 B
- `qrcode-multi-scanner-web/qrcode-multi-scanner-web-1.2.0.html`：1,521,185 B
- `qrcode-transfer-web/SHA256SUMS.txt`：193 B
- `qrcode-transfer-web/qrcode-transfer-web-1.1.0.html`：181,472 B
- `qrcode-transfer-web/qrcode-transfer-web-1.1.0.zip`：63,760 B

## 修改文件清单

- `.github/workflows/deploy-pages.yml`
- `README.md`
- `docs/qrcode-web-protocol.md`
- `docs/qrcode-web-reports/benchmark.json`
- `docs/qrcode-web-reports/benchmark.md`
- `docs/qrcode-web-reports/local-test-summary.json`
- `docs/qrcode-web-reports/validation.md`
- `docs/qrcode-web-upgrade-progress.md`
- `qrcode-multi-scanner-web/.gitignore`
- `qrcode-multi-scanner-web/CHANGELOG.md`
- `qrcode-multi-scanner-web/README.md`
- `qrcode-multi-scanner-web/THIRD_PARTY_NOTICES.txt`
- `qrcode-multi-scanner-web/dist/THIRD_PARTY_NOTICES.txt`
- `qrcode-multi-scanner-web/dist/assets/index-CSpmS3vP.js`
- `qrcode-multi-scanner-web/dist/assets/index-DXqjgLJK.js`
- `qrcode-multi-scanner-web/dist/index.html`
- `qrcode-multi-scanner-web/dist/single.html`
- `qrcode-multi-scanner-web/dist/sw.js`
- `qrcode-multi-scanner-web/index.html`
- `qrcode-multi-scanner-web/package-lock.json`
- `qrcode-multi-scanner-web/package.json`
- `qrcode-multi-scanner-web/scripts/build.mjs`
- `qrcode-multi-scanner-web/src/camera.js`
- `qrcode-multi-scanner-web/src/decode-engine.js`
- `qrcode-multi-scanner-web/src/decode.worker.js`
- `qrcode-multi-scanner-web/src/file.js`
- `qrcode-multi-scanner-web/src/main.js`
- `qrcode-multi-scanner-web/src/protocol.js`
- `qrcode-multi-scanner-web/src/scanner.js`
- `qrcode-multi-scanner-web/src/session.js`
- `qrcode-multi-scanner-web/src/storage.js`
- `qrcode-multi-scanner-web/tests/camera-lifecycle.test.mjs`
- `qrcode-multi-scanner-web/tests/e2e/compression.mjs`
- `qrcode-multi-scanner-web/tests/e2e/real-generator.mjs`
- `qrcode-multi-scanner-web/tests/e2e/run.mjs`
- `qrcode-multi-scanner-web/tests/session.test.mjs`
- `qrcode-multi-scanner-web/vite.config.single.js`
- `qrcode-multi-scanner-web/二维码接收工具-单文件版.html`
- `qrcode-transfer-web/CHANGELOG.md`
- `qrcode-transfer-web/README.md`
- `qrcode-transfer-web/THIRD_PARTY_NOTICES.txt`
- `qrcode-transfer-web/copy-dist.mjs`
- `qrcode-transfer-web/index.html`
- `qrcode-transfer-web/package-lock.json`
- `qrcode-transfer-web/package.json`
- `qrcode-transfer-web/src/main.js`
- `qrcode-transfer-web/src/plan.worker.js`
- `qrcode-transfer-web/src/style.css`
- `qrcode-transfer-web/src/transfer.js`
- `qrcode-transfer-web/test/benchmark.mjs`
- `qrcode-transfer-web/test/protocol.test.mjs`
- `qrcode-transfer-web/test/smoke.mjs`
- `qrcode-transfer-web/大容量二维码文本传输工具.html`
- `qrcode-web-shared/.gitignore`
- `qrcode-web-shared/licenses/zxing-cpp.txt`
- `qrcode-web-shared/licenses/zxing-wasm-cpp.txt`
- `qrcode-web-shared/notices.mjs`
- `qrcode-web-shared/package.json`
- `qrcode-web-shared/planner.js`
- `qrcode-web-shared/protocol.js`
- `qrcode-web-shared/vectors.json`
- `scripts/build-qrcode-pages.mjs`
- `scripts/check-qrcode-artifacts.mjs`
- `scripts/package-qrcode-web.mjs`
- `scripts/test-qrcode-web.mjs`
- `scripts/verify-qrcode-release.mjs`

## 限制、取舍与下一步

- 没有 Android/iOS 真机，WebKit 自动化不代表真机通过；待测清单见两端 README 与 validation.md。
- 不增加 Base45：本次固定 byte mode 与 Base64URL，已有真实二维码测试覆盖；未证明字母数字模式端到端收益，避免新增第二套编码复杂性。生成端原本没有 PWA，本次保留完整单文件；接收端继续单文件与 PWA。
- WebKit 旧版 Playwright 的 setOffline 会破坏本地 FileReader，故新离线测试关闭源站服务器，单文件阻断 HTTP(S)，不是跳过。
- 下一步：审查并选择性提交，安全 ff-only 合入原 master，Push；等待必要 CI/Pages 成功后下载 CI 附件验 SHA256/运行，再创建两个正式 Release，更新发布索引并提交。

## Release 状态

尚未 Commit/Push，未创建新 tag/Release。拟 tag：qrcode-transfer-web-v1.1.0、qrcode-multi-scanner-web-v1.2.0；发布前再次检查是否存在。

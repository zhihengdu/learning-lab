# 二维码 Web 正式交付记录

日期：2027-01-01（Asia/Shanghai）。源码、测试、构建、master 推送、Actions、Pages 和两个独立 Release 已完成。本记录与发布索引随独立文档提交同步。

## 版本与提交

| 项目 | 迭代前源码 | 本次源码及 Release | 上一正式 Release |
|---|---|---|---|
| qrcode-transfer-web | 1.0.0 | 1.1.0 | 1.0.0 / v1.0.0-web |
| qrcode-multi-scanner-web | 1.1.0 | 1.2.0 | 1.0.0 / qrcode-multi-scanner-web-v1.0.0 |

功能提交：[8dbddd610926dd68151ecf57cb87747f70ef9a66](https://github.com/zhihengdu/learning-lab/commit/8dbddd610926dd68151ecf57cb87747f70ef9a66)，已 ff-only 合入 master 并 SSH push。原工作区的小说阅读器等未提交修改完整保留，合并前后 status 与小说阅读器 diff 逐字节一致。未修改其他子项目源码。

## 算法与功能

两个 Web 应用直接共享 qrcode-web-shared/protocol.js 与 planner.js。pako 2.1.0，raw DEFLATE level 6，无填充 Base64URL，原文 UTF-8 长度与 CRC32。QRT/1 有独立前缀、版本、会话、算法/编码、编号/总数、长度、校验和载荷。整体压缩编码后分片；关闭或旧版模式不调用压缩器。

- 生成端首次智能压缩默认开启、选择记忆、真实矩阵候选比较与无收益回退、旧版兼容模式、原始/压缩/编码/协议大小与压缩率/节省字节及优化前后张数统计。
- 稳定 Q/≤V20、均衡 M/≤V25（默认）、高容量 M/≤V35，失败降容量重算。Worker 与取消旧任务，按需 PNG 且缓存最多 3 张。保留循环、暂停/继续、前后翻页、速度/进度、PNG 导出，增加复制原文。
- 接收端单次/连续/图片识别，自动解码解压；新协议排序、乱序/去重、缺失编号/进度、会话隔离与切换提示、CRC/长度验证、完成状态，复制/TXT 导出/可用时分享、清空当前任务。
- 可选 IndexedDB 恢复默认关闭，未完成协议分片逻辑有效期 30 分钟，完成清理并可手动清缓存。原文 2 MiB、单帧 4096 B、编码 3 MiB/任务、累计 8 MiB、4 会话、8192 片；流式限制真实解压输出，拒绝损坏、非法 UTF-8、压缩炸弹，不提前恢复缺片数据。
- 摄像头用户交互启动、后置优先、并发授权与后台/销毁资源释放；移动布局、安全区、复制/下载降级。保留 ZXing WASM，Worker/Blob 受限时本地降级。不依赖 CompressionStream、DecompressionStream、BarcodeDetector 或运行时 CDN。
- 生成端完整单文件，接收端单文件/PWA；本地依赖与必要许可证齐全。SW 内容哈希预缓存与安全更新保留。扩展原 Pages 工作流，先完整测试再部署，并上传报告和 Release 产物，仅相关路径触发。

## 兼容矩阵

| 输入 | 新 Web 1.2.0 | 旧 Web 1.0/1.1 | Android 原生 |
|---|---|---|---|
| 普通文本 / 旧纯文本分片 | 支持，顺序拼接 | 支持 | 支持 |
| 历史 JSON gzip+Base64+MD5 | 自动恢复 | 支持 | 仅显示 JSON |
| QRT/1 压缩 / 未压缩 | 自动恢复、排序、去重、校验 | 不能自动恢复 | 不能自动恢复 |
| 新生成端旧版兼容模式 | 支持 | 支持 | 支持 |

旧纯文本不能乱序恢复或判断完成，相同内容的有效片需显式追加。旧程序不具备新协议解压能力。CRC32/历史 MD5 检测损坏，不认证来源。

# 二维码压缩实测

环境：darwin arm64，Apple M2，Node v20.20.2。raw DEFLATE level 6，Base64URL，均衡模式 M / ≤V25。二维码数量与版本由 qrcode 库实际创建矩阵验证；耗时为本次一次运行，非设备扫码耗时。

原始 QR 指同一 QRT/1 协议关闭压缩的候选，与开启压缩使用相同档位、纠错和白边，不是历史 1200 字节纯文本版本。中文文章取本仓库中文协议技术文档，JavaScript 取生成端源码；其余为脚本内可复现合成数据。高重复样本的高收益不代表所有真实文件。

| 数据 | 原文 B | DEFLATE B | 编码 B | 协议 B | 原始 QR | 压缩 QR | 选中 QR | 减少 | 版本 / ECC | 压缩 ms | 解压 ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|
| 中文文章 | 7007 | 3734 | 4979 | 264 | 10 | 6 | 6 | 40% | V12–25 / M | 5.015 | 2.688 |
| JSON | 37181 | 2259 | 3012 | 176 | 53 | 4 | 4 | 92.45% | V10–25 / M | 0.55 | 1.442 |
| JavaScript | 12331 | 4352 | 5803 | 308 | 18 | 7 | 7 | 61.11% | V9–25 / M | 0.632 | 0.904 |
| SQL | 27090 | 1187 | 1583 | 88 | 39 | 2 | 2 | 94.87% | V21–25 / M | 0.308 | 1.004 |
| HTML | 40800 | 278 | 371 | 44 | 58 | 1 | 1 | 98.28% | V16–16 / M | 0.407 | 0.696 |
| 日志 | 29490 | 1825 | 2434 | 132 | 42 | 3 | 3 | 92.86% | V19–25 / M | 0.413 | 1.064 |
| 高重复文本 | 46000 | 163 | 218 | 44 | 65 | 1 | 1 | 98.46% | V12–12 / M | 0.341 | 1.531 |
| 随机字符串 | 32768 | 27206 | 36275 | 1759 | 47 | 39 | 39 | 17.02% | V12–25 / M | 4.398 | 3.406 |

全部用例通过生成端→接收端逐字节还原。短文本 x 无数量/密度收益时回退（由单元测试验证）。结果不代表物理摄像头识别率；未通过降低纠错等级获得收益。


Linux Node 22 独立结果见 [ci-benchmark.md](ci-benchmark.md)。

## 实际验证

| 验证 | 通过 | 失败 | 跳过 |
|---|---:|---:|---:|
| 本地完整 20 步 | 344 | 0 | 0 |
| GitHub Actions 完整 20 步 | 344 | 0 | 0 |
| 公开 Pages / 真实 PNG / 离线重启 | 8 | 0 | 0 |
| 正式下载附件 / SHA256 / 实际运行 | 8 | 0 | 0 |

本地与 CI 是同一套检查的两次执行，不相加为新的用例数量。生成端 Node 76，接收端 Node 40；其余包含原测试、真实 PNG→ZXing、Chromium/WebKit、移动 viewport、1 KiB 至 1 MiB 与超过 2 MiB、恶意输入、单文件、PWA 离线/更新、权限与相机模拟。没有删除或跳过失败用例，先前问题已修复。

主要命令：node scripts/test-qrcode-web.mjs；npm run benchmark --prefix qrcode-transfer-web；node scripts/verify-qrcode-release.mjs 下载附件目录；python3 scripts/update-release-index.py --check（通过）。[验证详情](validation.md)、[本地摘要](local-test-summary.json)、[CI 摘要](ci-test-summary.json)。

[Actions 53146146105](https://github.com/zhihengdu/learning-lab/actions/runs/53146146105) 对上述确切提交的 verify（3m21s）和 deploy（13s）均 success，Ubuntu 24.04 / Node v22.23.5。Release 直接使用该次成功运行的 qrcode-web-release artifact，草稿与正式附件均回读核验。

## Release 与实际产物

- [生成端 qrcode-transfer-web-v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-transfer-web-v1.1.0)
- [接收端 qrcode-multi-scanner-web-v1.2.0](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-multi-scanner-web-v1.2.0)

两个 annotated Tag 均由 GitHub API 核对，实际指向功能提交 8dbddd610926dd68151ecf57cb87747f70ef9a66，为正式 Release，未覆盖历史版本。

| 文件 | 大小 B | SHA256 |
|---|---:|---|
| qrcode-transfer-web / [SHA256SUMS.txt](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-transfer-web-v1.1.0/SHA256SUMS.txt) | 193 | eab6de51e16a6f445b22e5375b912a15fea3c67d4b866170914ffade48244bdf |
| qrcode-transfer-web / [qrcode-transfer-web-1.1.0.html](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-transfer-web-v1.1.0/qrcode-transfer-web-1.1.0.html) | 181,472 | dc6a1222b01ec6f8d67542b4a7bfb26f5c809f193337d201d44bc17558440a99 |
| qrcode-transfer-web / [qrcode-transfer-web-1.1.0.zip](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-transfer-web-v1.1.0/qrcode-transfer-web-1.1.0.zip) | 63,760 | e341a2ec3a7f3dace6b4bafe79b156fcc7ef4490bdc3f2ec33d3064457cd4e98 |
| qrcode-multi-scanner-web / [SHA256SUMS.txt](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.0/SHA256SUMS.txt) | 207 | 58e7830689bb5229d60c78d329cd4677fcfe63ff3383438681dcb89517580a88 |
| qrcode-multi-scanner-web / [qrcode-multi-scanner-web-1.2.0-pwa.zip](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.0/qrcode-multi-scanner-web-1.2.0-pwa.zip) | 1,221,652 | 85a28ec1514ecace408ced9da56598dfebf7513e20f6b52c8a2a27ff6de150d1 |
| qrcode-multi-scanner-web / [qrcode-multi-scanner-web-1.2.0.html](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.0/qrcode-multi-scanner-web-1.2.0.html) | 1,521,185 | ac9508fccc4be6ee9e1593f29cd7e6d022ebe95fff5f2ccb7e288bb259a7569a |

6 个正式附件均完整下载、SHA256 通过、与 CI 逐字节一致。5 个经公开未认证 HTTPS GET，PWA ZIP 直链在当前网络有限重试超时，改用 GitHub CLI 从正式 Release 成功下载。未把直链超时标为通过。正式下载产物再次运行 8 项核验通过，见 [发布核验](release-validation.json)。

根 README、docs/RELEASES.md、docs/release-projects.json 已按既有脚本刷新，两个项目版本独立。脚本按既有配置同步根索引未发布条目的排序/简介差异，未修改这些子项目源码或配置项。

## Pages 与平台边界

- [生成端 Pages](https://zhihengdu.github.io/learning-lab/qrcode-transfer-web/) 和 [接收端 Pages](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/) 实际访问新版；7,142 B 内容生成 4 张 QR，乱序/重复后无损恢复，PWA 断网重载仍能识别。
- SW 精确作用域为 https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/ 。单文件阻断外部网络，新的 WebKit PWA 用关闭源站验证断网，避免旧版 Playwright offline 标志损坏 FileReader 的模拟限制。
- Chromium、桌面 WebKit、移动 viewport 自动化通过；没有 Android/iOS 真机，未运行 macOS Safari 应用、Windows Chrome/Edge 或 Android WebView。
- Android Chrome / iOS Safari 用 HTTPS 并点击授权相机，或选择图片。iOS PWA：Safari 分享 → 添加到主屏幕 → 首次从图标联网启动并确认离线就绪 → 断网使用。iOS 文件 App 预览不保证 JS 或相机权限，无法由网页绕过系统限制。

## 未实施增强与待验证

Base45 未加入：本次采用真实图片验证的 byte mode + Base64URL，未确认字母数字模式端到端收益，避免第二套编码复杂性。生成端原无 PWA，本次继续完整离线单文件；接收端保留 PWA。

真机待验：Android/iOS 授权与后置镜头、对焦/反光低光、相册 HEIC/旋转、主屏幕安装、系统回收缓存、分享、WebView、Windows 应用和长时发热。WebKit 自动化不是 iOS 真机通过。原文限制 2 MiB，高熵文本仍可能有许多 QR；恢复分片不是加密，到期记录下次访问清理。

GitHub 平台有现用 Actions Node 20 运行时弃用提示并自动改用 Node 24；应用 Node 22 的测试与部署成功。完整修改清单和接力见 [开发记录](../qrcode-web-upgrade-progress.md)。

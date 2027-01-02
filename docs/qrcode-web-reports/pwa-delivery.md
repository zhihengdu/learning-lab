# 二维码 Web/PWA 1.2.2 交付报告

日期：2027-01-02。[正式版 1.2.2](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-multi-scanner-web-v1.2.2) 已发布。手机真机仍待验证。1.2.1 的原报告已归档为 pwa-delivery-1.2.1.md。

## 一、真实问题根因

本轮先读取真实远程、下载正式附件并校验固定 SHA256，再用真实生成端 1.1.0 导出的 PNG，进入历史扫码端正式图片和摄像头入口。

已确证两项 1.2.1 缺陷，Chromium 与 WebKit 均独立复现：

1. 接收任务已达四个时，新多帧被 ScanSession 拒收；main.js 的 handleDecoded 仍进入 setSingleResult，renderSinglePanel 的多帧分支默认显示 rawText 且保持复制可用。结果把 QRT:1 分片当成单次结果。这是拒收分支的结果渲染缺陷。
2. 已接收单帧任务 A，再接收独立单帧任务 B，用户取消切换旧活动任务时，单次面板显示 B，但 currentResultText 始终读取 session.activeTask A；一键复制和 TXT 实际内容均为 A。分享使用相同出口，有同一数据源缺陷。旧附件的复制/TXT 错误已真实验证，分享旧缺陷由代码调用链确认。

正常压缩路径未复现手机报告：Ego 正式站点 4,770 字节 d PNG 经正式 1.2.1 图片入口恢复一致；两引擎正常单帧压缩摄像头路径也一致。上述两个缺陷是否触发了用户手机原反馈，尚未确证，不能描述成唯一原因。

旧 PWA 缓存：1.0.0 对 QRT/1 显示协议文本，1.2.0 单次多帧入口有历史缺陷，真实附件与缓存环境已观测。用户手机是否仍由这些旧构建控制，待手机诊断确认；没有清理用户缓存。1.2.1 正式站点观测 Build ID 为 1.2.1-e6745233-285682ddd4，页面与 SW 一致。

先前测试遗漏了“四任务拒收后多帧显示”和“多个单帧显示 B、活动任务仍为 A”的组合。旧测试的单个任务成功、自检或 inflateRaw 成功不能覆盖这两个最终出口。

### 完整调用链十四项检查

| 项目 | 实际结论 |
|---|---|
| 1 单次直接显示字符串 | 1.2.1 正常压缩分支恢复原文；拒收多帧分支确有原协议泄露，已修复 |
| 2 摄像头绕过协议 | 两模式均通过 handleDecoded → ReceiveController → ScanSession |
| 3 Worker / 图片不同 | 均由 Scanner 返回像素识别结果，进入同一入口；正式回归核验 |
| 4 原文被覆盖 | 正常恢复未发现覆盖；拒收/多任务出口的问题已独立修复 |
| 5 暂停丢首帧 | 1.2.1 正常路径先接收再连续；保留，新增双引擎视频回归 |
| 6 异步未等待 | Scanner.decode 被 await；会话恢复同步完成后才输出，无悬空解压 Promise |
| 7 合并前解压 | 仅收齐后按序连接，随后 Base64URL / Raw DEFLATE / 长度 / CRC32 / UTF-8 |
| 8 协议失败回退 | QRT 保留前缀严格报错，未知版本为 UNSUPPORTED_PROTOCOL，不回退文本 |
| 9 复制读原始字段 | 单次复制已取恢复值；一键复制/保存多任务读旧任务确证并修复 |
| 10 iOS 降级绕协议 | 同 WASM 主线程降级后仍进同一入口；WebKit 降级测试通过，iOS 真机待验 |
| 11 已有接收任务 | 四任务拒收、独立任务显示/输出错配已复现并修复；不混合任务 |
| 12 协议版本混用 | 保留共享 QRT/1、历史 JSON/GZIP/MD5、纯文本；任务命名空间隔离 |
| 13 陈旧缓存资源混用 | 新构建使用完整 SRI 缓存与多窗口协调；旧安装迁移回归通过；手机实际缓存待确认 |
| 14 版本号与代码不符 | 正式基线一致；新版 CI/Pages/Release 已核对同提交和 Build ID，不只检查 UI |

## 二、本次代码修改

- src/receiver.js：统一接收控制器；区分 PLAIN_TEXT、PROTOCOL_RECEIVING、PROTOCOL_DECODING、PROTOCOL_COMPLETE、PROTOCOL_ERROR、UNSUPPORTED_PROTOCOL。rawScanText 仅内部解析；decodedText 仅在完成时存在。
- src/main.js：所有扫码来源调用统一控制器。拒收、缺片和错误无成功输出；当前单次结果的显示、复制、一键复制、TXT、分享统一取 decodedText，单独记录任务是否已保存。用户文本使用 textContent。
- src/protocol.js、session.js：继续调用原共享实现，增加不含内容的阶段结果；不新增 QRT/2，不更改生成端运行代码，解压上限和分片安全检查保留。
- src/file.js：用户取消系统分享不再被视作已保存，不自动解除更新保护。
- src/offline.js、index.html：显示远端版本、SW 状态、最近检查状态和接收来源、算法、分片、解压、长度/CRC32 诊断；不记录原文、完整载荷或剪贴板内容。null 表示不适用或尚未确认。
- tests/e2e/delivery.mjs、live-delivery.mjs、delivery-baseline.mjs：独立原文出口、正式基线、线上生成/接收测试。保留所有历史测试，扩充 SQL、HTML、BOM、CRLF、多帧 n 和历史 1.2.1 原地升级。
- scripts/test-qrcode-web.mjs、package-qrcode-web.mjs、publish-qrcode-release.py：必要门禁、产物来源清单与可恢复发布；从成功 CI 下载产物，不重建后改名。
- deploy-pages.yml：verify → deploy → online → publish，最终核验真实 PNG、视频、复制、TXT；发布后刷新已有下载索引。fmac-front-ci.yml 仅增加分支过滤防止 Tag 误触发并更新受支持 Actions，不修改业务。
- 两端 README/CHANGELOG、根 README、下载中心、发布规范、项目映射和诊断页面同步整理。生成端仍为 1.1.0，智能压缩默认开启。

## 三、测试结果

本轮从 master 已有候选提交开始，先重新下载校验历史附件。两种引擎再次观测到第一节两项缺陷。正式发布前后记录见 [交付证据](pwa-verified-1.2.2.json)。不同测试集有重叠，不累加。

| 环境与范围 | 通过 | 失败 | 跳过 |
|---|---:|---:|---:|
| 本机 macOS Node 20.20.2，完整 26 阶段 | 1150 | 0 | 0 |
| Actions Ubuntu Node 24，发布构建 | 1150 | 0 | 0 |
| 其中双引擎原文与输出专项 | 340 | 0 | 0 |
| 其中旧版迁移和后续更新专项 | 68 | 0 | 0 |
| 线上生成到接收，Chromium / WebKit | 76 | 0 | 0 |
| 正式 Pages、旧生成端图片和自检 | 45 | 0 | 未单列 |
| 公开后重新下载 HTML 与 ZIP | 20 | 0 | 未单列 |

Ego 在原构建 1.2.2-89a4fe9a-86195f2011 上使用线上生成器创建 4,770 字节合成文本 PNG。独立识图确认 d/u 单帧。经图片入口恢复原文。部署后保留站点数据，手动更新检查出现 15 秒超时，原结果仍在。重开测试页面时首次导航也超时，延长导航等待后加载正式构建，SW 控制生效、离线就绪，再次导入同一 PNG，原文完全相同。没有清缓存，未证明网络慢时首次自动检查一定成功。

Chromium 和 WebKit 使用实际 PNG、受控视频流、正式摄像头处理入口、剪贴板调用参数、TXT 文件及分享参数。手机安装、实体摄像头、系统分享面板和用户手机缓存均未受控验证。历史 1.2.1 的 Ego 记录和本轮 Ego 记录属于不同构建。

### A01–A32 验收映射

A01 默认压缩实际 d：正式 1.1.0 PNG 独立识图与线上生成测试。
A02/A03/A04：独立 delivery.mjs 的两引擎单次、连续和首帧自动连续视频入口。
A05/A06/A07：乱序、重复和缺片/拒收不输出；A08/A09 单/多图；A10 n 单/多帧；A11 普通文本；A12 历史 JSON/GZIP；A13–A17 损坏 CRC/长度/Base64URL/DEFLATE/版本均明确失败。
A18–A21：复制、一键复制、TXT 实际字节、分享文件参数、中文繁体/Emoji/代码/BOM/空格/CRLF/LF。
A22 降级；A23 离线；A24 真实历史升级；A25 后续构建更新；A26 多窗口；A27 下载失败；A28 边扫边检查；A29 前后台。
A30/A31 下载 HTML/PWA ZIP 实际运行由 verify-qrcode-pwa-release.mjs 验证；A32 Pages 正式生成、下载 PNG、独立识图、图片及视频接收、复制/TXT，在部署后执行，不用本地结果冒充线上。

## 四、GitHub 交付状态

- 默认分支 master。接收控制器修复 0a59704b6d2b0e2b50a9cd5860c240b06e36753a，普通图片组合修复 6575a7b7c00afe5f56f737ab19c7a6870714fbdf。以上在本轮接手前已合入。
- [发布构建 89a4fe9a215e90c07737fe05a7aa93a7f8357d80](https://github.com/zhihengdu/learning-lab/commit/89a4fe9a215e90c07737fe05a7aa93a7f8357d80) 与公开 Tag、Pages、下载 HTML、ZIP 一致。Build ID 为 `1.2.2-89a4fe9a-d55955acc2`。
- [Actions 53279548422](https://github.com/zhihengdu/learning-lab/actions/runs/53279548422) 的 verify、deploy、online 成功后，publish 在验证附件后遇到 HTTP 404。此前 [53250091523](https://github.com/zhihengdu/learning-lab/actions/runs/53250091523) 也因按公开 Tag 查询草稿失败。修正脚本使用草稿数字 ID，从本次 CI 产物续发并重新下载验证。重跑失败作业后四个作业均成功，机器人将下载中心推送到 779a806c21f7507c83326ee559bd2b17e10ddf14。
- 已正常推送 b2d68705169bb3d39ec02644f3f9fe0c640afe30 并核对远端。修正草稿查询、首页独立下载行、PWA ZIP 类型和接收端 README。仅维护文档与发布脚本时保留已部署版本，避免产生同版本不同 Build ID。[维护回归 53280761113](https://github.com/zhihengdu/learning-lab/actions/runs/53280761113) 完整 verify 成功，未再次执行 deploy、online、publish。
- [qrcode-multi-scanner-web-v1.2.2](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-multi-scanner-web-v1.2.2) 公开附件如下。生成端保持 1.1.0。

| 附件 | 字节 | SHA256 |
|---|---:|---|
| [qrcode-multi-scanner-web-1.2.2-pwa.zip](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.2/qrcode-multi-scanner-web-1.2.2-pwa.zip) | 1383528 | `4351f0bf6c968a3093b7de69b05dfa86d8e5fc1e9776a932bf8fe484b9df7cf8` |
| [qrcode-multi-scanner-web-1.2.2.html](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.2/qrcode-multi-scanner-web-1.2.2.html) | 1540891 | `0c8568c671b35c751545b725cac6c17aa9953895a25b594445630fa673c7ba49` |
| [SHA256SUMS.txt](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.2/SHA256SUMS.txt) | 207 | `df3bf4f9c56bcbced5f21d33eb46d45881050c59e158df8551999c5844225cc6` |

实际下载 Pages 部署包，与在线 25 个文件逐一核对 SHA256，全部一致。manifest 沿用默认身份，start_url 和 scope 均为 ./。SW 位于接收端目录，Worker 和 WASM 随构建内嵌。自部署 ZIP 使用相对路径，Pages 使用站点路径，入口 HTML 及其 SW 完整性摘要相应不同。ZIP 额外包含 single.html，Pages 使用应用入口。

- 安装入口：https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/
- 生成端：https://zhihengdu.github.io/learning-lab/qrcode-transfer-web/
- 诊断样例：https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/diagnostics/
- 原工作区存在阅读器等未提交改动，开发位于独立 worktree；未改动原生 Android 扫码器、Electron 传输工具或其他项目业务。

## 五、历史 Release 整理

已应用并回读 12 个历史版本和 1 个新版的中文正文。26 个历史附件的 ID、名称、大小、摘要和 URL 均未变，发布时间未变。远端 Tag 对比仅新增 1.2.2。共 13 个公开 Release，按项目索引为 14 条。没有待整理的公开版本。相关 Markdown 的本地路径和 GitHub 项目路径已核对，下载地址以 29 个真实附件和 13 个 Release 的 API 数据为准，其余 24 个外链检查返回 HTTP 200。已清除 1.2.0 错贴的生成端说明，修正 [53146146105](https://github.com/zhihengdu/learning-lab/actions/runs/53146146105) 链接末尾的中文句号。

范围：接收端 1.0.0 / 1.2.0 / 1.2.1、生成端 1.1.0 / 1.0.0-web、原生 Android 0.1.0、Router Title Jump 1.1.0、Instagram Downloader 1.1.0、API Debug Toolkit 1.0.0、合成大西瓜 Android 1.0.4、Vue Impact 0.2.0、历史混合 v1.0.0。历史混合保持单个原 Tag，并在下载中心按两个项目独立索引。

脚本从 GitHub 实际 Assets 取名称、大小和下载链接，复用现有逐附件平台映射，混合 Release 分别标出两个项目的最新稳定版；新增 14 项离线模板与幂等回归。修复 Actions URL 后错误中文句号；保留原始正文档案，并在前面补正项目平台、最新稳定版本、迁移和兼容限制。1.2.1 手机问题不写成已确证根因；1.0.0 不声称支持 QRT/1。

## 六、用户实际需要的操作

1. Android 用 Chrome，iOS 用 Safari 打开扫码入口并添加到主屏幕。PWA 无需 APK/IPA；ZIP 是自主部署静态目录，HTML 不保证 iOS 文件 App 可运行。
2. 已安装用户从原图标联网启动，设置检查版本 1.2.2 和本报告最终 Build ID，等待离线资源就绪；先暂停扫码、保存任务，再安全应用更新。旧版 1.0.0/1.2.0 必要时关闭本项目全部窗口，等待浏览器自然激活后重开，不默认卸载或清空数据。
3. 打开 diagnostics，默认单次模式先扫 A，再任意顺序扫 B 全部片；结果应与对照 TXT 完全一致，不能是 QRT:1、Base64URL 或单片载荷。复制和导出 TXT 对照原文。
4. 如仍失败，设置 → 复制诊断信息；提供版本、Build ID、SW 状态、来源、分片、解压和校验结果。无需提供私人原文或完整二维码载荷。

### 发布前新增回归处理

新增两张不同普通文本图片连续导入时，未发布候选曾输出拼接值；新增真实 PNG 断言先实际失败。修正单次输出为本次原文，并保留图片写入历史连续会话；一度跳过会话的尝试由保留的旧测试检出，已修正，未删除或放宽断言。此前 25 阶段完整重跑为 1,116/0/0；再加入 14 项历史说明断言后，26 阶段完整重跑为 1,130/0/0；另修正测试汇总器对 Node 24 汇总输出的计数（此前单位测试执行成功但未计入总数），本次数量增长不全代表新增测试。

### 远程门禁实际失败与修正

Run 53248779827 在 A13 WebKit CRC 负例失败（979 通过 / 1 失败 / 0 跳过），部署、线上与发布均被阻止。该测试只等图片输入未禁用，不能保证 change 事件已开始。受控延迟 250ms 实测：旧等待返回时图片行数为 0、输出按钮仍为初始值；实际处理后 CRC32=false、PROTOCOL_ERROR、复制/保存禁用。现复用正式图片处理完成等待，保留所有原错误断言，并给线上脚本相同的正向等待；未改扫码运行代码。此为测试同步漏洞的受控证据，不冒称用户手机问题根因。此后本地完整重跑 1,130/0/0，双引擎本地 Pages 挂载的流程脚本另 76 项通过（不是正式线上证据）。正式交付结果见第四节。

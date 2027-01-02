# 二维码 Web/PWA 1.2.2 交付报告

日期：2027-01-02。正式交付实况在发布后补齐；本报告不把历史报告或桌面模拟作为手机成功证据。1.2.1 的原报告已归档为 pwa-delivery-1.2.1.md。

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
| 14 版本号与代码不符 | 正式基线一致；新版 CI/Pages/Release 将核对同提交和 Build ID，不只检查 UI |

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

- 完整本地回归：26 阶段，1,130 通过、0 失败、0 跳过，Node 24.20.0 / macOS。证据 pwa-local-1.2.2.json。
- 独立原文回归：340 检查通过，双引擎真实 PNG → 正式图片入口、真实视频帧 → 摄像头入口，检查最终字符串与 UTF-8 字节、剪贴板参数、TXT 实际字节、分享文件参数。含任务上限、多任务、连续导入不同普通码和取消分享。证据 pwa-original-text-1.2.2.json。
- PWA 升级专项：68 检查通过，真实 1.0.0 / 1.2.0 / 1.2.1 原地升级、后续构建、多窗口、下载失败回退、待激活缓存保护、前台节流、离线恢复。证据 pwa-upgrade-1.2.2.json。
- 正式基线为观测记录，保留预期历史失败，不将其计作新版通过或伪造成手机复现。证据 pwa-baseline-1.2.2.json。
- Ego 可用，已使用正式线上生成端导出真实 PNG 并在正式接收端恢复；保留原 1.2.1 SW/Cache Storage 窗口用于真实站点更新核对。
- Chromium/WebKit 为桌面自动化，视频为受控 canvas MediaStream；移动视口/standalone 为模拟。Android/iOS 真机摄像头、实际安装与操作系统分享面板未验证。
- 测试期间修正两项测试环境问题：独立运行的旧脚本缺少报告目录，增加 mkdir；前后台断言改为检查实际 track 运行状态而非不相关的 cameraReady 字段，仍要求原分片及最终原文字节不丢失。首次本地线上脚本使用错误 Pages 子路径，改为正确 /learning-lab/ 挂载后重新执行；不作为应用失败或通过依据。

### A01–A32 验收映射

A01 默认压缩实际 d：正式 1.1.0 PNG 独立识图与线上生成测试。
A02/A03/A04：独立 delivery.mjs 的两引擎单次、连续和首帧自动连续视频入口。
A05/A06/A07：乱序、重复和缺片/拒收不输出；A08/A09 单/多图；A10 n 单/多帧；A11 普通文本；A12 历史 JSON/GZIP；A13–A17 损坏 CRC/长度/Base64URL/DEFLATE/版本均明确失败。
A18–A21：复制、一键复制、TXT 实际字节、分享文件参数、中文繁体/Emoji/代码/BOM/空格/CRLF/LF。
A22 降级；A23 离线；A24 真实历史升级；A25 后续构建更新；A26 多窗口；A27 下载失败；A28 边扫边检查；A29 前后台。
A30/A31 下载 HTML/PWA ZIP 实际运行由 verify-qrcode-pwa-release.mjs 验证；A32 Pages 正式生成、下载 PNG、独立识图、图片及视频接收、复制/TXT，在部署后执行，不用本地结果冒充线上。

## 四、GitHub 交付状态

- 默认分支：master，仓库 zhihengdu/learning-lab。
- 功能修复提交：0a59704b6d2b0e2b50a9cd5860c240b06e36753a。历史说明修正提交：f67568b20c56f2bb83494ea85c68c6657c5b1e4b。此前两次均正常快进合入 master、SSH Push 成功并核对远程 SHA，没有 force push。普通图片组合修正提交：6575a7b7c00afe5f56f737ab19c7a6870714fbdf。最终发布提交待部署后记录。
- 发布前三次流水线主动取消：53245465509 用于修正历史版本文案，53246003965 的 verify 已成功但在部署前补到普通图片组合回归而停止，53247864065 在预览中发现混合 Release 平台误标，修正逐附件映射后重新门禁；三次均未发布 1.2.2。最终状态、Pages 实际版本/Build ID、Release 与附件 SHA256 在下方补齐。
- 修改 fmac-front 工作流本身使其正常触发一次 [53245465564](https://github.com/zhihengdu/learning-lab/actions/runs/53245465564)，既有 framework-migration-plan.md 格式检查失败；checkout/setup-node、依赖安装、架构守卫和 lint 均成功。此历史格式债务未修改，不属于二维码门禁，二维码 Tag 已由 branches 过滤排除。
- 安装入口：https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/
- 生成端：https://zhihengdu.github.io/learning-lab/qrcode-transfer-web/
- 诊断样例：https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/diagnostics/
- 原工作区存在阅读器等未提交改动，开发位于独立 worktree；未改动原生 Android 扫码器、Electron 传输工具或其他项目业务。
- 原工作区未提交 diff SHA256 合并前后均为 80ab776a8ba09d806e552ff677db2b4024df5b7b1dd1c37b0d18388dc92f745d，状态指纹均为 32728bc75d9d763ceb0698e44fae0ab8033524d9c4400e85329dc0a53ae79b75。

## 五、历史 Release 整理

已读取所有 12 个公开 Release、全部 Tag 和实际附件，生成统一中文说明预览；正式应用和附件/发布时间/Tag 保留核验将在新版验证后记录。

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

Run 53248779827 在 A13 WebKit CRC 负例失败（979 通过 / 1 失败 / 0 跳过），部署、线上与发布均被阻止。该测试只等图片输入未禁用，不能保证 change 事件已开始。受控延迟 250ms 实测：旧等待返回时图片行数为 0、输出按钮仍为初始值；实际处理后 CRC32=false、PROTOCOL_ERROR、复制/保存禁用。现复用正式图片处理完成等待，保留所有原错误断言，并给线上脚本相同的正向等待；未改扫码运行代码。此为测试同步漏洞的受控证据，不冒称用户手机问题根因。此后本地完整重跑 1,130/0/0，双引擎本地 Pages 挂载的流程脚本另 76 项通过（不是正式线上证据）。最终 CI 重跑结果在交付状态补齐。

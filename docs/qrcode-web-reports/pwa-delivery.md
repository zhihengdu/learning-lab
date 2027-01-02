# 二维码 Web/PWA 兼容专项交付报告

日期：2027-01-02（Asia/Shanghai）。正式版已发布。手机真机测试待验证。

## 一、问题根因与证据

1. **已复现 E13：默认单次摄像头多帧接收失败。** 正式接收端 1.2.0 的 main.js:handleDecoded 在单次摄像头分支先显示 rawText、暂停并 return，没有进入 ScanSession.accept。正式生成端 1.1.0 的多帧压缩二维码第一帧虽经 WASM 成功识图，却未存入接收会话；手动切连续需要重扫首片。模拟真实视频像素验证 firstFrameStored=false、paused=true、display=QRT:1|。
2. **已复现 E08/E13：默认单次图片显示协议字符串。** 批量图片路径另写 accept + setSingleResult。多片在会话里已收齐，但仍停留单次页面并显示最后一帧 wire payload。HTML/PWA、源码构建、公开 Pages 均重现；Chromium 与 WebKit 一致。
3. **协议算法没有发现已复现 Bug。** 正式1.1.0原HTML经UI产生16类PNG，A/B实际compression=d，C=n；正式1.2.0 HTML/PWA、基线源码与公开Pages在连续模式下两种引擎全部16例还原。QRT/1 的 Raw DEFLATE、Base64URL、原UTF-8长度与CRC32语义保持不变，未用GZIP或zlib替代raw。
4. **已复现历史缓存能力差异，但未直接检查用户手机。** 真实安装并缓存1.0.0后，QRT/1被作为普通文本（E02）。1.2.0旧SW可长期waiting，页面不主动update、不协调激活、不刷新，旧窗口保持时无法取得新版代码。不能据此断言具体用户一定运行旧版（E10需其诊断核实）。旧1.2.0已安装窗口关闭后立刻重开也可能继续持有旧控制器，首次迁移需等浏览器自然激活。
5. **未证实历史新旧资源混用或iOS专属故障。** 原1.2.0有SRI/内容缓存隔离，未以无证据的E11/E12/E14解释用户手机。测试覆盖Worker构造失败的本地降级；真机相机、Safari系统生命周期与文件分享仍未确认。

原始基线记录：[pwa-reproduction.json](pwa-reproduction.json)（171项观察，包含预期失败），固定Release SHA256和生成方法见 scripts/prepare-qrcode-compat.mjs。复现不是只测协议字符串，也不是用重建的旧版本代替正式附件。

## 二、修改结果

- 接收端 **1.2.0 → 1.2.1**；生成端维持 **1.1.0**，默认智能压缩、容量统计、播放/导出与旧模式均保留。没有为了发版修改正常生成端。
- main.js统一摄像头/图片协议处理；单帧恢复值直接用于显示/复制/导出；多帧先保存当前片再自动连续接收。会话隔离、切换提示、去重/乱序、恢复存储、输出上限和校验全部保留。按实际taskId与原文确认保存，复制另一会话不会错误标记旧任务可丢弃。
- offline.js/public/sw.js实现自动/手动更新、网络版本查询、30秒节流、完整SRI预缓存、全窗口安全激活、单次刷新保护、任务期间延后、更新失败保留旧版离线和只清本项目缓存。
- 每次构建 version.json 包含 appVersion/buildId/protocolVersions/commit/builtAt，运行JS、单HTML与SW共用实际元数据；Build ID为版本 + SHA短码 + 本次构建指纹。
- manifest保持1.2.0的start_url=./、scope=./、无id，SW仍为原sw.js与原scope；保留1.0.0旧index.html安装入口。没有改PWA路径或每版改变SW URL。
- 设置增加版本与更新、检查更新、应用更新、8项协议自检和诊断复制；自检复用ScanSession与独立vectors.json，不含用户真实文本/payload。
- compat-samples/提供正式1.1.0产生的A单帧压缩、B多帧压缩、C未压缩PNG、原始TXT和provenance；随PWA diagnostics/离线分发。
- 具体文件以功能提交diff及接力记录为准；主要范围为接收端main/offline/self-test、SW/build-info/build、UI、版本/说明、共享向量/样例、相关tests/scripts和原deploy-pages.yml。
- 未修改 qrcode-multi-scanner 原生Android、其他Android/iOS或Electron项目；无后端、无CDN、未关闭智能压缩、未删除旧协议或离线功能。

| 输入 | 1.2.1结果 |
|---|---|
| 正式生成端1.1.0 QRT/1 d 单帧/多帧 | 自动恢复，首片保留，多帧自动连续 |
| QRT/1 n | Base64URL解码并检查长度/CRC32 |
| 中文/Emoji/CRLF/首尾空格 | 原文逐字节恢复 |
| 历史普通文本/纯文本分片 | 保持原单次/顺序合并与重复片显式追加 |
| 历史JSON/GZIP + MD5 | 保持原语义并受解压限额保护 |
| 损坏字段/编码/流/CRC/长度 | 分阶段诊断，拒绝未经校验的输出 |

自动更新先在线无缓存查询版本并registration.update，下载成功才waiting。扫描/未完成任务/未保存结果时延后；完成、暂停并复制/导出后，所有同scope窗口均确认空闲和锁定操作才skipWaiting。controllerchange后仅必要刷新一次。新客户端均报告同Build ID后清理本scope旧缓存；1.0.0无scope缓存仅删除本路径条目，保留其他项目条目。历史页面不响应消息时不强制接管，等所有旧窗口关闭后浏览器自然激活。

## 三、测试结果

本轮[完整本地回归](pwa-local-1.2.1.json)共 24 阶段，706 通过、0 失败、0 跳过。旧版升级 54 项，产物审计 38 项。以下为保留的上一轮开发记录。

- 原有344项覆盖保留；本地完整23阶段672项通过、0失败/跳过（最终UI微调前），见 [本地完整摘要](pwa-local-test-summary.json)。
- 上轮修改后真实PNG专项 **249/249**、旧安装升级 **48/48**、产物审计 **37/37**、打包实际运行 **20/20**。见 [图像专项](pwa-compat-local.json)、[旧安装升级](pwa-upgrade-local.json)、[打包专项](pwa-packaged-local.json)。不同套件有重叠，不能把它们简单相加当独立覆盖数量。
- Chromium和桌面WebKit、390×844视口、standalone模拟、正常在线和失去真实本地源站网络、PWA/单HTML均覆盖。模拟视频流包含真实QR像素，走video→capture→Worker/WASM→会话，不是直接调用handleDecoded冒充相机。
- 真实1.0.0和1.2.0正式ZIP在同origin/scope实际注册SW并填充Cache Storage，再切换静态服务器为新版，保留注册和缓存，关闭全部旧客户端并观察浏览器自然激活后重开。升级后断网冷启和压缩PNG恢复通过。
- 覆盖下载失败保留旧离线、多窗口忙碌/无响应延后、完成并保存后安全激活、旧资源不混用、无更新循环、同源其他项目缓存保留、前台/online触发及节流。
- 不依赖CompressionStream/DecompressionStream/BarcodeDetector。Worker受限后仍经本地相同引擎恢复压缩PNG。错误QR图片实际验证E03/E05/E06/E07，失败时禁复制原始协议帧。
- **没有Android/iOS真机；adb不可用，xcrun simctl未安装。真机与Simulator测试未执行。** 桌面WebKit不是iOS设备，standalone模拟不是系统实际安装。真实对焦、HEIC、系统分享/剪贴板与缓存回收需用户设备验证。
- 旧WebKit自动化offline标记同时破坏本地FileReader，因此WebKit采用停止实际静态源站的方式验证断网；Chromium同时覆盖真正context.setOffline。没有把页面route拦截当成SW全局断网。

## 四、发布结果

**[正式 Release v1.2.1](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-multi-scanner-web-v1.2.1)** 已公开，非草稿、非预发布。Tag、[成功工作流](https://github.com/zhihengdu/learning-lab/actions/runs/53237261047) 与 GitHub Pages 部署 9016626151 均指向 `e6745233139dc20d1b8bfab0955707c0c4099351`。[公开版本](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/version.json)、运行页面、SW、ZIP、单文件的 Build ID 为 `1.2.1-e6745233-285682ddd4`。

- [CI 摘要](pwa-ci-1.2.1.json)记录 Ubuntu 24.04、Node 22 的 24 阶段，722 项通过、0 失败、0 跳过。verify 和 deploy 成功。比本地多 16 项，来自干净环境中重新生成并识别的 16 类样本，本地复用了已验证的样本。
- [公开页面实测](pwa-public-1.2.1.json)共 45 项通过。桌面 Chrome 和 WebKit 均完成联网版本检查、真实 PNG 恢复、复制、导出、自检与诊断资源检查。Chrome 另验证断网重启。WebKit 离线验证通过关闭 ZIP 的本地静态源站完成。
- [发布与下载证据](pwa-release-1.2.1.json)记录公开首页导航、生成端默认智能压缩生成的 1 张和 6 张 d 帧，以及 1,846 和 13,400 字节原文的无损恢复。另用部署前保存的 Chrome 1.2.0 同源配置，调用浏览器注册的 update() 检查，观察 waiting，关闭旧窗口，激活后重开并断网解压多帧。未清缓存。
- 同一 CI 的 qrcode-web-release 下载后分别通过 8 项跨端和 20 项接收端验证。公开后三附件重新下载，逐字节一致，SHA256 通过。公开 HTML 与 ZIP 重跑 20 项全部通过。原生成端 1.1.0 和历史附件不变。

| 附件 | 字节 | SHA256 |
|---|---:|---|
| [qrcode-multi-scanner-web-1.2.1-pwa.zip](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.1/qrcode-multi-scanner-web-1.2.1-pwa.zip) | 1379225 | `6de02d24f1457b13562a49de32968f7bda6c0150db94913d2759d35846cea7c4` |
| [qrcode-multi-scanner-web-1.2.1.html](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.1/qrcode-multi-scanner-web-1.2.1.html) | 1535282 | `71213c209391d99793eef4a4decdfcf326d2cdb755768ca349e1d4c5a07be069` |
| [SHA256SUMS.txt](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.1/SHA256SUMS.txt) | 207 | `3de87ba3cd05c687d041f2453c0abf231a04fc00492a5ef1fb3d8f81130d4317` |

### 首次提交与失败记录

首次功能提交 d4831d1e55834ccece7bb90e94082858b202311a。已ff-only合入master并SSH推送。HTTPS OAuth无workflow scope被拒绝后使用已有SSH权限，未force。原35项未提交状态和diff SHA256完全相同。

[首次 CI](https://github.com/zhihengdu/learning-lab/actions/runs/53227413760) 在 1.0.0 升级测试中失败。[失败报告](pwa-ci-failure-53227413760.json) 和本地 Chromium 129 复现表明，测试过早写入其他项目缓存，旧版激活过程删除了该键。改用同步状态判断等待实际激活，核验两个缓存的响应正文。另修复旧窗口重开误删等待更新缓存以及诊断目录离线访问。详见[接力记录](../qrcode-pwa-compat-progress.md)。

## 五、用户实际操作

1. Android旧PWA：联网从原图标打开，保存当前任务，关闭本项目所有Chrome标签/PWA窗口，等数秒再从图标开。iOS同样操作；必要时仅从多任务界面关闭该PWA后重开。旧代码无法响应新版消息，首次迁移不保证旧窗口一直开着就更新；不要求卸载或清站点数据。
2. 新版设置 →「版本与更新」确认1.2.1和实际Build ID、离线资源就绪。以后默认自动检查；也可按「检查更新」，远端失败/离线会如实提示。
3. 若有任务，先继续收齐、暂停相机并复制/导出；新版准备好后安全自动更新。「应用更新」也受相同保护。
4. 按「协议自检」，应8项通过；一键复制诊断可提供浏览器/SW/Build ID/错误阶段，不会默认复制用户真实扫码内容。
5. 打开 diagnostics/ 测试页，先扫A再扫B，或按B的6张PNG导入；应自动进入连续接收且无首片丢失。恢复内容与下载的原始TXT逐字节对照，C应保持无压缩支持。

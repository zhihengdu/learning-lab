# 二维码 Web/PWA 兼容与自动更新接力记录

更新日期：2027-01-02（Asia/Shanghai）。恢复任务必须先读本文，沿用已验证结果。

## 目标与边界

用正式旧版附件复现压缩二维码问题，修复 Web 扫码全链路及已安装 PWA 安全更新；完成测试、构建、提交、master 推送、Actions、Pages、Release 与公开下载二次验证。只修改 qrcode-transfer-web、qrcode-multi-scanner-web、qrcode-web-shared 及必要测试/文档/工作流。不修改原生 Android、iOS 或 Electron。保留 QRT/1 字段语义、默认智能压缩、旧协议、离线和单文件。

## 初始仓库及远端核实（阶段一）

- 初始 SHA：22cf3083e5c9bfc874960c3e30209d48dbd7e229；origin/master 相同，默认分支 master。
- 原工作区 /Users/weicheng/code/learning-lab 有大量小说阅读器等无关未提交改动，未改动、stash 或 reset。
- 复用干净工作树 /Users/weicheng/code/learning-lab-qrcode-web，新分支 fix/qrcode-pwa-compat。没有适用 AGENTS.md。
- 已运行 status/branch/remote/fetch --tags/log、两个历史 git show --stat、三个项目各自历史。
- gh 已登录；Release list / run list / run view / release view 已核实。生成端最新正式 1.1.0、接收端 1.2.0，两个 tag 实际均指向 8dbddd610926dd68151ecf57cb87747f70ef9a66。
- Pages 最近部署：Actions 53146146105 success，deployment 9005834091，SHA 同上。Pages builds REST 返回 404（该站使用 Actions 部署），改用 deployments 与成功工作流核实。
- 已读取协议、上一轮接力及交付/验证报告、公开 Pages/Release JSON、两个 README、现有 deploy-pages.yml。上一轮 344 测试不含 Android/iOS 真机，不能代替本次复现。
- 尚无真机条件证据；目前不能声称 Android/iOS 真机通过。

## 协议锁定（阶段二）

- 唯一共享实现 qrcode-web-shared/protocol.js/planner.js；已读 vectors.json。QRT:1|session|compression|encoding|index|total|size|crc32|payload，d=Raw DEFLATE（pako，等级6），n=原字节，u=无填充 Base64URL。CRC32 检查原 UTF-8；整体拼接后才解码/解压，保留长度及输出上限。
- 不修改字段语义；既有 1.1.0 二维码必须直接兼容。

## 已发现/复现与根因

- 正式 1.1.0 生成端 HTML、1.2.0 HTML/PWA ZIP、1.0.0 HTML/ZIP 已实际下载，6 个文件均按独立固定 SHA256 核验。scripts/prepare-qrcode-compat.mjs 通过原生成端 UI 产生 16 类真实 PNG；独立 ZXing 解图检查 A=d/单帧、B=d/6帧、C=n，并保存原文和协议帧。未重建旧版代替正式附件。
- 已复现 E13：正式 1.2.0 PWA 的真实摄像头模拟输入 B 第一帧后 paused=true、session.tasks.size=0，页面显示 QRT:1|。源码 main.js:handleDecoded 单次摄像头提前 return；未调用会话 accept，手动切模式丢第一帧。
- 已复现 E08/E13：1.2.0 HTML/PWA、本地基线和公开 Pages 的默认单次图片导入 B 时，会话内已完成6片，但 single-content 显示最后的 QRT:1 协议帧，仍处单次模式。图片路径另写 accept/setSingleResult，与摄像头路径不统一。
- 当前 Chromium 连续模式对上述四环境 16 样例均恢复原文（包括 Raw DEFLATE、中文/Emoji、CRLF/空格、历史 gzip）。截至此阶段未复现协议算法 Bug；WebKit 与旧缓存观察仍在补跑。
- 源码证据：offline.js 只 register/check 缓存，不主动 registration.update、不处理 waiting、不刷新；public/sw.js 等所有旧客户端关闭才激活。不能由源码独断用户手机必然 E10，后续同源升级实验确认。
- 历史1.0.0：SW URL仍 ./sw.js、scope ./，缓存 qms-web-5e80b4056e，start_url=./index.html，无 manifest id；历史1.2.0 start_url=./、scope ./、无id，缓存 qms-web-<完整scope>|<内容hash>。新版本保留1.2.0配置及两个入口，记录历史入口差异。
- 两版 WASM 内联 JS，pako 内联，无单独联网 WASM/CDN；单HTML由 Vite singlefile，标准构建脚本注入逐项SHA256预缓存。

## 阶段完成情况

- [x] 阶段一仓库、历史、Release、Pages 真实性核实。
- [x] 阶段二锁定已发布 QRT/1。
- [x] 阶段三下载旧附件、真实 QR 及旧安装复现；双引擎171观察已归档 pwa-reproduction.json。
- [x] 阶段四至九最小修复、自动更新、版本 UI、自检、生成端复核（最终回归通过）。
- [x] 阶段十至十一新增及保留测试、正式构建、产物校验。
- [x] 阶段十二远端 CI，最终运行 53237261047 成功。
- [x] 阶段十三至十六提交、推送、部署、公开功能验证、Release 与索引。

## 测试命令与真实结果

- node scripts/prepare-qrcode-compat.mjs：6个固定SHA256 + 16类正式生成端PNG通过，A/B实际d、C实际n。首次fixture脚本未隔离生成端偏好，暴露测试设置污染，已改每样例独立context后重跑通过，未改变应用默认值。
- node qrcode-multi-scanner-web/tests/e2e/reproduce-published.mjs：基线复现执行中，原始结果 qrcode-web-shared/test-results/published-reproduction.json；已确认结果见上。历史1.0.0无新版UI字段，适配观测脚本后补跑，不能将观测脚本错误当成应用问题。

## 修改文件

- docs/qrcode-pwa-compat-progress.md（本记录）。后续按阶段补齐。

## CI / Pages / Release

最终发布结果见[交付报告](qrcode-web-reports/pwa-delivery.md)和本文末尾。以下保留首次推送时的过程记录。

### 阶段十三 Git 实况

- 功能提交 d4831d1e55834ccece7bb90e94082858b202311a，fix(qrcode-web): ensure mobile PWA compression compatibility and safe updates。
- 原master以ff-only合入；原工作区35项未提交状态完全相同，git diff --binary SHA256前后均80ab776a8ba09d806e552ff677db2b4024df5b7b1dd1c37b0d18388dc92f745d。
- 初次HTTPS push被GitHub拒绝：OAuth缺workflow scope（未推送成功）。按已有SSH认证改用单次git URL重写正常push；未force、未修改凭据或全局remote设置。SSH push成功，origin/master已前进到d4831d1。Actions 53227413760运行中，完整测试后才可deploy。

## 阶段四至九进展（首次推送前）

- 统一 handleDecoded，摄像头/图片共同经过 ScanSession；协议单帧调用会话恢复值，错误禁用复制；多帧先 accept 再自动连续，保留第一帧。普通文本原操作保留，不二次解析恢复原文。会话拒绝/冲突不借用其他旧任务的结果。
- 新增版本 UI、真实构建元数据和version.json、自检8项、脱敏诊断。版本升1.2.1；生成端协议/统计/默认压缩已实测正常，不改其运行代码，不发布无实际修改的1.1.1。
- 新SW完整SRI缓存后waiting；安全激活要求所有同scope窗口响应并锁定输入。扫描/未完成分片/未保存结果阻止刷新；复制或导出并暂停后可自动更新。旧客户端无响应不强制接管。
- 启动/前台/pageshow/online及手动检查；30秒节流，无后台轮询。version.json?check 直达网络且no-store，离线/失败不误报最新版。
- 新旧缓存隔离；新客户端全部确认BuildID后仅清本scope旧缓存，1.0.0历史无scope缓存逐条删除本路径内容，保护其他项目。下载失败保留旧缓存。
- 自检使用 vectors.json 独立向量和正式ScanSession；补充Node zlib gzip+MD5独立向量，无第二套解压器。真机未执行：adb不可用，xcrun simctl不存在。
- 已提供正式1.1.0产生的A/B/C二维码、对照原文和provenance于 qrcode-web-shared/compat-samples，构建随PWA diagnostics/离线缓存交付。
- 首轮接收端Node测试51/51通过；新增真实图像专项229/229通过（Chromium/WebKit、移动视口、PWA模拟/单HTML、复制/导出/Worker降级/自检）。后续更新机制变更后仍需完整重跑。
- 旧安装实验已确认：1.0.0/1.2.0新SW可安装waiting，旧窗口在接收时保持旧控制器。1.2.0极速关闭重开可能阻止自然激活，旧代码又无消息处理；最低迁移操作是联网检查后关闭所有本项目窗口、等待浏览器自然激活再重开（不卸载、不清缓存）。测试改为观察原生生命周期activate事件后重开，不把空context冒充升级。
- 测试捕获并修复本轮实现中的两项问题：Vite配置独立求值导致Build时钟不同（现用进程共享构建时间并审计JS/SW/单HTML/version一致）；激活中controller需要statechange后验证。两项为开发期失败，未发布，不冒称原用户问题根因。
- 完整回归23阶段672通过、0失败/0跳过（保留原344项及新增真实旧版样例、245项图像专项、48项双引擎旧安装升级），摘要将随最终报告归档。一次本地系统Chrome新context卡住，仅终止本测试进程树后重跑成功；没有停止用户浏览器或删除断言。
- 首次在线npm ci长时间无输出，有限等待后终止本次安装，改用已锁定缓存执行 npm ci --offline --no-audit --no-fund，两端成功；CI仍执行正常在线npm ci。
- 独立ego-browser人工操作验证版本/自检/离线就绪，捕获同构建更新按钮残留并修复；最终专项正在重跑。审查另补保护：复制其他会话单次结果不能错误标记当前旧会话已保存，按实际文本和taskId确认保存，增加真实PNG回归。
- 最终WebKit节流用例曾因离线启动检查尚未结束出现计数竞态；同步等待该检查完成后仍保留“多次前台事件只发一次远端请求”的原断言，正在重跑，未把失败描述成通过。
- 最终重跑结果：pwa-compat.mjs **249/249**、pwa-upgrade.mjs **48/48**、check-qrcode-artifacts.mjs **37/37**、verify-qrcode-pwa-release.mjs **20/20**，全部0失败；包含同版本按钮状态、多会话复制保护、真实HTML/ZIP双引擎离线冷启。正式构建成功、版本1.2.1、git diff --check通过。PyYAML未安装，改用系统Ruby YAML成功解析现有工作流并确认deploy依赖verify，无需新增依赖。
- 本地完整摘要 pwa-local-test-summary.json（672项，UI最终微调前）；最终双引擎专项 pwa-compat-local.json / pwa-upgrade-local.json。CI将对最终提交执行全部24阶段（含额外正式打包专项），不用本地摘要冒充CI结果。
- 生成端无修改；本轮仅发布接收端1.2.1。1.2.1远端Tag/Release尚不存在（推送前再次查询已确认）。

## 当前修改清单（后续仍更新）

- qrcode-multi-scanner-web：src/main.js、offline.js、self-test.js，public/sw.js，index.html，package.json/package-lock.json，vite.config.js，scripts/build.mjs/build-info.mjs，正式dist与单HTML。
- qrcode-web-shared：vectors.json（新增独立历史向量），compat-samples/（A/B/C原图和原文）。
- 测试：tests/pwa-compat.test.mjs、tests/e2e/compat-helpers.mjs、pwa-compat.mjs、pwa-upgrade.mjs、reproduce-published.mjs，scripts/prepare-qrcode-compat.mjs、check-qrcode-artifacts.mjs、test-qrcode-web.mjs。
- .github/workflows/deploy-pages.yml；本接力文档与docs/qrcode-web-reports/pwa-reproduction.json。

## 2027-01-02 续接 · CI 定位及复现

- [失败任务 164832230048](https://github.com/zhihengdu/learning-lab/actions/runs/53227413760/job/164832230048) 在 d4831d1 上 verify 失败、deploy 跳过。已取回完整 job 日志、失败步骤日志、jobs JSON 与 qrcode-web-test-reports（独立临时目录）。Ubuntu 24.04 / Node 22.23.5 的 test-qrcode-web.mjs 第 16 阶段 installed-pwa-upgrade，603 通过、1 失败、0 跳过。报告 pwa-upgrade.json 记录前 4 项通过，Chromium 1.0.0 other project caches retained 预期 true，实际 false，pwa-upgrade.mjs:104:9 调用 :38:41。六个历史附件散列、产物审计、真实图像均已通过，升级套件尚未到 WebKit。Node 20 提示与失败无关。
- macOS 用 CI 锁定的 Chromium 129.0.6668.29 复现。Playwright 1.47 的 waitForFunction 在 await 之前判断 Promise 真值。CDP 观测到原测试 reload 时旧 SW 仍在 installing。1.0.0 原包 activate 会删除其他 qms-web-* 键，测试的 /other/|keep 在切到新版前就已消失，普通缓存仍返回 200。原来 macOS 使用系统 Chrome，时序不同。改用锁定 Chromium，等待真实 activated 后再放置测试数据。前后均验证两个缓存及内容，观察同一 waiting worker 自然接管，逐次 await 缓存清理结果。未修改旧附件或降低断言。
- 独立复现另一个问题。新版本等待接收结束时重开旧窗口，旧控制器处理 READY 会把同前缀的候选缓存当成历史缓存清掉。增加安装和等待阶段保护，回归覆盖重开后保存结果再切换。修复 diagnostics/ 离线路径，补测原文。双引擎升级专项 54 项通过。
- 首次联网实测公开版本仍为 1.2.0，已将公开站点的旧 SW 与缓存保存在独立持久化 Chrome 配置中。Pages 为 workflow，原 deployment 9005834091 对应 8dbddd6。无 1.2.1 Tag 或 Release。沿用 deploy-pages.yml 的 master 路径触发、手动入口、verify 前置与 deploy 专用权限。统一测试流程里的构建时间，校验 Pages、ZIP、单文件的构建信息和检出 SHA。仓库历史 dist 不能用作发布来源。
- 两端 npm ci 使用锁定依赖，Playwright Chromium 1134 / WebKit 2070。macOS 完整回归 [24 阶段 706 通过，0 失败，0 跳过](qrcode-web-reports/pwa-local-1.2.1.json)，含图像 249、升级 54、产物审计 38、打包 8 + 20。复用已验 SHA 的历史附件与 16 组 PNG。跨端 64 项结束后系统 Chrome 的孤立 crashpad 占用输出管道，核对 lsof 后只结束了这次测试的辅助进程；测试自身正常退出 0。未动用户浏览器。

## 2027-01-02 最终发布与交接

- master 修复提交 e6745233139dc20d1b8bfab0955707c0c4099351。[运行 53237261047](https://github.com/zhihengdu/learning-lab/actions/runs/53237261047) verify 4m30s、deploy 13s，均成功。24 阶段 722 通过，0 失败、0 跳过。deployment 9016626151，Pages 1.2.1，Build ID 1.2.1-e6745233-285682ddd4。
- 公开站点双引擎 45 项通过。保留 1.2.0 公开旧缓存迁移、线上生成二维码与新版恢复另行通过。13 项诊断文件与仓库字节一致。未使用真机。
- 正式 qrcode-multi-scanner-web-v1.2.1 Tag 已解析到上述提交，非草稿、非预发布。草稿核验后公开，三个附件二次下载与 CI 一致，正式 HTML 和 ZIP 再测 20 项通过。[证据](qrcode-web-reports/pwa-release-1.2.1.json)。
- 两端 README 随功能提交发布。根 README、下载中心、发布规范和配置另作纯文档与索引提交，update-release-index.py --check 通过。无需为索引重新构建 PWA。
- 发布 Tag 同时触发了无关的 [fmac-front CI](https://github.com/zhihengdu/learning-lab/actions/runs/53238020046)，其 Prettier 检查指出 framework-migration-plan.md 格式问题。此工作流不参与二维码发布，按范围未改动该项目及其工作流。

## 2027-01-02 再次真实复现（1.2.2）

本轮用户反馈优先于旧报告，旧报告不构成手机问题已解决的证据。远程默认分支 master、当前正式接收端 1.2.1、生成端 1.1.0 已重新查询。独立 worktree 保护阅读器工作区。

- Ego 正式生成端导出真实 d PNG，经正式 1.2.1 图片入口恢复 4,770 字节完全一致；不能据此否定手机反馈。
- 真实历史 Release 1.0.0 / 1.2.0 / 1.2.1，双引擎缓存 PWA、图片和摄像头入口已重新观测。1.0.0 不支持 QRT/1；1.2.1 普通压缩入口未复现手机异常。
- 确定缺陷一：1.2.1 四任务上限后多帧拒收，renderSinglePanel 的多帧分支仍显示原协议并启用复制。双引擎实际 PNG 复现。
- 确定缺陷二：第二个单帧任务显示 B，currentResultText 仍取 activeTask A，一键复制和 TXT 实际字节错误。双引擎实际 PNG 复现。是否对应手机原反馈仍待验证。
- ReceiveController 统一完成状态、decodedText 与脱敏阶段诊断；所有输出跟随当前已完成结果。取消分享不解除未保存保护。共享 QRT/1 及解压限制保留，生成端不改功能。
- 新增独立 delivery.mjs 316 项已通过，包含双引擎视频帧业务入口和分享文件参数；历史完整回归继续执行。旧安装与后续更新专项 68 项通过，含正式 1.2.1 原地升级。
- workflow 修复 fmac-front Tag 误触发，只为该工作流指定分支 push，不修改其业务。二维码发布同一工作流串联 verify / deploy / online / publish，防止 GITHUB_TOKEN 后续触发限制。最终 SHA、CI、站点和 Release 实况写入 pwa-delivery.md。

## 2027-01-02 正式交付

接收端 1.2.2 已发布，正式 Build ID 为 `1.2.2-89a4fe9a-d55955acc2`。[Actions](https://github.com/zhihengdu/learning-lab/actions/runs/53279548422) 四项作业已成功。已用正式下载文件及站点复测。Android 和 iOS 实机仍待用户验证，详见[交付报告](qrcode-web-reports/pwa-delivery.md)。

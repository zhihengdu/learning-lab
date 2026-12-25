# 拾阅本地版执行簿 · 2026-12-25

L0.1 工程检查：pwd、git rev-parse --show-toplevel、status、diff --stat、adb devices 均 0。master；已有未提交 README.md、docs/{RELEASES.md,release-projects.json}、vueandreactcomponent/src/{App.vue,main.js}，未跟踪本项目、专用 CI、两份任务书、.workbuddy-ai、两份 FormExtractAdd 文件。未发现适用 AGENTS.md 或第二套阅读器。源码先备份；保留包名、ReaderDb、DataStore、原件和签名流程。系统 java 1，Homebrew JDK 17.0.20.1 退出 0；SDK 35，初始无设备，wmtest 只读启动。初始 ./gradlew :app:testDebugUnitTest :app:assembleDebug 退出 0，43 tasks 均为缓存，非 V2 验收。

L0.2–4 检查：旧自制分页缺少图片、稳定字素定位；改为一套共享 DOM 排版。Readium 3.4.0 AAR/POM 核对见 THIRD_PARTY_NOTICES.md；沿用 Jsoup、CIO、Room。下一步：隔离旧联网功能，验证本地导入与共享链路。

- **L0.1 · PASS** 既有 wrapper 8.11.1 / JDK17 / SDK35。阶段命令（下称 G）./gradlew :app:testDebugUnitTest :app:assembleDebug → 0，4/4；adb install -r → 0。继续验证本地页面。

- **L1.1,L1.2,L1.3,L1.4,L1.5 · DOING** 共用流式导入与 Room v2、原件原子提交、EPUB DOM 解析。G→0，编码、独立标题、长段 3/3。下一步补重新分章、书架与设备用例。

- **L0.2,L0.4 · PASS** WebView 限定 appassets 本地 GET/写桥，ReaderDataSource 共用 API。G→0，4/4；SAF 导入 lake.txt；关共享打开 WebView，ADB 转发 Chromium 点击书架读到同一段，各 1/1。继续 L1。

- **L0.5 · MANUAL** API33 只读 AVD 冷启 1953ms、空书架→系统 Downloads 选择→3 章、停止共享复读、CIO 真服务 Chromium 直读均成功。非真实跨设备，待热点。

- **L0.3,L1.3,L1.4 · PASS** G → 0，4/4；connectedDebugAndroidTest（D）→0，5/5；EPUB2 NCX、EPUB3 nav、封面、图文顺序、同页锚点，GBK 原件、位置与书签重分章撤销。下一步做旧库升级回归。

- **L1.5 · MANUAL** D→0，5/5。31467520 字节，484ms，331 章，20ms 采样进程 Java 堆峰值 136970848 B。取消与输入 ENOSPC 异常清理通过；真实写满待测。

- **L2.1,L2.2,L2.3,L2.4,L2.5 · DOING** 共享 CSS 与阅读面板已接入，下一步测试字体重排、跨章和标点。

- **L2.1,L2.2,L2.3,L2.4,L2.5 · DOING** G→0，4/4。Chromium/WebKit 390×844 各连续前后翻20屏，首章63屏、含预读共2次取章。并发 PUT 会冲突，L5 串行化；下一步全尺寸与重排。

- **L3.1,L3.2,L3.3,L3.4 · DOING** 接入触摸、键鼠、左右侧栏；下一步设备尺寸矩阵。

- **L3.1,L3.2,L3.3,L3.4 · DOING** G→0，JVM 4/4。1366 鼠标点中央误关闭已修复；sizes.cjs→0，双引擎各7种尺寸能打开目录及排版，3440 正文 756px。下一步加听书与键盘检查。

- **L4.1,L4.2,L4.3,L4.4,L4.5,L4.6,L4.7,L4.8 · DOING** CIO 上传编译首次→1（CancellationException 重名），限定类型后→0；G→0，4/4。AVD wlan0 自检和通知授权正常，upload.cjs 首次→1：两个同内容文件并发，先完成者文件名不定。改验同一书 ID 后→0：3本中成功1、重复1、损坏1，立即阅读及原生书架可见。待重连及端口测试，继续串行同步。

- **L5.1,L5.2,L5.3 · PASS** 锚点与串行队列接入 app.js；G→0，4/4，D 原件与回滚 1/1；sync.cjs→0，真实 CIO 双标签改宽不写、快翻9次、离线30秒、409 本地保留、接远端、后退，revision 2→4→5。下一步原生听书同锚点。

- **L5.4 · MANUAL** 双标签自动化 6 项断言通过；iPhone 与实际多设备听读接力待实测。

- **L6.1,L6.2,L6.3,L6.4,L6.5 · DOING** 系统服务/MediaSession 与 speech/controller.js 已接听书面板。G→0，6/6，新增分句及10次过期回调。API33 WebView 109 dvh=0 白屏，修复后 assembleDebug→0；相同中段正文截图复验，点击播放实际绑定 Google TTS，缺离线中文，正确提示安装。下一步浏览器矩阵与回调。

- **L1.2,L4.1 · PASS** JVM 8/8；设备首次端口占用触发 CIO acceptJob BindException 崩溃，加入绑定预检与监听协程异常处理后，am instrument -w → OK 7/7。含无 BOM 两种 UTF-16、旧版 1.json 建库→Room 2→重开两次、非当前来源缓存、进度15/书签保留、端口占用回退和释放。下一步翻页与真实 API。

- **L7.1,L7.2,L7.3,L7.4 · DOING** lintDebug 1→0，修通知授权常量、Activity 获取和封面状态。matrix.cjs →0 两引擎×7 尺寸；voices.cjs 1（缺 lake）→0，离线两引擎开始及暂停。继续检查正文跨章、重排、语音及上传。

- **L1.1 · PASS** G、am instrument -w →0，8/8。原生 SAF 单本、网格/列表、切到导入时间、历史、设置、回书架均通过（shelf.txt）；批量走同一导入器，取消与重复用例通过。新增移出后旧共享地址返回404、原生历史正文可读、重新导入恢复测试。下一步核对排版。

- **L2.1,L2.2,L2.3,L2.4,L2.5 · PASS** pages.cjs 首次→1，WebKit 行尾逗号越界11.22px，截图 webkit-pages-failure；去悬挂标点，G→0、重装→0，pages.cjs→0。两引擎各3章75屏，24033个正文 UTF-16 位置无越界，前后翻、3秒定时、8px/s滚动、触碰暂停均通过。reading.cjs→0，字号、旋转4次、刷新、书签及历史返回，锚点 l19-0；transfer.cjs→0，图延迟500ms无跳动。下一步键鼠与手机。

- **L3.2,L3.3,L3.4 · PASS** G→0；matrix.cjs→0，2×7 尺寸正文、目录、排版、听书面板，最宽正文756px。reading.cjs→0，2/2 键盘翻章、选区、空格、横双竖单通过。下一步 AVD 音量键。

- **L4.2,L4.4,L4.8 · MANUAL** G→0；模拟器 Android 13 wlan0 真监听、截图解码二维码2/2、关移动数据健康检查1/1、端口及启停2/2；ADB转发与宿主浏览器不等于真实跨机热点，三种物理网络、锁屏15/30分钟待测。下一步网络恢复。

- **L4.3,L4.5,L4.6,L4.7 · PASS** network→0，AVD Wi-Fi关4s后断开、开6s后原址恢复；reconnect.cjs→0 两引擎初次读进度时断连，恢复不刷新且revision不变。reading.cjs→0，gzip/304/404/no-store、同章20屏仅3次含预读。upload.cjs→0 成功/重复/失败各1，transfer.cjs首轮1（取消前已入库），在解析状态出现即点击后两次0，30MiB取消无半书，离线重试成功。下一步听读位置。

- **L6.1,L6.3 · PASS** G→0，JVM 8/8（含分句及10次旧回调检查）。voices.cjs→0，Chromium 21、WebKit 11个本地中文选项，断浏览器网络后播放状态和高亮、暂停通过。narration.cjs→0，2/2换音色、2倍速、暂停恢复10次、跨三章、末句l5-0写回及缺API降级。下一步后台验证。

- **L6.2,L6.4,L6.5 · MANUAL** AVD 服务与缺中文包引导通过；Android 无已装离线中文声音，无真机锁屏、耳机、来电、人耳听音和完整定时实测。WebView 仅调用原生，前后台恢复路径代码走查。下一步专项回归。

- **L7.1,L7.2 · PASS** G→0，JVM 8/8，am instrument→0 8/8。matrix、pages、reading、transfer、reconnect →0，浏览器无外站请求，含重排、插图、断线。下一步实体设备边界核验。

- **L7.3 · MANUAL** adb devices→0，仅 emulator-5554，真机组合缺失。模拟器网络切换→0，Mac Chromium/WebKit回归完成；物理联调清单见报告。继续代码与入口检查。

- **L3.1 · PASS** 设置音量键、常亮、亮度57% → 进入river → input keyevent 25/24 → 返回，退出0，revision 125→126→127；dumpsys window KEEP_SCREEN_ON→null。触摸菜单见矩阵。下一步接力核对。

- **L7.4 · PASS** 运行时路由及资源检索、书架和各面板走查，未见旧联网入口。修首次听书从屏首而非同步句开始；G→0，handoff.cjs 两次0，Chromium双页及WebKit单页复读一致（l60-0:21、l112-0:0），sync及narration复测0。继续L8。

- **L8.1,L8.2,L8.3,L8.4 · DOING** 执行最终构建、整理中文说明、实测证据与仓库审查。

- **L8.1 · PASS** 按序执行 :app:testDebugUnitTest、:app:lintDebug、:app:assembleDebug、:app:assembleRelease、:app:connectedDebugAndroidTest、G，退出码均 0。JVM 8/8、Android 13 AVD 8/8，0 跳过；lint 0 错误 35 警告。Debug 验签、摘要复核、覆盖安装和冷启动均成功（1164 ms）；Release 未签名。见 docs/evidence/{build,apk,install}.txt。下一步整理文档及实测矩阵。

- **L8.2 · PASS** 更新 README、LAN、API、架构、许可、测试报告和发布说明；标识旧版任务归档。检查 65 个相对链接，缺失 0，退出 0；Debug shasum -c 再核对 OK。保留 21 张截图（含 2 张修前）、20 份测试证据。下一步审阅项目登记与 CI。

- **L8.1 · DOING** L8 审核发现进程中止不能执行 finally，补 L1.5 启动清理及写入失败测试；此前 APK 校验仅作阶段记录，重新执行交付构建。

- **L1.5 · PASS** 补充启动时串行清理临时目录、分片。/dev/full 设备测试退出 1（EACCES），改用独立 SQLite 限额，首次退出 1（Room 二次回滚遮盖 SQLITE_FULL）；保留原异常并统一提示。修复 Uploads 括号编译错误（1）后设备测试两轮 0、10/10。验证原件及目录完好、释放空间重试 120 章成功；最终 APK 上传时强停再冷启，共享重开后无残片，3 书 ID、抽查正文、位置和书签一致，退出 0。未实际填满设备文件系统。31,467,520 B 导入 567 ms、331 章，进程 Java 堆采样峰值 175,654,960 B。下一步复核最终产物。

- **L8.1 · PASS** 修复后按序重新执行 unit、lint、assembleDebug、assembleRelease、connectedDebugAndroidTest、G，均 0。JVM 8/8、设备 10/10，无跳过，lint 0 错误 35 警告。最终 Debug 验签、校验、覆盖安装退出 0，冷启 1563 ms；upload、transfer 各 0；摘要以 docs/evidence/apk.txt 为准。下一步复核交付链接。

- **L8.3 · PASS** 根登记已存在，沿用根索引约定，只更新拾阅描述，CI 限定项目路径并校验标签。版本匹配 0，不匹配、预发布及他项目各预期 1，4/4；未调用远端发布。下一步审查工作树。

- **L8.4 · PASS** 仓库根 git diff --check、git status --short、git diff --stat、git ls-files --others --exclude-standard novel-reader-android 均退出 0。项目 123 个未跟踪文件逐项查验；忽略 build、原工程备份、签名及 local.properties，无个人小说或测试依赖入库。原有 Vue 等差异保留。66 个相对链接及两份 APK 大小、摘要与报告一致。21 张截图、21 份证据。已关闭共享、移除测试转发。本轮未提交、推送、打标签或发布。下一步仅余实体设备联调与听音，见 docs/TEST_REPORT.md。

## 本轮交付

44 项中 35 PASS、9 MANUAL。尚待实体设备：L0.5、L4.2、L4.4、L4.8、L5.4、L6.2、L6.4、L6.5、L7.3。待测步骤、三种网络、锁屏和听音边界见 [实测报告](docs/TEST_REPORT.md)。最终 Debug SHA-256：`cbca197b88cd9bd2c1ec446d1d3a3761f93bd3bc91d2116597b42b27616af76c`。

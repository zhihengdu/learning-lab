> **旧版归档，已停止执行。** 当前验收以仓库根 `novel-reader-local-v2.md` 为准，见 [V2 任务](TASKS_LOCAL.md) 和 [执行记录](PROGRESS_LOCAL.md)。

# 拾阅开发清单

## P00 环境与构建基线

- [x] P00.1 PASS 名称“拾阅”，英文 Novel Reader。目录 novel-reader-android，包名及 applicationId 为 io.github.zhihengdu.novelreader，versionName 0.1.0，versionCode 1，minSdk 26。Android 原生 Kotlin + Compose + Material 3。独立 Gradle Kotlin DSL，单 app 模块，Gradle Wrapper 随项目提交。不要让其他子项目成为运行依赖。
- [x] P00.2 PASS 检查 java -version、/usr/libexec/java_home -V（仅 macOS）、ANDROID_HOME、ANDROID_SDK_ROOT、~/Library/Android/sdk、adb devices、可用 SDK 平台。只读参考 tracekeep-android 的 wrapper、gradle/libs.versions.toml、插件与工具链组合。优先采用已验证的 JDK 17 兼容组合，核对 AGP、Kotlin、Compose、KSP、Room 和实际 SDK。锁定版本，禁止动态 +。本机路径放忽略的 local.properties。若缺工具，查找 Android Studio 内置 JDK 和现有 SDK，再考虑项目局部安装。不要擅自接受许可或修改系统。
- [x] P00.3 PASS 技术栈固定为 Compose Navigation、ViewModel、StateFlow、Coroutines、OkHttp、Jsoup、Room + KSP、DataStore、Kotlin Serialization、Android WebView、系统 TextToSpeech、ZXing Core。Web 服务优先 Ktor Server CIO。手动依赖注入 AppContainer。按阶段加依赖。先完成最小可运行 Activity，主界面显示名称和空书架。
- [x] P00.4 PASS 从仓库根执行以下命令，后文默认在子项目中执行 Gradle。
   cd novel-reader-android
   ./gradlew --version
   ./gradlew :app:assembleDebug :app:testDebugUnitTest --stacktrace
   有已授权的专用测试设备时运行 ./gradlew :app:installDebug 并启动。多个设备要指定测试目标，不能清除用户数据。
- [x] P00.5 MANUAL 提前验证两项高风险依赖。用隔离测试验证 CIO 在 Android 上能启动、访问 /health、停止、重新绑定，检查 Android 8 兼容性。若确认不兼容，用同一 LanServer 接口换经构建验证的轻量嵌入式 HTTP 服务并记录原因。不要基于猜测换栈。其次用真实网络验证两个搜索引擎的可访问性、结果形态及限制，记录日期、状态和有效链接数，不保留隐私内容。没有网络或设备单列阻塞，继续开发离线测试。

## P01 目录、数据与页面骨架

- [x] P01.1 PASS 在 app/src/main/java/io/github/zhihengdu/novelreader/ 下按用途分包。
  - [x] P01.1 PASS app/ 放 AppContainer、Application 和导航，ui/ 下分 bookshelf、search、reader、catalog、downloads、settings、lan。
  - [x] P01.1 PASS data/db/ 放 Room、实体、DAO 与迁移，data/preferences/ 放设置，data/repository/ 放数据访问，data/network/ 放客户端与请求策略。
  - [x] P01.1 PASS domain/ 放纯数据类和用例，search/ 放 SearchProvider 与聚合器，parser/ 放正文、目录、翻页、规则，reader/ 放分页、进度、换源。
  - [x] P01.1 PASS importer/、download/、tts/、lan/、update/ 各自独立。网页静态文件放 app/src/main/assets/web/。测试 HTML 放 app/src/test/resources/fixtures/。文档放 docs/。
- [x] P01.2 PASS 数据流固定为 UI 或 Web 路由 → 业务用例 → Repository → 数据库或网络。Web 和安卓共用搜索、正文、缓存与进度逻辑。Composable、Activity、HTTP 路由中不得复制解析算法。网络、解析、文件和数据库处理不阻塞主线程。请求可取消，异常返回明确类型，保留协程取消语义。
- [x] P01.3 PASS Room 最小表设计。主键使用稳定 ID，时间用毫秒，明确索引、外键和事务。
  - [x] P01.3 PASS Book(id,title,author,kind,coverPath,inShelf,activeSourceId,createdAt,updatedAt)，kind 为 ONLINE、TXT、EPUB。阅读历史独立于收藏。
  - [x] P01.3 PASS BookSource(id,bookId,host,detailUrl,catalogUrl,ruleId,lastSuccessAt)，同书保留多个来源。Chapter(id,sourceId,ordinal,title,normalizedTitle,url,localRef)，本地书也用本地来源。章节唯一键包含来源，不用标题做全局主键。
  - [x] P01.3 PASS ChapterContent(chapterId,filePath,contentHash,byteSize,complete,pinned,lastAccess)，正文存私有文件，临时写完原子替换。临时预读可淘汰，主动下载及导入原文不可被自动删除。
  - [x] P01.3 PASS ReadingProgress(bookId,chapterId,paragraphIndex,charOffset,anchorText,percent,revision,updatedAt)，Bookmark、History、DownloadJob、SearchProviderConfig、SiteRule 分表。多表更新用事务，导出 schema，禁止破坏性迁移。
- [x] P01.4 PASS 设置持久化主题、排版、音量键、常亮、预读数量、缓存上限、TTS 参数、更新偏好。Web 密码与会话不能明文长期存储。
- [x] P01.5 PASS UI 采用克制的微信读书式布局，自主设计图标与配色。底部“书架 / 搜索 / 我的”。书架顶部继续阅读，下方书籍列表，长按管理。我的包含历史、缓存下载、导入、搜索引擎、站点规则、局域网服务、阅读偏好、更新和关于。所有页面覆盖加载、空数据、成功、错误、重试，返回保留列表位置。未接通的功能不得以成功提示占位。
- [x] P01.6 PASS 验收：建库、收藏、取消收藏仍保留历史、重启恢复设置、按来源保存同名章节，DAO 测试和 Debug 编译通过。

## P02 多搜索引擎与聚合

- [x] P02.1 PASS 定义 SearchProvider，至少具有 id、displayName、enabled、search(query,page 或 cursor)。各自实现 BaiduProvider、BingProvider、SogouProvider、So360Provider、GoogleProvider、DuckDuckGoProvider 和 CustomProvider。前四默认启用，后两默认关闭。每个引擎独立构造请求、解析、翻页、识别无结果和验证页面。不能让六个名称指向同一个接口。
- [x] P02.2 PASS 优先采用允许使用的公开接口或可访问的公开搜索结果页。不要假设 CSS 选择器永远有效。逐个检查可用方式并记录实测状态。需要用户密钥的接口提供配置，禁止把私钥嵌入 APK。遇到验证码、登录、访问限制或 429 时明确标记并退避，可由用户手动打开原站。禁止绕过验证、付费、访问控制。未验证引擎不得标可用。
- [x] P02.3 PASS 默认搜索用户原文，可切换“小说优化”追加“小说 目录 正文”。支持书名、作者、关键词、搜索历史删除、粘贴公开网页 URL 直达解析。自定义模板使用 {query}、{page}，支持起始页、步长、结果项/标题/链接/摘要选择器、测试、保存、启停、删除和恢复默认。编码一次，支持中文空格、&、+。禁止用户脚本。
- [x] P02.4 PASS SearchCoordinator 使用 supervisorScope + 并发上限 3，单引擎超时默认 10 秒，全局首轮 20 秒。结果分批展示，独立显示各引擎成功数、超时、被限制、失败和重试。新检索取消旧请求并按 requestId 丢弃迟到响应。下一页按引擎维护游标，避免重复追加和无限请求。
- [x] P02.5 PASS RawResult 至少包含 title、url、snippet、engineIds、host、rank。过滤明确的广告标识、无效协议、下载推广。解析相对地址和受支持的跳转链接。URL 规范化只去已知追踪参数和无意义片段，保留 id、chapter、page 等业务参数。相同最终 URL 合并并保留全部来源。不要为了展示而立即抓取所有详情页。
- [x] P02.6 PASS 两个结果标签“小说聚合 / 网页结果”。从标题、摘要、明确的书名作者字段解析候选。规范化书名号、空白、网站后缀。书名和作者均一致才高置信合并，作者未知仅列为候选，作者冲突禁止误合并。按书名命中、作者命中、目录/正文特征、跨引擎命中排序。无法聚合仍显示网页结果。卡片显示可确认的信息，缺失作者或章节数不得编造。
- [x] P02.7 PASS 点击正文链接直接进入阅读器；点击目录打开上次章节或第一章并可展开目录；详情页先找目录或开始阅读。点击聚合结果使用上次成功来源或最高可信来源，始终保留选源按钮。失败时显示原因、重试、换源、原网页入口。
- [x] P02.8 PASS 验收：六个适配器各有独立测试，至少覆盖正常、空结果与限制页。验证两个真实引擎同一次搜索返回有效结果才可认定多引擎联调成功。单引擎失败不影响其余，重复链接只展示一次，同名不同作者分开，二次检索无串数据。记录没有实测通过的引擎。

## P03 网页获取、正文提取与广告过滤

- [x] P03.1 PASS 实现 PageFetcher.fetch → HtmlPage(finalUrl,html,charset)，PageClassifier.classify → DETAIL / CATALOG / CHAPTER / BLOCKED / UNKNOWN，ContentExtractor.extract → ChapterPage(title,paragraphs,prevChapter,nextPage,nextChapter,catalog,confidence)。原始 DOM 先提取导航，再复制清理正文。链接按最终 URL 解析。
- [x] P03.2 PASS 默认 OkHttp + Jsoup。识别 BOM、响应头、meta charset、UTF-8、GB18030，异常编码可手动重试。限制每次响应解压后大小、超时、重定向次数和同站并发，处理 403、404、429、5xx 和网络中断。默认 HTTPS，不全局忽略证书错误。对外抓取只允许公开 HTTP(S) 目标，按实际网络安全配置处理旧 HTTP 站点。
- [x] P03.3 PASS 优先匹配已启用站点规则，再尝试 article、main、#content、#chaptercontent、.read-content、.chapter-content 等。无直接命中时给候选打分，依据正文长度、自然段数、中文标点密度、链接文本比、导航广告占比。避免把目录、整页 body、评论区误识别为正文。短章节可保留并提示低置信度。
- [x] P03.4 PASS 清除 script、style、iframe、表单、悬浮层、导航、推荐、广告节点。正确处理 br、p、div、HTML 实体、全角空格、空行。按完整段落及明确标记过滤推广内容，不可因为出现“广告”“下载”“手机”等普通词就删除正文。支持切换轻度/标准过滤及恢复原网页。阅读器只渲染提取后的文本，不加载原网页广告资源。
- [x] P03.5 PASS 静态解析失败且疑似动态网页时，允许用户启用受限 WebView 渲染。仅在可用的 Android UI 生命周期内运行，设置超时，等待正文稳定后提取 DOM 复用同一解析器。无 JS 原生桥、无文件访问、无混合内容放宽、无证书放行、无任意跳转和弹窗。结束释放 WebView。后台或 Web 客户端无法安全渲染时返回需手机端打开的明确提示。原网页查看使用外部浏览器。
- [x] P03.6 PASS 验收：测试 UTF-8、GBK、正文夹广告、误删保护、目录误判、短章、动态占位、验证码、无正文。打开一篇真实可访问的授权或公版文本并检查正文；无法联网则记录。

## P04 核心难点：分页合章、目录与换源

- [x] P04.1 PASS 单独实现 ChapterIdentity、NavigationResolver、ChapterMerger、CatalogParser、SourceMatcher。明确区分网站分章、同章网站分页、阅读器屏幕分页，三者不可混用。保留原始标题，另建标准化标题去掉末尾 (1/3)、（第2页）、_2 等明确页码，保留卷名、章节号及“上/中/下”。识别中文数字、阿拉伯数字、序章、番外。
- [x] P04.2 PASS 先解析“上一章 / 下一章 / 上一页 / 下一页 / 目录 / 余下全文”、rel、候选 URL 和页码。显式下一章通常为边界。“下一页”仅为候选。结合标准化章节标题、卷章号、当前页码递增、URL 主体、目录顺序进行确认。章号或卷号改变优先判为新章，即使按钮写着下一页。URL 后缀只能辅助，不能靠拼 _2.html 猜测。无可靠证据时停止自动拼接并提供手动继续。
- [x] P04.3 PASS 按下面流程写实际代码并逐个测试。
  - [x] P04.3.a PASS 若从 100_2.html 进入，沿已确认同章的上一页或首页链接回溯到第一页，防循环。无法回溯时提示可能缺页。
  - [x] P04.3.b PASS 初始化 visitedFinalUrls、seenPageHashes、paragraphs、nextChapter、complete。请求首个页面，保存首屏内容，后续加载显示“正在合并第 N 页”。每次检查取消、超时、最终地址和正文哈希。
  - [x] P04.3.c PASS 解析下一候选。若新章，保存其 URL 作为 nextChapter，禁止把任何新章正文拼入本章。可缓存已获取的新章第一页供下次使用。若同章，去重并追加，继续。无分页且确认到达结尾则完成。区分没有下一章与请求失败。
  - [x] P04.3.d PASS 仅比较上一页末尾与下一页开头最长连续重叠段，默认最多比较 8 段。短句、人物反复对白不能全局去重。重复页面、循环链接、异常跳转、中途超时、页数或体积超限时保留已读内容，标记不完整，允许从失败页重试且不重复正文。单章默认最多 30 个页面、合并文本 2 MiB、总时限 60 秒。自动跟随限同源或明确可信站点规则。
  - [x] P04.3.e PASS 章节阅读、离线下载、预读和 Web 端必须复用同一个 ChapterMerger。完整缓存不能被部分结果覆盖。下一章用最终确认的新章链接或目录邻项，上一章应指向其首个分页。
- [x] P04.4 PASS 目录抓取支持多页目录、相对链接、章节去重、正序倒序、卷标题、最新章节重复区、搜索定位当前章节和手动刷新。目录分页使用独立 visited 和上限，分页加载，先展示已有目录。未找到目录时仍可按上下章阅读。
- [x] P04.5 PASS 换源时匹配同书同作者，按卷号、章号、标题相似度排序，提供候选和手动选章。新来源获取成功后事务切换，失败保留旧来源。优先按原文锚点恢复，无法定位再按章节比例恢复。不能仅按列表下标跳转。
- [x] P04.6 PASS 必测固定案例：100.html → 100_2.html → 100_3.html → 101.html。断言合并结果严格等于预期三页文本、无第四页内容、nextChapter 指向 101.html。从第二页进入结果相同。另测下一页实际是下一章、跨卷同章号、A→B→A、不同 URL 同内容、第二页 500 后恢复、无标题无依据、重复短对白、30 页上限、同站跳转到外站、多页目录、换源章节偏移。使用本地 HTML 与 MockWebServer，生产网络限制仅由测试注入替身隔离。

## P05 原生阅读器

- [x] P05.1 PASS ReaderScreen + ReaderViewModel + ReaderPaginator。打开后默认沉浸阅读。点击中间显示/隐藏菜单，左侧前翻，右侧后翻。顶部返回、书名、来源、书签、更多；底部目录、上一章、进度条、下一章、亮度、排版、听书。首末章禁用不可用按钮。系统返回先关闭面板再离开。切换横竖屏保持锚点。
- [x] P05.2 PASS 上下滚动采用按段落的 LazyColumn。左右翻页用 HorizontalPager，根据正文实际可用宽高、字体、字号和行距用 TextMeasurer 或等效排版测量按行切页，避免裁字、重复、遗漏及拆开代理对。尺寸改变重新分页，恢复文字锚点。不能按固定字符数切屏。跨章防重复触发，失败可重试。目录抽屉支持搜索、反序及跳转。
- [x] P05.3 PASS 主题白色、护眼绿、羊皮纸、深色、纯黑。字号 12～36sp、行高 1.2～2.4 倍、段距 0～32dp、边距 8～48dp，提供恢复默认。独立窗口亮度和跟随系统，退出恢复。常亮和音量键翻页只在阅读页生效，默认关闭。自动滚动可调速度，左右翻页模式允许定时翻屏，触摸或进入后台暂停。
- [x] P05.4 PASS 阅读进度保存章节、段落、字符偏移、短文本锚点和比例，滚动节流约 1 秒，切章、离开和 onStop 及时落库。重新进入优先锚点，失败才按比例。书签可添加、命名、定位、删除。书架显示最后阅读章节、进度和时间，支持移出书架、历史单条删除和全部清空。
- [x] P05.5 PASS 预读默认下一章，可设 0～5 章，优先缓存，切书取消旧请求，同章请求合并。弱网保留可读内容。验收两个模式可跨章，改变字号不跳回开头，重新启动恢复，音量键和亮度退出后正常。对分页拼回原文一致性做自动测试。

## P06 下载与缓存

- [x] P06.1 PASS 提供当前章、后续 N 章、自选起止章、整本下载，仅对允许离线保存的内容启用。整本下载基于实际目录，目录不完整时明确提示范围。显示书名、总数、完成、失败、占用、进度，支持暂停、继续、取消、失败重试、仅 Wi-Fi 和断点恢复。
- [x] P06.2 PASS Room 持久化任务及分章状态，WorkManager 分批调度。默认同站并发 1、全局 2，尊重 Retry-After，短暂故障指数退避最多 3 次，验证或权限错误暂停。队列幂等，进程重启不重复下载已完成章节。空间不足提示并停止。正确处理 Android 对长任务的限制。
- [x] P06.3 PASS 缓存按书、来源和章节隔离。临时缓存默认上限 200 MiB，按最近最少使用清理。主动离线下载和导入文件独立管理，移出书架不自动删除。清理提供范围、预计释放空间和二次确认。飞行模式下书架、目录、已缓存正文及书签可用，未缓存给明确提示。
- [x] P06.4 PASS 验收：下载三章，中断第二章，重启恢复，断网可读。清理临时缓存不影响主动下载和本地书。

## P07 本地 TXT 与 EPUB

- [x] P07.1 PASS 用系统文件选择器 SAF 导入，支持取消和重复文件识别，不申请全盘读写。流式复制到应用私有目录，按内容哈希去重。导入失败清理临时文件，原文件保持不变。
- [x] P07.2 PASS TXT 支持 UTF-8/BOM、UTF-16、GB18030，提供编码预览和手动切换。识别第X卷、章、节、回、序言、番外及 Chapter N，标题只匹配独立短行，保留首章前内容。无章节按合理段落分块，长文件建立索引，禁止一次性载入整本巨型文件。
- [x] P07.3 PASS EPUB 支持无 DRM 的 EPUB 2/3。读 container.xml → OPF → manifest/spine → nav 或 NCX，按 spine 顺序处理 XHTML。保留标题、段落、基本插图与封面，资源走受控本地 ID。禁执行脚本、外部实体与远程资源，限制压缩包条目、解压大小和路径，防止目录越界。损坏或受保护文件提示原因。
- [x] P07.4 PASS 本地书复用同一阅读、书签、进度、TTS 和授权局域网阅读流程，不出现无意义的换源入口。验收自建 UTF-8、GBK、无标题 TXT、EPUB 2/3、损坏包及异常路径样例，重启后仍可读。

## P08 系统听书

- [x] P08.1 PASS 使用 Android TextToSpeech，检查初始化、语言、语音包、引擎可用性。无中文语音给出系统设置入口。按句分片且不超过引擎最大输入长度。记录 utteranceId 与原文位置，当前段高亮。
- [x] P08.2 PASS 支持从当前位置开始、播放、暂停、继续、停止、上一段、下一段、语速 0.5～2.0、自动下一章、定时 15/30/60 分钟及本章结束停止。暂停后从正确位置恢复。翻章或切书清空旧队列，忽略过期回调。
- [x] P08.3 PASS 支持锁屏和后台播放，正确处理媒体前台服务、通知控制、音频焦点、耳机断开、来电和资源释放。停止听书不应关闭局域网服务。真机验证语音、定时、跨章、通知和无语音包情况，模拟回调测试队列状态转换。

## P09 局域网服务与同步

- [x] P09.1 PASS 手机是唯一业务服务端，不要求电脑、云数据库、注册账号或公网端口。设置页手动开启，默认关闭，不开机自启。只绑定选定 Wi-Fi 或以太网局域网地址，默认端口 8080，可修改。显示真实地址、二维码、复制、访问码、重置、已连接会话及断开、停止。端口冲突提供替代，断开网络或切换网络停止旧监听并撤销会话。不要绑定所有接口或自动配置公网映射。
- [x] P09.2 PASS Android 前台服务必须根据实际 targetSdk 和 Android 官方文档选择符合用途的服务类型、声明与权限，核实系统时限和后台启动限制，不能为规避限制冒用类型。由可见页面启动，常驻通知提供停止按钮。不能合法持续后台服务时明确说明前台可用范围，登记未完成项。关闭释放端口、协程及会话，测试锁屏、切网与重启。
- [x] P09.3 PASS 默认每次启动生成随机 8 位访问码，二维码仅含地址，访问码单独输入。使用安全随机数，登录失败按来源限速，连续 5 次错误暂时锁定。会话用随机高熵 token，HttpOnly、SameSite=Strict Cookie，过期失效，重置访问码踢出旧会话。默认只读，可在手机端授权每个会话管理功能。明确提示普通 HTTP 为明文，仅用于可信局域网。手机可选择允许共享的书籍，未授权书籍的目录、正文、搜索关联和进度都不能泄露。
- [x] P09.4 PASS 除登录页、必要静态资源及最小存活检查外，全部接口先鉴权。管理操作检查权限、Origin/Host 和 CSRF token，禁止宽泛 CORS。限制请求体、分页大小、并发和频率。只按服务端 ID 取文件。外部 URL、搜索模板和重定向每跳校验协议、解析后 IP 和实际连接目标，阻止回环、私网、链路本地、保留地址及 DNS 重绑定。不要暴露通用 URL 代理、任意文件读取、命令执行或原始数据库接口。日志隐藏密码、token、密钥和正文。
- [x] P09.5 PASS 实现并在 docs/LAN_API.md 记录以下最小路由，统一前缀 /api/v1。列出请求、响应、权限、失败案例。响应 JSON 使用 data 或 error.code、error.message。采用 400/401/403/404/409/429/5xx，禁止返回堆栈。
  - [x] P09.5 PASS POST /session，GET /session，DELETE /session。
  - [x] P09.5 PASS GET /books，GET /books/{id}，GET /books/{id}/chapters，GET /chapters/{id}/content。
  - [x] P09.5 PASS GET 与 PUT /books/{id}/progress，GET 与 POST /books/{id}/bookmarks，DELETE /bookmarks/{id}。
  - [x] P09.5 PASS POST /search，GET /search/{jobId}，POST /results/{id}/open。限制结果 ID 的归属及有效期。临时阅读与收藏分开。
  - [x] P09.5 PASS POST /books，DELETE /books/{id} 仅移出书架，GET /books/{id}/sources，POST /books/{id}/switch-source。
  - [x] P09.5 PASS GET 与 POST /downloads，POST /downloads/{id}/actions，GET /cache，POST /cache/clear。
  - [x] P09.5 PASS GET 与 POST /providers，PUT 与 DELETE /providers/{id}，返回脱敏配置。以上管理能力按会话授权，读者可保存阅读进度及个人书签，管理权限不能绕过书籍范围。
- [x] P09.6 PASS 手机和 Web 共享同一份阅读进度。更新带 baseRevision，数据库事务比较并递增 revision，冲突返回 409 和最新进度，界面可选“沿用本机 / 跳到另一设备位置”。禁止简单用最大章节或客户端时间覆盖。Web 阅读时每 2 秒以内合并写入，隐藏时尽力提交，重新聚焦时拉取，运行中每 5 秒检查新版本，只有用户实际移动才写回。安卓监听 Room 更新，避免互相触发回写。断线可恢复，旧进度不能无提示覆盖新进度。
- [x] P09.7 PASS 验收：未登录拒绝、越权拒绝、跨书 ID 拒绝、重置立即失效、端口冲突、切网关闭、两设备进度冲突、远端停止后不可访问。路由自动测试和真实局域网测试分开记录。

## P10 浏览器完整客户端

- [x] P10.1 PASS 原生 HTML/CSS/JavaScript，静态资源打入 APK，由手机同源提供。禁止依赖 CDN、外部字体、Node 常驻服务或外部站点。拆为 index.html、styles.css、api.js、app.js、reader.js 等，禁止把业务全塞在单文件。优先适配 iPhone Safari、iPad、Android Chrome、Mac 和 Windows。处理安全区、横竖屏、窄屏与桌面阅读宽度。
- [x] P10.2 PASS 实现登录、书架、继续阅读、双模式聚合搜索、选源、添加、移出、目录定位、阅读、书签、进度同步、换源、下载与缓存管理、搜索引擎管理、退出。授权不足显示只读原因。支持滚动和左右翻页、触摸手势、方向键、排版主题、自动滚动，Web 排版偏好保存在当前浏览器。手机系统 TTS 及服务开关由安卓端管理。
- [x] P10.3 PASS 使用 textContent 安全渲染文本，禁止拼接外站 HTML，限制 CSP，不存储访问码，不把会话写入 URL。提供断网重试、会话过期、手机服务关闭、空目录和加载失败界面。无需手机屏幕投射，浏览器阅读不能强制翻动手机当前页面。
- [x] P10.4 PASS 验收：用浏览器自动化或可用浏览器验证 390px、768px、1440px 三种宽度。至少走完登录 → 搜索 → 打开 → 收藏 → 切章 → 手机端恢复 → 换源 → 离线缓存 → 退出。没有 iPhone 真机时不能将浏览器模拟写成 iOS 实测。

## P11 站点规则与独立更新

- [x] P11.1 PASS JSON 规则为通用解析的可选补充，只允许声明式字段，不执行 JavaScript、远程代码、任意表达式或动态插件。支持导入、导出、编辑、校验、测试 URL、预览提取、启停、优先级、恢复内置和回滚。精确域名优先，子域名必须按域名边界匹配。单字段失效回落通用算法。首版不要求兼容 Legado。
- [x] P11.2 PASS 在 docs/RULES.md 给出实际可导入示例与字段说明，并为以下结构写对应 fixture 和校验测试。
   {"schemaVersion":1,"id":"demo","version":1,"hosts":["fiction.example.org"],"charset":"auto","selectors":{"bookTitle":"h1","author":".author","catalogLink":"a.catalog","chapterLinks":"#list a","title":"h1","content":"#content","remove":[".ad",".recommend"],"prevChapter":"a.prev","nextPage":"a.page-next","nextChapter":"a.chapter-next"}}
   示例只用于测试，不声称为可用书源。限制规则体积、字段、选择器复杂度和匹配域名，预览显示命中数量与错误。
- [x] P11.3 PASS App 自动检查 zhihengdu/learning-lab 的 GitHub Releases，可关闭，默认每日最多一次，并提供手动检查。按列表分页过滤严格匹配 novel-reader-android-vX.Y.Z 的已发布稳定版，忽略其他项目、草稿和预发布。不得使用仓库全局 latest 判定。数值比较版本，核对 versionCode、包名、资产名、SHA-256 和签名身份，下载失败不影响阅读。提示用户确认后调用系统安装界面，不静默安装。无版本时明确显示未发现本项目发布。
- [x] P11.4 PASS 规则独立版本号，支持从仓库默认分支 novel-reader-android/rules/manifest.json 检查并手动更新，无需升级 APK。仓库中提供有效初始 manifest 和规则包，可为空规则集，不添加假站点。固定可信 HTTPS 来源，校验协议版本、大小、摘要、规则字段及兼容版本。下载到临时区，验证通过才原子切换，保留上一版，禁止覆盖用户自定义规则。若配置签名校验则密钥只能在维护者端，不能在仓库提交私钥。验证错误、断网或 404 保留现有版本。
- [x] P11.5 PASS 验收混合项目 Release 列表、旧版本、v0.1.9 与 v0.1.10、无网络、包名错误、签名错误、摘要错误、规则回滚。未发布时用本地响应测试并注明未线上验证。

## P12 集成、构建与仓库登记

- [x] P12.1 PASS 补齐子项目 README.md、CHANGELOG.md、docs/ARCHITECTURE.md、docs/RULES.md、docs/LAN_API.md、docs/TEST_REPORT.md、docs/RELEASE.md。包含安装、构建、使用、权限用途、局域网风险与排障、缓存位置、支持引擎实测表、已知限制、规则维护、签名和升级。只能使用真实截图和实际测试数据。
- [x] P12.2 PASS 在子项目执行，逐条保留结果。
   ./gradlew :app:testDebugUnitTest --stacktrace
   ./gradlew :app:lintDebug --stacktrace
   ./gradlew :app:assembleDebug --stacktrace
   ./gradlew :app:assembleRelease --stacktrace
   adb devices
   ./gradlew :app:connectedDebugAndroidTest
   最后一项要求有可用测试设备。无签名可验证 unsigned release 编译并明确其不可直接安装。用实际生成路径与 shasum -a 256 或 sha256sum 验证 APK。不能把 Debug 假冒 Release。没有签名材料时保留可安装的 Debug APK。不要提交 build/、缓存、local.properties、签名文件或密钥。
- [x] P12.3 PASS 集成验证至少覆盖：首次打开空书架 → 两引擎真实搜索 → 聚合与原始切换 → 阅读 → 三页合章 → 下一章 → 收藏 → 强制重启恢复 → 下载 → 飞行模式阅读 → 换源 → TXT/EPUB → TTS → 手机开启服务 → 第二台设备登录阅读并同步 → 关闭服务。使用授权或公版内容。每项记录环境、命令、预期、实际、证据和 PASS/FAIL/MANUAL/BLOCKED。检查 API 26 与较新 Android 版本，缺设备如实标注。
- [x] P12.4 PASS 根目录遵循现有 docs/release-projects.json 的真实 schema，将 novel-reader-android 登记到合适分类，优先参考 tracekeep-android，加入分类 projects 列表与项目映射，名称“拾阅（Novel Reader）”，平台 Android 8.0+，文档 novel-reader-android/README.md，未发布 releases 为空。根 README 仓库结构补一行。执行 python3 scripts/update-release-index.py 前先看参数及写入范围，保护现有改动。检查自动生成区域和 docs/RELEASES.md 差异；若脚本连网失败或造成大量无关变更，在临时副本排查，只合入本项目准确内容，不伪造下载地址，不覆盖用户修改。
- [x] P12.5 PASS 新增独立 GitHub Actions。普通 push/PR 按子项目路径过滤，执行单元测试、lint、构建 Debug，上传带项目名的 artifact。workflow_dispatch 默认只验证。Tag 只匹配 novel-reader-android-v*，发布 job 再严格校验完整 SemVer 三段与 Gradle versionName 一致，测试通过才发布。默认 contents: read，仅发布 job 授予 contents: write，PR 禁用签名凭据。使用仓库 Secrets 的 NOVEL_READER_KEYSTORE_BASE64、NOVEL_READER_STORE_PASSWORD、NOVEL_READER_KEY_ALIAS、NOVEL_READER_KEY_PASSWORD，临时还原并清理，禁止打印。缺失时发布明确失败，普通 CI 不受影响。
- [x] P12.6 PASS 发布资产遵循仓库命名规范，App 更新器与 workflow 使用相同命名，如 novel-reader-android-v0.1.0-release.apk 和对应 .sha256。用 apksigner 验证签名。只发布当前项目，已有同名 Release 不覆盖，绝不引入其他子项目产物。文档说明真实发布后如何维护 releases 登记和重建索引。本轮不实际推送、打 Tag 或发布。检查 YAML 与脚本语法，有 actionlint 时执行。
- [x] P12.7 PASS 返回仓库根目录执行 git diff --check、git status --short、git diff --stat，并检查新增未跟踪文件是否包含构建产物或机密。对照初始清单确认其他项目未变。逐项复核 TASKS.md，搜索 TODO、NotImplementedError、假数据和未接线按钮，发现问题继续修。保留用户原有修改。
- [x] P12.8 PASS 最终中文汇报只列实际功能与证据、各搜索引擎状态、测试结果及未验证项、APK 绝对路径和摘要、局域网使用步骤、修改范围、剩余阻塞与下一步。未实测功能不能宣称全部完成。若还有可以独立开发或修复的任务，先执行再汇报。

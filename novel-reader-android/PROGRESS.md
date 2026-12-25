> **旧版归档，已停止执行。** 当前验收以仓库根 `novel-reader-local-v2.md` 为准，见 [V2 任务](TASKS_LOCAL.md) 和 [执行记录](PROGRESS_LOCAL.md)。

# 拾阅开发进度

## 当前阶段
最终质量审查完成：修复 20 项实际问题并新增 QualityAuditTest(3)/规则 fixture 测试(1)；JVM 36、设备 13 全部通过，lint 0 错误，Debug/Release 构建成功；仅剩真机/API 26/物理双设备等 MANUAL 项。

## 已完成编号
P00.1-P00.4、P01.1(部分)、P01.3、P01.4、P01.6、P02.1、P02.5、P03.1-P03.4、P03.6、P04.1-P04.6、P05(实现与分页测试)、P06(实现与设备下载测试)、P07(实现与设备导入测试)、P08(队列与控制器实现)、P09(认证/路由/管理器实现)、P11.1/P11.4(规则与更新器实现)。

## 变更文件
TASKS.md、PROGRESS.md。

## 关键决定
使用本机 Homebrew JDK 17、SDK 35、Gradle 8.11.1，不改全局设置。

## 验证命令及退出码（2026-12-24）
- `./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug :app:assembleRelease --stacktrace` → 0（lint 0 errors）
- `./gradlew :app:connectedDebugAndroidTest --stacktrace` → 0（wmtest AVD API 33，10 项通过）
- `adb installDebug` + 冷启动 `am start -W` → 冷启动成功，空书架
- 模拟器 UI 启动局域网服务：http://10.0.2.16:8080，访问码随机 8 位，Emulator 内 toybox nc 访问 /health 200 与 / 200
- 主机 Playwright（借用 large-qrcode-transfer 模块，脚本 /tmp/nrweb/check.mjs）390/768/1440 三宽度全流程通过
- Debug APK: novel-reader-android/app/build/outputs/apk/debug/app-debug.apk sha256 cdfb2b7fcff2d5d0fc86fd61d7b059adebbce0a90236a1b59001dbcec02aa305
- Release: novel-reader-android/app/build/outputs/apk/release/app-release-unsigned.apk sha256 d6c8c5d15d562a2994babafbee0faccde3e742cded40232b62840629d8a2694d（未签名，不可直接安装）

## 实际命令及退出码
pwd、git rev-parse --show-toplevel、git status --short、git branch --show-current 均为 0。master，zhihengdu/learning-lab。java -version 和 /usr/libexec/java_home -V 未找到系统运行时；/opt/homebrew/opt/openjdk@17/bin/java -version 为 0；~/Library/Android/sdk/platform-tools/adb devices 为 0，设备为空。ANDROID_HOME 和 ANDROID_SDK_ROOT 未设。

## 初始改动
 M vueandreactcomponent/src/App.vue
 M vueandreactcomponent/src/main.js
?? .workbuddy-ai/
?? novel-reader-task.md
?? vueandreactcomponent/src/views/FormExtractAdd.vue
?? vueandreactcomponent/src/views/FormExtractAdd_old.vue

## 测试数量
JVM 36 通过（ParserTest 4、ChapterMergerTest 8、CatalogAndSourceTest 4、SearchTest 9、ReaderPaginatorTest 2、UpdaterAndRulesTest 4、LanAuthTest 3、NetworkProbe 1、CioTest 1）；设备 13 通过（LibraryTest 3、ImportAndTtsTest 3、DownloadManagerTest 1、LanRoutesTest 1、LanWebE2ETest 1、QualityAuditTest 3、CioTest 1）。

## 失败根因与阻塞项
未连接授权测试设备。

## 下一条具体操作
无阻塞的开发任务；MANUAL 项需真机/API 26 镜像/物理第二台设备后复测。

## 待真机验证项
安装、启动、API 26 和新版 Android、局域网联调、TTS 真实语音。

## 恢复检查
P00.1：工作树另有 ?? novel-reader-android/，根仓库原有改动保持不动。./gradlew --version 退出 0，JDK 17；:app:assembleDebug :app:testDebugUnitTest --stacktrace 退出 1，版本引用多了单引号，已修正；补 AndroidX 开关和忽略规则。adb devices 再查为空。

- P00.1,P00.3,P00.4 PASS：现有 MainActivity 空书架、Manifest 和单模块配置已核对。修正 gradle/libs.versions.toml、gradle.properties、.gitignore，子项目根补忽略的 local.properties。./gradlew :app:assembleDebug :app:testDebugUnitTest --stacktrace 退出 0，NO-SOURCE（0 测试）；安装另列 MANUAL。

- P00.5 DOING：2026-12-24 curl 匿名查询红楼梦：百度 HTTP 200 安全验证码页，0 条；必应 HTTP 200，10 个 h2/h3 HTTP(S) 结果链接，尚未核验落地页。未保存响应。准备 CIO 测试。

- P00.2 PASS：锁定 JDK 17、SDK 35（另有 27/33）、AGP 8.7.3、Kotlin 2.1.21、KSP 2.1.21-2.0.1、Room 2.7.2。app/build.gradle.kts 引入基础依赖，AndroidManifest.xml 关闭备份、声明网络。

- P00.5 MANUAL：lan/LanServer.kt、sharedTest/java/CioTest.kt：原测试挂起，jstack 与 dependencyInsight 确认 CIO 3.1.3 引擎捕获临时协程作用域，移到非作用域工厂并增加测试时限。./gradlew :app:assembleDebug :app:testDebugUnitTest :app:connectedDebugAndroidTest :app:installDebug --stacktrace 退出 0，JVM 1、独立 API 33 模拟器 1 通过。缺 API 26 镜像，未接受新许可。合并任务后启动报 Error type 3，单独复装复核。

- P01.3 DOING：ReaderDb.kt、Library.kt、LibraryTest.kt：建立 12 表、事务登记与版本比较、独立历史、私有分章文件、临时 LRU 与完整缓存保护，待运行设备断言。

- P01.3,P01.4,P01.6 PASS：单独 :app:installDebug 退出 0，am start -W 冷启动成功，uiautomator 确认空书架。ReaderSettings.kt、ReaderApplication.kt 与 schema 1.json；./gradlew :app:assembleDebug :app:testDebugUnitTest :app:connectedDebugAndroidTest --stacktrace 退出 0，JVM 1、API 33 设备 4 通过，验证重开库、设置恢复、同名章节、收藏和历史、旧版本拒绝、完整与固定缓存保护。

- P01.5 DOING：MainActivity 接入 app/Navigation.kt、ui/bookshelf/Shelf.kt、ui/settings/PreferencesScreen.kt。底部导航、历史、长按管理、阅读偏好、关于已编译；其余入口待接线。:app:assembleDebug :app:testDebugUnitTest :app:connectedDebugAndroidTest 退出 0。

- P02.1,P02.4,P03.2 DOING：search/Search.kt、data/network/PageFetcher.kt：独立请求与结果结构、去重聚合、3 路并发和两级时限，OkHttp 逐跳公开地址校验、解压上限、编码。SearchTest 与 NetworkProbe 开始验证。

- P02.3,P02.4,P02.6 DOING：SearchSession、SearchRepository、SearchScreen/ProviderScreen 已通过编译；待接入 Navigation。

- P03.1-P03.4,P03.6 PASS：PageFetcher 增加 CharsetFetcher 手动编码重试、浏览器 UA、压缩/大小/跳转限制；ContentExtractor 增加候选打分、导航优先提取 prevPage/nextPage/nextChapter/catalog；分页 head 标题去重。ParserTest 4 项通过。

- P04.1-P04.6 PASS：新增 reader/ChapterIdentity.kt、ChapterMerger.kt、CatalogParser.kt、SourceMatcher.kt。固定案例 100→100_2→100_3→101 合并严格三页、从第二页进入一致、下一页实为新章、跨卷、A→B→A 去重、第二页 500 后 resume 不重复、重复短对白、30 页上限、无依据停止、多页目录、偏移换源与锚点优先均通过；ChapterMergerTest 8 + CatalogAndSourceTest 4。

- P00.5 实测 2026-12-24（真实网络，无隐私保存）：百度 HTTP 200 返回 6 条同一域名结果，但再次请求触发安全验证码（LIMITED）；必应 10 条/9 域名有效；谷歌 FORMAT（返回空壳/重定向页）；DuckDuckGo LIMITED（人机验证）；搜狗 LIMITED（captcha 跳转）；360 REDIRECT（访问异常页面）。仅必应稳定可用，其余按限制/格式标记，不标可用。

- P05.1-P05.5 实现：ReaderScreen 修复 onSizeChanged 测量、系统返回先关面板/菜单、onStop 落库、分页/滚动双模式、音量键与亮度退出恢复、预读与书签；ReaderPaginatorTest 2 通过（代理对不拆、拼回原文一致、重排锚点）。
- P06 实现：DownloadManager 支持当前章/后续 N 章/起止/整本、同站并发1、全局2、Retry-After、指数退避 3 次、验证/权限暂停、Wi-Fi 限制、空间不足停止、Room 持久化与重启恢复、幂等；设备端 DownloadManagerTest 1 通过（三章下载→第二章失败→retry 恢复→断网可读→清理缓存不影响固定下载→重复入队幂等）。
- P07 实现：LocalImporter SAF 导入、内容哈希去重、UTF-8/BOM/UTF-16/GB18030 识别、TXT 标题识别与首章前序言、无标题分块、EPUB 2/3 container→OPF→spine/NCX、脚本/远程资源移除、路径越界拒绝、损坏包提示；设备 ImportAndTtsTest 2 通过。
- P08 实现：TtsController + TtsQueue 状态机；按句分片≤4000、utteranceId、暂停/继续/上下段/语速/音调、过期回调忽略；设备队列测试通过。前台服务待补。
- P09 实现：LanAuth（8 位随机码、5 次失败锁定、高熵 token、HttpOnly SameSite=Strict Cookie、重置踢会话、书籍共享范围）、LanGuard、LanRoutes /api/v1 全路由（session/books/chapters/content/progress 409+baseRevision/bookmarks/search/results/books/sources/switch-source/downloads/cache/providers）、LanManager（仅私网地址绑定、端口冲突替代、切网停止）；路由设备测试待补。
- P11 实现：RuleStore 声明式校验/域名边界/选择器白名单、Rules 保存/启停/删除/回滚/规则包不覆盖自定义、AppUpdater 严格 tag 过滤与数值版本比较、RulesUpdater 清单/摘要/大小/兼容校验、rules/manifest.json 初始空规则包；JVM 测试待补。

- P05–P12 完成：修复（1）阅读器 onSizeChanged/返回键/onStop 落库；（2）局域网明文放行仅本机回环的 network_security_config；（3）Ktor ContentNegotiation + 统一 DataResp 包装；（4）LanRoutes 书签/下载类型化响应与 Host/Origin 回环别名；（5）Web 客户端会话权限刷新与只读原因提示；（6）Lint 3 个 error（produceState、BOM 字符）。
- 文档：README、CHANGELOG、docs/ARCHITECTURE/RULES/LAN_API/TEST_REPORT/RELEASE；rules/manifest.json 与 rules.json；.github/workflows/novel-reader-android.yml；根 docs/release-projects.json、README.md、docs/RELEASES.md 登记（保留其他项目内容，未执行会删除现有 Release 条目的空数据刷新）。
- 设备端新增 LanRoutesTest（401/429/CSRF/Origin/跨书 404/409 冲突/重置踢会话/停止不可访问）与 LanWebE2ETest（Playwright 同源 E2E）。

- 质量审查修复：导航 chapterId；重复抓取/首屏缓存；同书合并与残留章节清理；换源保留进度与回滚；Web→手机进度同步与冲突选择；书签定位；滚动翻段/自动暂停/翻页跨章；TTS 服务化+高亮+定时+自动下一章；TXT 流式/UTF-16 BOM-less/编码预览；EPUB 封面；规则优先级/编辑/导出/测试/恢复内置/事务规则包；更新器下载校验+安装界面+每日检查；LAN 二维码/下载 Manager/并发/搜索限流/会话刷新；WorkManager 恢复；缓存清理确认；CI SDK 路径；新增 QualityAuditTest 与规则 fixture 测试。
- 最终验证：JVM 36 通过 0 失败；设备 13 通过 0 失败；lintDebug 0 errors；assembleDebug/assembleRelease 成功；Playwright 390/768/1440 无 5xx；LAN 启停端口释放已实测。
- Debug APK sha256 0b730ddfc8bfbd7ab7d256a262c35247994e42e3e50ff81dd2debc83934dec02；Release unsigned sha256 ea705e9d49dec3fc2a03c10ad8a2a8c66a4973f8a7213ed8da76e050c89d4f69。

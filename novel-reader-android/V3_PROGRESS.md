# V3 执行记录 · 2026-12-25

1. 已核对旧提交、README、历史任务、证据与测试。旧图 avd-grid 的封面单一、标题拥挤；chromium-1366-layout 面板遮字。Compose → ReaderScreen → WebView 或 Ktor → LocalApi → Library/Room，app.js → ReaderDataSource → 自研 flow → controls/speech/progress。保留导入、原件、DB、版本校验、传输、TTS 服务，替换 flow、布局及交互。现有 Web 脚本依赖旧 DOM，需另建 V3 验收。已识别独立 AVD、WebView 109、ego lite；仅使用隔离配置。
2. git clone 核对 README、接口与 import 图。固定 78914aef4466eb960965702401634c2cb348e9b1（package 0.0.0）。仅打包零 import 的 paginator、overlayer 与 MIT LICENSE；不带 view、搜索或解压库。
3. 已替换 flow。真实 Ktor 上传 river.txt、illustrated.epub，在隔离 ego lite（CDP noDefaults）+ 18890 开发静态代理验证章节：river 60（含前后缓冲）→第 2 屏，山行图记插图 naturalWidth 640。下一步运行完整 APK 复验。
4. 统一自主 SVG 路径、色板、字号、间距和交互控件；未加入外部字体或 CDN。
5. 已改 Compose/Web 书架、稳定封面、接读与听书入口、目录摘要、书签管理和拖入提示。移出和重分章保留本机操作，禁止 LAN 删除。
6. 桌面工具、固定目录、历史、进度条、快捷键及 wheel 簇节流，面板挤出版心而非覆盖。
7. 主窗口与章节文档共同接收指针/键盘，预留边缘与选择、缩放；窄屏底抽屉和横屏侧栏。
8. 中文严格换行、缩进、行距/字重/边距、七主题、设备 IndexedDB 字体和可逆等宽修复。原件及旧索引不重写。
9. Foliate relocate → 原文 UTF-16 锚点；保留 revision、operationId、离线队列和冲突选择，重排不提交。
10. 调整双端分句、音调、语速、超时、暂停时跨章目标与跟随。后台限原生服务。
11. LAN 仅放行必要嵌套静态路径，多地址优先原 IP、端口回退提示、避免重复订阅；同章复用及邻章预取。
12. /Applications/ego lite.app，com.citrolabs.ego.lite 0.6.5.39，独立临时配置，确认 CDP Chrome/158.0.8127.89，仅 127.0.0.1。默认 CDP 下载行为协商失败，noDefaults 成功。
13. 独立 NovelReaderTest API 33 AVD，监听 wlan0:8080，经 AVD 内回环 nc 和 adb forward 18888 联调；health 200，Ego 拖入 UTF-8 及批量导入另五类测试文件成功。

续接核验：工作树已有上述改动，保留并重新验证。再次 clone 上游，HEAD 与固定 SHA 一致，LICENSE 相同；提交前仅整理 overlayer.js 文件末尾空行。新建独立 ShiyueV3 API 33 / emulator-5562，WebView 109.0.5414.123；Ego 独立配置回环 CDP 19562。真实 wlan0 10.0.2.16:8080 → 设备回环 18889 → adb 18888，health 200。
14.1 已重跑首轮 16 张图并查看。窄屏边距双计、接读留白、共享页层次、上传区裁切需修。Ego 请求计数、双页、断线重连、冲突、WebKit 高度变更均已通过第一轮。
14.2 第二轮已逐图复查 01–16。手机 390 宽实际字号 19，章页数 79→66，正文横向空间改善。原生 SVG VectorDrawable 与 Web 同路径，接读按钮、二维码及上传列表重新布局。追加 Android 检查发现 WebView 109 在竖屏误匹配小高度侧栏，已改为实际宽高判断，补测两个抽屉。横划使 revision 59→60。Ego 本机字体导入/刷新、六档分辨率、WebKit 四种尺寸，l41-0:18 重排后可见且未写进度。
15. Ego、模拟器与 WebKit 验收详情见 [28 步记录](docs/V3_TEST_REPORT.md)。同章翻 30 页无新增章节请求，断线恢复和过期写入拒绝通过。原生离线发声与真机网络待测。
16. 本地单测 8/8、设备测试 10/10；lint 无错误，Debug 和未签名 Release 构建成功。已核对本地 APK 指纹。按照后续指令分批推送引擎、Web、Android 服务、原生界面、测试及文字文档，生成截图与安装包保留在本地，不发布 Release。

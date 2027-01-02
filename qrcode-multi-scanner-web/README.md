# 二维码数据接收端（Web/PWA）

当前版本 **1.2.2**（保留正式 1.0.0 / 1.2.0 / 1.2.1 的原地 PWA 升级路径）。所有摄像头画面、扫码内容、解码、解压和文本恢复均在本机浏览器完成，不引入后端。

- [GitHub Pages 接收端](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/)
- [大容量二维码文本传输工具（Web 生成端）](https://zhihengdu.github.io/learning-lab/qrcode-transfer-web/)
- [Release：单文件 HTML / PWA ZIP / SHA256](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-multi-scanner-web-v1.2.2)
- [协议](../docs/qrcode-web-protocol.md) · [版本下载中心](../docs/RELEASES.md) · [CHANGELOG](CHANGELOG.md)

## 手机安装与升级

手机请用浏览器打开[在线扫码](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/)，无需下载 APK。

- **Android Chrome** 打开右上角菜单，选择「安装应用」或「添加到主屏幕」，按提示确认。菜单文字因浏览器版本而异。
- **iOS Safari** 点系统分享按钮，选择「添加到主屏幕」，按系统提示添加。无需将 HTML 或 ZIP 存入「文件」。
- **首次使用** 从主屏幕图标联网启动，在设置中确认「离线资源已就绪」，之后可断网扫码并自动解压。系统清理网站存储后，请重新联网准备资源。
- **已装 1.0.0 或 1.2.0** 联网打开旧应用并等浏览器检查更新。先完成接收并保存结果，再关闭所有扫码端标签和主屏幕应用窗口。等浏览器激活新版后从原图标重开，在设置中确认版本 1.2.1、Build ID 和离线状态。无需卸载或清缓存。
- **后续更新** 启动、返回前台或恢复网络时自动检查。也可在设置中点「检查更新」。收齐分片、暂停扫描并复制或导出后，等所有窗口都空闲再切换。完全关闭应用后无法保证后台即时更新。

用[测试二维码与对照原文](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/diagnostics/)复核单帧 A、多帧 B 和未压缩 C。生成端 1.1.0 已生成的压缩二维码可直接使用。

## 下载与校验

- [单文件 HTML](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.1/qrcode-multi-scanner-web-1.2.1.html) 适用于可执行本地 HTML 的桌面浏览器，更新时重新下载。
- [PWA ZIP](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.1/qrcode-multi-scanner-web-1.2.1-pwa.zip) 供自建 HTTPS 或 localhost 静态站点。ZIP 不能作为 APK 或 iOS 安装包使用。
- [SHA256SUMS.txt](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.1/SHA256SUMS.txt) 用于核对上述文件。将三者放在同一目录，在 macOS 执行 `shasum -a 256 -c SHA256SUMS.txt`，Linux 执行 `sha256sum -c SHA256SUMS.txt`。

## 扫码与恢复

- **单次扫码**：点击开启摄像头，识别后暂停；普通文本直接显示。完整单帧协议自动解码、解压和校验，复制按钮复制恢复后的原文；多帧保留第一帧后自动进入连续接收，无需重扫。
- **连续扫码**：新协议按会话与编号去重、乱序排序，显示已接收/总数/缺失/进度、缺失编号、压缩格式和完成状态。收到全部分片才解码解压，长度或校验失败不提供损坏文本与导出。
- **图片识别**：Android 图片选择、iOS 相册及桌面上传均使用 accept=image/* 的本地文件入口，可多选；实际解码使用原始像素（限制最大边/像素数避免内存耗尽），不把高密度图片无条件缩到低分辨率。
- **不同会话**：分开保存，询问是否切换当前任务。不会将其内容混入当前任务；可从任务列表切换。
- **结果操作**：复制全文、保存 UTF-8 TXT、设备支持时文件分享；重置当前任务，设置中可清除本地恢复缓存。复制失败提示手工选中，下载受限时使用分享或复制。
- **旧纯文本**：按扫描顺序直接拼接，按内容去重，保留手工追加重复分片、撤销最后一片和分片列表。协议没有编号，无法自动乱序恢复或确定是否完整；若两片内容相同但都是有效片，需显式追加。

摄像头仅由用户点击启动，优先后置；失败可降级到其他设备或图片入口。保留分辨率、扫描框优先/整帧交替、连续对焦、缩放与手电筒（硬件支持时）。隐藏页面释放视频轨道，回到前台尝试恢复；销毁页面释放摄像头与 Worker；并发启动不会留下多个活动流。

## 协议与压缩

| 输入格式 | 本版本 | Web 1.0/1.1 | Android 原生 |
|---|---|---|---|
| 普通文本 / 历史纯文本分片 | 支持，顺序拼接 | 支持 | 支持 |
| 历史 JSON v1.0 | 自动 gzip + Base64 + MD5 | 支持 | 仅显示 JSON，不能自动恢复 |
| QRT/1 无压缩 | 自动 Base64URL + CRC32 | 不能自动恢复 | 不能自动恢复 |
| QRT/1 raw DEFLATE | 自动解码、解压、CRC32 | 不能自动恢复 | 不能自动恢复 |

新生成端**智能压缩默认开启**，采用 pako raw DEFLATE level 6，先整体压缩再 Base64URL 编码和分片；无张数/密度收益自动回退未压缩。生成端取消勾选可完全关闭并记忆选择。使用 Web 1.0/1.1 或原生 Android 接收端时需勾选生成端「旧版兼容模式」，输出历史纯文本，不会生成新压缩协议。

实现直接共享 qrcode-web-shared/protocol.js，唯一压缩实现通过注入同版本 pako 使用。明确前缀 QRT:1，绝不按 Base64 外观猜测压缩。中文、简繁、Emoji、CRLF/LF、Tab、首尾空格与 BOM 按 UTF-8 保留。

## Android、iOS、桌面与离线

| 环境 | 使用方式 / 限制 | 本次验证性质 |
|---|---|---|
| Android Chrome | HTTPS 接收端授权后置摄像头，或本地图片；推荐缓存完整的 PWA | 移动 viewport 自动化；真机待测 |
| Android WebView | 依赖宿主提供权限、文件选择和下载能力；无新增宿主应用 | 真机待测 |
| iOS Safari | HTTPS 页面，点击开启相机授权；支持相册选择图片 | 桌面 WebKit 自动化；真机待测 |
| iOS 主屏幕 PWA | Safari 分享菜单添加到主屏幕，首次联网从图标启动并确认离线就绪 | PWA 缓存/离线自动化；实际安装待测 |
| macOS Chrome | 在线、离线 PWA、单文件及图片导入 | Chromium / 系统 Chrome 自动化 |
| macOS Safari | HTTPS / PWA，或支持执行 HTML 的本地环境 | 桌面 WebKit 自动化；Safari 应用未实测 |
| Windows Chrome / Edge | 在线、PWA 或单文件 | Linux CI Chromium；Windows 应用未实测 |

**单文件**：下载上方 Release HTML，用支持 JavaScript 的浏览器打开。全部 JS、pako 和 WASM 已内嵌，不从 CDN 下载。WebKit file:// 可能拒绝内联 Worker，本版本自动使用相同本地 ZXing 引擎的主线程降级；本地 Blob 图片受限时使用 FileReader/data URL 降级。

iOS「文件」App 的预览不等于 Safari 执行环境，不能承诺摄像头或完整网页运行权限。摄像头不可用时用 HTTPS/PWA，或在支持执行 HTML 的浏览器中通过图片识别。没有通过代码绕过系统权限。

**离线 PWA ZIP**：解压后保持文件相对位置，部署至 HTTPS 或 localhost。不能在完全未访问安全来源的设备上凭空安装 PWA。Service Worker 校验每项缓存的 SHA256（含内联 WASM/压缩代码），每次构建生成版本号 + Git SHA + 构建指纹的 Build ID，完整资源校验成功后才允许更新；安装失败保留旧缓存。所有本项目窗口确认空闲后安全激活；接收中或有未保存结果时延后，不混用资源。

## 安全、隐私和恢复设置

- 输入严格检查类型、字段、版本、编号、会话、算法和长度；原文最多 2 MiB、每帧 4096 B、每任务编码 3 MiB、全部任务载荷 8 MiB、4 任务、8192 片。
- pako 流式解压每块检查**实际输出**，超过声明长度或全局上限立即停止，拒绝压缩炸弹、截断流、尾随数据、非法 UTF-8、长度不符及 CRC 错误。旧 JSON 的 gzip 同样限制实际输出。
- 使用 textContent 展示外部文本，不执行其中脚本、打开 URL 或上传数据。CRC32/历史 MD5 仅检查损坏，不认证来源。
- **默认不持久化扫码内容**。可在设置自愿开启「恢复未完成的协议任务」，IndexedDB 仅保存未完成协议的编码分片，逻辑有效期 30 分钟；不保存已完成结果和旧纯文本任务，接收完成后移除记录。
- 编码分片不是加密，共享设备不要开启恢复；到期记录在下次访问清理，不保证关闭浏览器后主动物理擦盘。设置中「清除本地接收缓存」可立即清除存储记录。
- 只将开关偏好保存在 localStorage；摄像头画面不录制、不上传；联网仅加载同源静态资源及检查应用更新。

## 构建与测试

    npm ci --prefix qrcode-transfer-web
    npm ci --prefix qrcode-multi-scanner-web
    npm run dev --prefix qrcode-multi-scanner-web
    npm test --prefix qrcode-multi-scanner-web
    npm run build --prefix qrcode-multi-scanner-web

产物：dist/ 标准 PWA；dist/single.html 与中文名单文件副本；全部包含必要的 [第三方许可](THIRD_PARTY_NOTICES.txt)。WASM 内嵌一次，Worker 初始化时传入，file:// 兼容模式复用同一引擎。

完整测试：在本项目执行 npx playwright-core install --with-deps chromium webkit，然后在仓库根目录执行 node scripts/test-qrcode-web.mjs。复用原单元/摄像头/图片/权限/离线测试，并加入共享协议、独立向量、2 MiB 上限/压缩炸弹、真实生成端 PNG、双浏览器、移动尺寸、单文件与 PWA 更新测试。CI 路径触发，仅二维码相关修改才执行完整测试；全部必要测试通过后部署 Pages，Release 使用通过的 CI 产物。

## 常见问题与待真机验证

- **缺一张就没有结果？** 新协议不能提前解压；打开缺失编号补扫。旧文本格式没有总数，用户需要自行确认。
- **校验失败？** 页面拒绝导出，检查是否混入另一会话或扫描损坏；不要把失败文本当成恢复结果。
- **同一张反复扫描？** 自动去重；旧文本遇到真实的相同内容片可手工追加。
- **iOS 不能启动摄像头？** 通过 Safari 的 HTTPS 页面打开并点击授权，或相册导入；本地文件预览的限制无法由网页解除。
- **复制/下载受限？** 长按选中结果复制，或用设备支持的文件分享。触控按钮保留 44px，页面适配安全区与横竖屏。
- **尚未真机验证**：Android/iOS 摄像头授权与选后置、真实对焦/反光/低光、相册 HEIC/旋转、主屏幕安装、系统清理缓存、Windows Edge、Android WebView、系统分享、长时运行与发热。WebKit 自动化不得当作 iPhone 真机通过。

## 1.2.2 版本与更新

设置 →「版本与更新」显示应用版本、实际 Build ID、运行环境与离线状态。默认在启动、前台恢复、pageshow、网络恢复时检查更新，30 秒节流，不做后台轮询；「检查更新」可手动触发。远端 version.json 查询直达网络，离线和网络失败会明确提示，不能据此声称已是最新版。

新版先完整缓存 HTML、内容哈希 JS/CSS、内联 pako/WASM、manifest、图标和诊断样例，通过 SHA256 后才可激活。所有同 scope 页面均须确认空闲；扫码、分片接收和未保存结果会延后更新。先暂停摄像头、复制/导出结果，任务安全后自动更新；有未完成任务应继续收齐，或使用现有确认重置。应用更新按钮也遵守此保护。

**已安装的 1.0.0 / 1.2.0 首次迁移**：联网从原主屏幕图标打开，给浏览器下载新版的时间；保存当前任务后关闭本项目全部浏览器标签和 PWA 窗口，等待数秒再从图标打开。iOS 若旧窗口一直保留，可从多任务界面关闭该 PWA 后重开。旧版没有新版检查按钮，不能承诺开着旧窗口就能无操作升级；快速刷新或立即重开可能仍保留旧控制器。无需卸载、清空站点数据或删除接收进度。1.0.0 的 index.html 安装入口和 1.2.0 的目录入口都保留，SW 始终为原路径 sw.js、原 scope。

设置 →「协议自检」运行 8 项独立向量检查，复用正式 ScanSession 解析和恢复函数；覆盖中文、Emoji、Base64URL、Raw DEFLATE、单/多帧 QRT/1、无压缩、CRC32 和历史 JSON/GZIP。自检通过不代表摄像头或 Android/iOS 真机通过。「复制诊断信息」包含版本、Build ID、浏览器、SW 状态和错误阶段，不包含真实扫码文本、完整 payload 或任务分片。

[真实测试二维码与对照原文](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/diagnostics/)：正式生成端 1.1.0 原 HTML 产生；A 单帧压缩、B 多帧压缩（实际 d），C 未压缩（n）。源码样例在 [compat-samples](../qrcode-web-shared/compat-samples/)，PWA ZIP 内 diagnostics/ 也可离线查看。生成端维持 1.1.0、智能压缩默认开启，不要求升级生成端才能识别旧二维码。

本次测试与发布实况见 [专项接力记录](../docs/qrcode-pwa-compat-progress.md)。Android/iOS 真机、真实安装行为及系统分享仍需设备验证；桌面 Chromium/WebKit 与 standalone 模拟不能等同手机真机测试。

### 1.2.2 结果一致性与诊断

所有入口先进入 ReceiveController，再由原 ScanSession 排序、合并和恢复。只允许完成结果的 decodedText 用于显示、复制、一键复制、TXT 和分享。任务达到上限、字段错误、缺片或校验失败时明确报错，不把协议载荷当作普通文本。多个单帧任务的输出始终跟随当前显示结果。

设置中可查看最近一次输入来源、算法、接收数量、解压与长度/CRC32 状态；null 表示该阶段不适用或尚未确认。复制诊断不包含原文或载荷。若手机仍失败，请保留诊断报告中的版本、Build ID 和接收状态。用户原手机问题的具体原因仍待真机确认。

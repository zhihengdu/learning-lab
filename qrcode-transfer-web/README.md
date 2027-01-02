# 大容量二维码文本传输工具（Web 生成端）

当前版本：**1.1.0**。完全在本地浏览器中把文本转换成可循环播放的二维码，不需要后端，不上传用户文本。

- [在线生成端（GitHub Pages）](https://zhihengdu.github.io/learning-lab/qrcode-transfer-web/)
- [在线扫码 · 二维码数据接收端（Web/PWA）](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/) · [Android / iOS 安装与升级](../qrcode-multi-scanner-web/README.md#手机安装与升级)
- [独立 Release / HTML / ZIP / SHA256](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-transfer-web-v1.1.0)
- [正式协议与安全限制](../docs/qrcode-web-protocol.md) · [真实 benchmark](../docs/qrcode-web-reports/benchmark.md) · [更新记录](CHANGELOG.md)

## 使用

1. 打开在线页面，或下载「大容量二维码文本传输工具.html」/ Release 的单文件 HTML，用支持执行本地 HTML 的浏览器打开。
2. 输入或粘贴原文，保持**智能压缩默认开启**，点击「生成二维码」。也可以取消勾选，完全关闭压缩并记忆选择。首次打开、清除设置后及首次打开单文件时都默认开启。
3. 在生成端播放或逐张展示二维码。接收端 1.2.2 可直接单次扫码，多帧时保留第一帧并自动连续接收。已用 1.1.0 生成的二维码无需重做。支持暂停/继续、上一张/下一张、500ms/1s/2s 速度，播放到末尾自动循环。手动翻页与调整图片尺寸保持当前播放状态。
4. 页面显示原始/压缩/编码字节数、协议开销、压缩率与节省字节、压缩前/优化后二维码数、减少数量、实际算法、版本与纠错等级。
5. 支持读取剪贴板、复制原文、导出当前 PNG；浏览器限制下载时可长按二维码保存或分享。复制接口失败会选中文本，按 Ctrl/Cmd+C 或长按复制。

粘贴完整文本和「读取剪贴板」会记录浏览器 textarea 规范化前的 CRLF。若手工编辑文本，采用编辑器当前内容和换行；HTML textarea 本身会规范化换行。协议和接收端不修改 CRLF/LF、Tab、BOM、中文、Emoji 和首尾空格。

## 智能压缩与旧版兼容

整体 UTF-8 → pako **raw DEFLATE / 等级 6** → **Base64URL** → QRT/1 分片。关闭压缩时仍有会话、编号、长度和 CRC32。整个文本先压缩再分片；Base64URL 是安全编码，不是压缩算法。无需 CompressionStream / DecompressionStream。

原始与压缩候选使用相同的二维码档位，计入协议头，由 qrcode 库实际创建矩阵，比较张数与版本。没有张数或密度收益时自动选择未压缩；体积变大不会强制压缩。短文本 x 的回退行为有自动化测试。

**旧接收端无法自动恢复新协议。** 使用 Web 1.0/1.1 或 Android 原生接收端时勾选「旧版兼容模式」：停止压缩，输出原来的纯文本分片（最多 1200 UTF-8 字节，按码点切分）。必须按顺序扫描；旧格式没有编号/总数/校验，内容相同的不同分片需在接收端显式追加。新接收端保留旧纯文本和历史 JSON gzip 协议。

| 生成模式 | Web/PWA 接收端 1.2.2 | Web 1.0/1.1 / Android 原生 |
|---|---|---|
| 默认 QRT/1（压缩或未压缩） | 自动解码、解压、乱序、去重、校验 | 无法自动恢复 |
| 旧版兼容纯文本 | 支持，按顺序接收 | 支持，按顺序接收 |

## 容量与性能

| 档位 | 纠错 | 最大 QR 版本 | 用途 |
|---|---|---|---|
| 稳定 | Q | 20 | 手机扫描优先 |
| 均衡（默认） | M | 25 | 容量与识别密度折中 |
| 高容量 | M | 35 | 尽量减少张数，需要更清晰画面 |

分片容量由实际二维码库确定，生成失败会降低容量重试。4 modules 白边，500/1000/1500px 显示。不会无条件使用 V40。压缩和容量分析优先在内联 Worker 运行；Worker 不可用时本地异步入口降级。只渲染当前二维码，缓存最多 3 张 PNG，快速编辑会取消旧任务。

[benchmark 完整实测表](../docs/qrcode-web-reports/benchmark.md)包含 8 类数据的字节、协议开销、实际矩阵张数/版本、压缩和解压耗时。固定种子的随机字符串样本 32,768 B：关闭新协议压缩的 47 → 开启后的 39 张，减少 **17.02%**；其余用例及运行环境以报告为准。没有使用降低纠错等级制造优势，也不把合成图像识别当作真机成功率。

上限：原文 2 MiB、8192 片；接收端还限制会话数量、累计载荷和实际解压输出。高熵大文件可能需要大量二维码，压缩收益由内容决定。

## Android、iOS 与离线

- **Android Chrome / 桌面 Chrome、Edge**：HTTPS 页面生成；接收端允许摄像头权限，优先后置摄像头，或从图片识别。系统 WebView 的文件/下载/相机能力取决于宿主应用，本次未在 WebView 真机测试。
- **iOS Safari**：通过 HTTPS 打开生成端及接收端。接收端点击开启摄像头后授权；无法使用摄像头时选择相册中的二维码图片。不要依赖 BarcodeDetector。
- **iOS PWA**：在 Safari 打开接收端 → 分享 → 添加到主屏幕 → 从主屏幕联网启动一次 → 设置中确认「离线资源已就绪」→ 再断网使用。生成端已有完整离线单文件，没有额外新增 PWA 安装入口。
- **离线单文件**：依赖、压缩库、Worker 全部内嵌，不从 CDN 下载；复制 HTML 到其他设备即可。iOS「文件」App 预览不一定执行 JavaScript，不能保证其摄像头或网页权限；请使用支持执行 HTML 的浏览器或 HTTPS/PWA 接收端。
- **接收端 PWA**：首次 HTTPS 缓存完整后可离线启动，ZXing WASM 和 pako 均本地可用；单文件在 WebKit 限制 Worker 时有同一 WASM 引擎的主线程降级。

Chromium 和桌面 WebKit 自动化测试不等于 Android/iOS 真机测试。物理摄像头、相册选择、PWA 安装/系统存储回收、分享和持续发热仍需真机验证。

## 开发与测试

两个项目直接共享仓库里的 qrcode-web-shared 源码，需保留它的目录关系。

    npm ci --prefix qrcode-transfer-web
    npm ci --prefix qrcode-multi-scanner-web
    npm run dev --prefix qrcode-transfer-web
    npm run build --prefix qrcode-transfer-web
    npm test --prefix qrcode-transfer-web
    npm run benchmark --prefix qrcode-transfer-web

完整回归：在接收端运行 npx playwright-core install --with-deps chromium webkit，再从仓库根目录执行 node scripts/test-qrcode-web.mjs。运行日志与机器可读摘要保存在 qrcode-web-shared/test-results/；CI 会上传。包括旧测试、真实 PNG→ZXing→恢复、Chromium/WebKit、单文件、PWA 更新、断网与权限降级。

构建输出 dist/index.html 与中文文件名副本；单文件包含 [第三方许可证](THIRD_PARTY_NOTICES.txt)。Release 同时提供 SHA256SUMS.txt。

## 常见问题

- **普通扫码 App 显示 QRT:1？** 新协议需要配套新版接收端；通用扫码 App 不负责重组解压。要按原文显示请使用旧版兼容模式。
- **压缩开着却显示未压缩？** 原文太短或压缩没有减少张数/二维码版本，自动回退是预期行为。
- **重复循环为什么不重复追加？** 新协议按会话和编号去重；旧文本按内容去重，有歧义时手工追加。
- **图片/下载没有反应？** 尝试浏览器打开而非系统文件预览，长按二维码保存；接收端可使用分享或复制。
- **隐私？** 输入仅在本机内存处理；只记忆开关偏好，不保存生成端原文。联网时只加载同源静态应用资源。

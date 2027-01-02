# Learning Lab

这里收录了我在开发和日常使用中做的小工具。可以用二维码在两台设备之间传文本，也可以从一个页面标题定位源码，或从一行改动追踪需要回归的页面。

**[生成二维码](https://zhihengdu.github.io/learning-lab/qrcode-transfer-web/)** · **[扫码接收](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/)** · [产品截图](#产品截图) · [最新下载](#最新版本与下载) · [所有项目](#项目列表) · [许可证](#许可证)

## 二维码传输

在电脑上打开发送端，在手机上打开接收端。文本在本地处理，默认模式下多张码可以乱序扫描，收齐后自动还原。点击图片看大图，点击表头打开对应 Release。

| [发送端 · Web](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-transfer-web-v1.1.0) | [接收端 · Web / PWA](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-multi-scanner-web-v1.2.2) |
| --- | --- |
| [![生成端将骑行计划压缩为单张二维码](https://github.com/user-attachments/assets/bf1d620a-403d-4060-9f06-fdbab5083559)](https://github.com/user-attachments/assets/bf1d620a-403d-4060-9f06-fdbab5083559) | [![扫码结果显示同一份骑行计划，协议为 QRT/1 raw DEFLATE](https://github.com/user-attachments/assets/40f467c9-df57-454e-b30f-604510f9eede)](https://github.com/user-attachments/assets/40f467c9-df57-454e-b30f-604510f9eede) |
| 粘贴文本，生成二维码。图中 224 字节的计划经压缩后装进一张码。 | 扫描或导入发送端导出的 PNG，校验通过后即可复制原文。 |

<!-- AUTO:QR:START -->
| 用途 | 在线使用 | 最新稳定版 | 离线文件与校验 |
|---|---|---|---|
| **发送端** | [生成二维码](https://zhihengdu.github.io/learning-lab/qrcode-transfer-web/) | [v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-transfer-web-v1.1.0) | [单文件 HTML](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-transfer-web-v1.1.0/qrcode-transfer-web-1.1.0.html) · [HTML ZIP](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-transfer-web-v1.1.0/qrcode-transfer-web-1.1.0.zip) · [SHA256](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-transfer-web-v1.1.0/SHA256SUMS.txt) |
| **接收端** | [扫码或安装 PWA](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/) | [v1.2.2](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-multi-scanner-web-v1.2.2) | [HTML](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.2/qrcode-multi-scanner-web-1.2.2.html) · [PWA ZIP](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.2/qrcode-multi-scanner-web-1.2.2-pwa.zip) · [SHA256](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.2/SHA256SUMS.txt) |
<!-- AUTO:QR:END -->

**手机安装**　Android 用 Chrome 打开接收端并选择「安装应用」，iOS 用 Safari 打开后选择「分享 → 添加到主屏幕」。首次联网启动，等待离线资源就绪。

**离线使用**　电脑可下载对应端的 HTML。发送端 ZIP 解压后打开 HTML，接收端 PWA ZIP 供自建网站。原生 Android APK 只支持旧版文本分片，无法还原默认压缩码。

[安装与升级](qrcode-multi-scanner-web/README.md#手机安装与升级) · [测试二维码与对照原文](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/diagnostics/) · [传输协议](docs/qrcode-web-protocol.md) · [容量实测](docs/qrcode-web-reports/benchmark.md)

## 产品截图

### 从路由找到代码，从代码找到页面

| [Router Title Jump · VS Code](https://github.com/zhihengdu/learning-lab/releases/tag/router-title-jump-v1.1.0) | [Vue Impact · VS Code](https://github.com/zhihengdu/learning-lab/releases/tag/v0.2.0) |
| --- | --- |
| [![按订单搜索到订单管理、退款、详情等页面](https://github.com/user-attachments/assets/862555ca-4d8e-4b9e-9f9e-0da60e5d256c)](https://github.com/user-attachments/assets/862555ca-4d8e-4b9e-9f9e-0da60e5d256c) | [![分析 PriceTag.vue 得到五个受影响路由](https://github.com/user-attachments/assets/a55b3e74-7983-4c5f-810e-e143b882c283)](https://github.com/user-attachments/assets/a55b3e74-7983-4c5f-810e-e143b882c283) |
| 只记得页面叫「订单」？输入中文、拼音或首字母，从候选项跳到 Vue 文件。 | 改了价格组件，插件列出依赖它的 5 个页面，并可复制回归范围。 |

### 接口联调与批量下载

| [API Debug Toolkit · Windows](https://github.com/zhihengdu/learning-lab/releases/tag/api-debug-toolkit-v1.0.0) | [Instagram Downloader · macOS](https://github.com/zhihengdu/learning-lab/releases/tag/instagram-downloader-v1.1.0) |
| --- | --- |
| [![接口联调看板按卡片展示负责人、请求和处理状态](https://github.com/user-attachments/assets/e77a12f3-154a-4557-8a13-192f88f8f9aa)](https://github.com/user-attachments/assets/e77a12f3-154a-4557-8a13-192f88f8f9aa) | [![帖子链接进入 macOS 应用下载队列](https://github.com/user-attachments/assets/d6f3a56c-5fc4-449f-bbee-0f19794f1709)](https://github.com/user-attachments/assets/d6f3a56c-5fc4-449f-bbee-0f19794f1709) |
| 把接口报错分给负责人，复测时可直接查看请求参数和修复状态。 | 把有权下载的帖子链接分行粘贴，统一选择保存目录，在队列中查看进度。 |

### Android 扫码与小游戏

| [二维码扫描器 · Android](https://github.com/zhihengdu/learning-lab/releases/tag/v0.1.0) | [合成大西瓜 · Android](https://github.com/zhihengdu/learning-lab/releases/tag/v1.0.4-android) |
| --- | --- |
| [![Android 原生扫描器主页和普通文本扫码结果](https://github.com/user-attachments/assets/82bd9278-5406-4236-969d-186d72853863)](https://github.com/user-attachments/assets/82bd9278-5406-4236-969d-186d72853863) | [![合成大西瓜开始页及投放水果后的游戏画面](https://github.com/user-attachments/assets/06f49afd-5cbe-4f02-87e1-f1f9d34ff288)](https://github.com/user-attachments/assets/06f49afd-5cbe-4f02-87e1-f1f9d34ff288) |
| 调试版 APK 支持单张扫描和按序拼接。接收智能压缩码请用上方 Web 接收端。 | 拖动瞄准，松手投放，让同类水果合并。一般安装选 release APK，调试选 debug APK。 |

### 历史混合发布

| [大容量二维码文本传输工具 · Electron](https://github.com/zhihengdu/learning-lab/releases/tag/v1.0.0) | [Router Title Jump · VS Code v1.0.0](https://github.com/zhihengdu/learning-lab/releases/tag/v1.0.0) |
| --- | --- |
| [![桌面工具把长文本拆为四张码，并提供播放控制](https://github.com/user-attachments/assets/18d00840-d5eb-4f88-acdf-a42624cbdce2)](https://github.com/user-attachments/assets/18d00840-d5eb-4f88-acdf-a42624cbdce2) | [![早期 VSIX 按路由标题检索页面](https://github.com/user-attachments/assets/4a72af18-e1bd-4b47-b071-5ec5c8dd46ae)](https://github.com/user-attachments/assets/4a72af18-e1bd-4b47-b071-5ec5c8dd46ae) |
| 左侧调整播放速度，右侧逐张展示。Windows 选 EXE，Apple Silicon Mac 选 DMG 或 ZIP。 | 同一次发布中的 VSIX 是早期插件。新安装请选上方的 [v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/router-title-jump-v1.1.0)。 |

<details>
<summary>截图环境与示例数据</summary>

- Web 两端使用发布版 HTML 和 PWA，示例为同一份骑行计划。HTML 与 ZIP 等同一界面的不同打包格式共用一张展示图。
- VS Code 画面来自对应版本的 VSIX，使用示例商城项目。Android 画面来自模拟器，原生扫描器使用受控相机输入，游戏展示 release 版。
- API Debug Toolkit 展示发布版前端与模拟接口数据，Electron 展示桌面渲染界面。Instagram Downloader 使用发布版 SwiftUI 视图和示例队列，未实际下载媒体。
- 校验文件用于核对下载内容。各版本的完整文件名、大小和用途见[版本下载中心](docs/RELEASES.md)。

</details>

## 最新版本与下载

各项目独立发布。GitHub 的 Latest 仅标记仓库中的一个版本。点击项目名查看该项目的历史版本。完整产物清单与历史版本见 [版本下载中心](docs/RELEASES.md)。

<!-- AUTO:LATEST:START -->
| 项目 | 版本 | 类型 | 发布日期 | 下载 |
|---|---|---|---|---|
| [二维码接收端（Web/PWA 扫码）](docs/RELEASES.md#qrcode-multi-scanner-web) | [v1.2.2](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-multi-scanner-web-v1.2.2) | 稳定版 | 2027-01-02 | [HTML](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.2/qrcode-multi-scanner-web-1.2.2.html) [PWA ZIP](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.2/qrcode-multi-scanner-web-1.2.2-pwa.zip) |
| [二维码发送端（Web 生成器）](docs/RELEASES.md#qrcode-transfer-web) | [v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-transfer-web-v1.1.0) | 稳定版 | 2027-01-01 | [单文件 HTML](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-transfer-web-v1.1.0/qrcode-transfer-web-1.1.0.html) [HTML ZIP](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-transfer-web-v1.1.0/qrcode-transfer-web-1.1.0.zip) |
| [Router Title Jump](docs/RELEASES.md#router-title-jump) | [v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/router-title-jump-v1.1.0) | 稳定版 | 2026-12-17 | [VSIX](https://github.com/zhihengdu/learning-lab/releases/download/router-title-jump-v1.1.0/router-title-jump-1.1.0.vsix) |
| [Instagram Downloader](docs/RELEASES.md#instagram-downloader) | [v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/instagram-downloader-v1.1.0) | 稳定版 | 2026-12-17 | [DMG](https://github.com/zhihengdu/learning-lab/releases/download/instagram-downloader-v1.1.0/InstagramDownloader-1.1.0.dmg) |
| [API Debug Toolkit](docs/RELEASES.md#api-debug-toolkit) | [v1.0.0](https://github.com/zhihengdu/learning-lab/releases/tag/api-debug-toolkit-v1.0.0) | 稳定版 | 2026-12-04 | [Windows ZIP](https://github.com/zhihengdu/learning-lab/releases/download/api-debug-toolkit-v1.0.0/devtool-windows-amd64.zip) |
| [合成大西瓜](docs/RELEASES.md#cocos-big-watermelon) | [v1.0.4](https://github.com/zhihengdu/learning-lab/releases/tag/v1.0.4-android) | 稳定版 | 2026-10-20 | [APK（release）](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.4-android/big-watermelon-v1.0.4-release.apk) [APK（debug）](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.4-android/big-watermelon-v1.0.4-debug.apk) |
| [二维码扫描器（Android 原生旧协议）](docs/RELEASES.md#qrcode-multi-scanner) | [v0.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/v0.1.0) | 稳定版 | 2026-09-23 | [APK（debug）](https://github.com/zhihengdu/learning-lab/releases/download/v0.1.0/qrcode-scanner-v0.1.0-debug.apk) |
| [Vue Impact](docs/RELEASES.md#vue-impact) | [v0.2.0](https://github.com/zhihengdu/learning-lab/releases/tag/v0.2.0) | 稳定版 | 2026-09-16 | [VSIX](https://github.com/zhihengdu/learning-lab/releases/download/v0.2.0/vue-impact-0.2.0.vsix) |
| [二维码文本传输工具（Electron 桌面版）](docs/RELEASES.md#large-qrcode-transfer) | [v1.0.0](https://github.com/zhihengdu/learning-lab/releases/tag/v1.0.0) | 稳定版 | 2026-09-03 | [Windows 便携版](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.0/large-qrcode-transfer.exe) [macOS ZIP](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.0/LargeQRCodeTransfer-1.0.0-arm64-mac.zip) [macOS DMG](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.0/LargeQRCodeTransfer-1.0.0-arm64.dmg) |
<!-- AUTO:LATEST:END -->

## 项目列表

项目按功能分类。`最新版本` 链接到该子项目对应的真实 Release；尚未发布的子项目提供源码入口。详细的安装方式、功能说明与开发流程请查阅各子项目自己的 README。

<!-- AUTO:PROJECTS:START -->
### 开发辅助工具

| 项目名称 | 功能简介 | 支持平台 | 最新版本 | 下载 | 文档 |
|---|---|---|---|---|---|
| [Router Title Jump](router-title-jump/) | VS Code 插件：按中文标题 / 拼音 / 首字母 / 路径搜索，AST 解析后跳转到 Vue 路由对应页面文件 | VS Code（Windows / macOS / Linux） | [v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/router-title-jump-v1.1.0) | [VSIX](https://github.com/zhihengdu/learning-lab/releases/download/router-title-jump-v1.1.0/router-title-jump-1.1.0.vsix) | [文档](router-title-jump/README.md) |
| [API Debug Toolkit](api-debug-toolkit/) | API 接口联调工具集：接口报错登记、一键解析 fetch/cURL、测试运行、人员 IP 管理、内置 nginx 代理管理 | Windows x86-64 | [v1.0.0](https://github.com/zhihengdu/learning-lab/releases/tag/api-debug-toolkit-v1.0.0) | [Windows ZIP](https://github.com/zhihengdu/learning-lab/releases/download/api-debug-toolkit-v1.0.0/devtool-windows-amd64.zip) | [文档](api-debug-toolkit/README.md) |
| [Vue Impact](vue-impact/) | 分析 Vue 路由受代码变更影响的范围。Release 提供 VS Code 扩展 VSIX，命令行工具的使用方法见项目文档。 | VS Code 扩展 / Node.js 18+ CLI | [v0.2.0](https://github.com/zhihengdu/learning-lab/releases/tag/v0.2.0) | [VSIX](https://github.com/zhihengdu/learning-lab/releases/download/v0.2.0/vue-impact-0.2.0.vsix) | [文档](vue-impact/README.md) |

### 二维码与数据传输工具

| 项目名称 | 功能简介 | 支持平台 | 最新版本 | 下载 | 文档 |
|---|---|---|---|---|---|
| [二维码发送端（Web 生成器）](qrcode-transfer-web/) | 输入原文后生成单张或多张二维码，默认智能压缩。下载 HTML 可直接离线打开，ZIP 解压后使用其中的 HTML。接收请选[配套的 Web/PWA 扫码端](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/)。 | Web（单文件 HTML） | [v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-transfer-web-v1.1.0) | [单文件 HTML](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-transfer-web-v1.1.0/qrcode-transfer-web-1.1.0.html) [HTML ZIP](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-transfer-web-v1.1.0/qrcode-transfer-web-1.1.0.zip) | [文档](qrcode-transfer-web/README.md) |
| [二维码接收端（Web/PWA 扫码）](qrcode-multi-scanner-web/) | 扫描发送端的二维码或导入图片，收齐后自动解压并校验原文。手机用在线入口安装，电脑可下载 HTML，PWA ZIP 供自部署。[配套发送端与接收端下载](https://github.com/zhihengdu/learning-lab/blob/master/docs/RELEASES.md#二维码传输配套下载) | Web（PWA / 单文件 HTML） | [v1.2.2](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-multi-scanner-web-v1.2.2) | [HTML](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.2/qrcode-multi-scanner-web-1.2.2.html) [PWA ZIP](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.2/qrcode-multi-scanner-web-1.2.2-pwa.zip) | [文档](qrcode-multi-scanner-web/README.md) |
| [二维码扫描器（Android 原生旧协议）](qrcode-multi-scanner/) | 仅提供调试版 APK，按扫描顺序拼接普通文本分片。接收智能压缩二维码请使用 [Web/PWA 扫码端](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/)。 | Android 8.0+ | [v0.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/v0.1.0) | [APK（debug）](https://github.com/zhihengdu/learning-lab/releases/download/v0.1.0/qrcode-scanner-v0.1.0-debug.apk) | [文档](qrcode-multi-scanner/README.md) |
| [二维码文本传输工具（Electron 桌面版）](large-qrcode-transfer/) | 桌面端将长文本拆成多张二维码。历史混合发布中，EXE 适用于 Windows，DMG 和 macOS ZIP 适用于 Apple Silicon，VSIX 属于 Router Title Jump。 | macOS（Apple Silicon）/ Windows（x64） | [v1.0.0（历史混合发布）](https://github.com/zhihengdu/learning-lab/releases/tag/v1.0.0) | [Windows 便携版](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.0/large-qrcode-transfer.exe) [macOS ZIP](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.0/LargeQRCodeTransfer-1.0.0-arm64-mac.zip) [macOS DMG](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.0/LargeQRCodeTransfer-1.0.0-arm64.dmg) | [文档](large-qrcode-transfer/README.md) |

### 桌面效率工具

| 项目名称 | 功能简介 | 支持平台 | 最新版本 | 下载 | 文档 |
|---|---|---|---|---|---|
| [Instagram Downloader](instagram-downloader/) | macOS 原生 Instagram 图片/视频下载工具（Swift + SwiftUI），基于 gallery-dl，支持批量、统一目录保存与剪贴板自动下载 | macOS 15+（Apple Silicon） | [v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/instagram-downloader-v1.1.0) | [DMG](https://github.com/zhihengdu/learning-lab/releases/download/instagram-downloader-v1.1.0/InstagramDownloader-1.1.0.dmg) | [文档](instagram-downloader/README.md) |

### 游戏与娱乐

| 项目名称 | 功能简介 | 支持平台 | 最新版本 | 下载 | 文档 |
|---|---|---|---|---|---|
| [合成大西瓜](cocos-big-watermelon/) | Android 离线游戏。一般使用请选择 release APK，debug APK 供开发调试。 | Android 5.0+ | [v1.0.4](https://github.com/zhihengdu/learning-lab/releases/tag/v1.0.4-android) | [APK（release）](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.4-android/big-watermelon-v1.0.4-release.apk) [APK（debug）](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.4-android/big-watermelon-v1.0.4-debug.apk) | [文档](cocos-big-watermelon/README.md) |

### 前端组件及技术实践

| 项目名称 | 功能简介 | 支持平台 | 最新版本 | 下载 | 文档 |
|---|---|---|---|---|---|
| [FMAC Front](fmac-front/) | 企业级微前端平台（Vue 2 + qiankun + pnpm workspace） | Web | — | [源码](fmac-front/) | [文档](fmac-front/README.md) |
| [fmac-front-main](fmac-front-main/) | fmac-front 微前端平台的主应用基座与演示子应用 | Web | — | [源码](fmac-front-main/) | [文档](fmac-front-main/docs/) |
| [front-vue-study](front-vue-study/) | 基于 vue-pure-admin 精简版的 Vue 前端框架学习项目 | Web | — | [源码](front-vue-study/) | [文档](front-vue-study/README.md) |
| [vueandreactcomponent](vueandreactcomponent/) | Vue 2 + Element UI 业务模拟工程与 Vue/React 组件化对比 | Web | — | [源码](vueandreactcomponent/) | [文档](vueandreactcomponent/README.md) |
| [Component Lab](component-lab/) | 跨框架组件实验项目（Vue 2.7 + Vite） | Web | — | [源码](component-lab/) | [文档](component-lab/README.md) |
| [react-admin-antd-node](react-admin-antd-node/) | React + Ant Design + Node（Koa + MySQL）前后端分离管理后台 | Web | — | [源码](react-admin-antd-node/) | [文档](react-admin-antd-node/README.md) |

### 后端与运维

| 项目名称 | 功能简介 | 支持平台 | 最新版本 | 下载 | 文档 |
|---|---|---|---|---|---|
| [Nginx 可视化管理系统](nginxManagement/) | Vue 3 + Go 的 Nginx 配置可视化管理（代理配置、在线编辑、测试、重载、命令执行） | Web / Go 服务 | — | [源码](nginxManagement/) | [文档](nginxManagement/README.md) |
| [java](java/) | Java 练习集合：MinIO、MyBatis-Plus、Knife4j、Redis、租赁系统等 | JVM | — | [源码](java/) | [文档](java/) |
| [mybatis-study](mybatis-study/) | MyBatis 框架学习练习 | JVM | — | [源码](mybatis-study/) | [文档](mybatis-study/) |
| [reactor-programming](reactor-programming/) | Java 响应式编程（Reactor）与 Stream 学习 | JVM | — | [源码](reactor-programming/) | [文档](reactor-programming/readme.md) |

### 其他工具及实验性项目

| 项目名称 | 功能简介 | 支持平台 | 最新版本 | 下载 | 文档 |
|---|---|---|---|---|---|
| [ESP32-KM-Switch](esp32-km-switch/) | ESP32-S3 将 BLE 键鼠转发到 MacBook（BLE HID）或 Windows（USB HID）的固件 | ESP32-S3 | — | [源码](esp32-km-switch/) | [文档](esp32-km-switch/README.md) |
| [TraceKeep（证迹）](tracekeep-android/) | Android 本地取证工具（尚未发布 Release，版本见 app/build.gradle.kts 0.1.6） | Android 8.0+ | — | [源码](tracekeep-android/) | [文档](tracekeep-android/docs/) |
| [拾阅（Novel Reader）](novel-reader-android/) | Android 本地小说阅读器：TXT/EPUB 导入、中文排版、局域网直连传书、跨设备进度同步与本机听书（尚未发布 Release，版本见 app/build.gradle.kts 0.1.0） | Android 8.0+ | — | [源码](novel-reader-android/) | [文档](novel-reader-android/README.md) |
| [my-electron-app](my-electron-app/) | Electron 桌面应用入门学习 | 桌面 | — | [源码](my-electron-app/) | [文档](my-electron-app/README.md) |
| [rust_lib](rust_lib/) | Rust 库项目（WebAssembly 缩略图生成模块 wasm-bindgen + image） | Rust / WebAssembly | — | [源码](rust_lib/) | [文档](rust_lib/) |
| [playwright_demo](playwright_demo/) | Playwright 端到端自动化测试练习 | Node.js | — | [源码](playwright_demo/) | [文档](playwright_demo/) |
| [agents_study](agents_study/) | AI Agent 学习：Python 工具调用示例（天气查询、景点搜索等） | Python | — | [源码](agents_study/) | [文档](agents_study/) |
| [awesome-ai-learning](awesome-ai-learning/) | AI 学习资源汇总（含 PyTorch 学习） | 文档 / Python | — | [源码](awesome-ai-learning/) | [文档](awesome-ai-learning/README.md) |
| [python-study](python-study/) | Python 基础练习 | Python | — | [源码](python-study/) | [文档](python-study/README.md) |
| [deepjavascript](deepjavascript/) | 深入 JavaScript / 网络 / 前端设计学习笔记 | 文档 | — | [源码](deepjavascript/) | [文档](deepjavascript/README.md) |
<!-- AUTO:PROJECTS:END -->

## 项目维护说明

各子项目独立维护版本和依赖。运行或贡献代码前，请先查看上表中对应项目的文档。

- [版本下载中心](docs/RELEASES.md) · [所有 Release](https://github.com/zhihengdu/learning-lab/releases) · [发布规范](docs/RELEASE_GUIDE.md)
- 新项目在 [项目配置](docs/release-projects.json) 登记，发布后运行 `python3 scripts/update-release-index.py` 刷新下载表和项目列表。截图位于自动生成区域之外，更新时请同步检查版本和画面。
- [提交问题或建议](https://github.com/zhihengdu/learning-lab/issues) 时请注明项目、版本、平台和复现步骤，截图中请遮挡敏感信息。

## 许可证

本仓库采用 [MIT License](LICENSE)。

各子项目可能存在不同的第三方依赖与许可约束，详见对应子项目的 README 与说明文件：

- `api-debug-toolkit` 源码来自上游 DevTool，上游未声明开源许可证，详见 [api-debug-toolkit/UPSTREAM.md](api-debug-toolkit/UPSTREAM.md)；内置 nginx 遵循其自带许可。
- `cocos-big-watermelon` 美术与音频素材源自原版在线游戏，未获商用授权，仅用于个人学习。
- `instagram-downloader` 使用 gallery-dl 作为下载引擎。
- `front-vue-study` 基于 vue-pure-admin 精简版。
- `qrcode-multi-scanner-web` 使用 zxing-wasm；`qrcode-multi-scanner` 使用 ML Kit Barcode Scanning。

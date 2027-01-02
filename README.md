# Learning Lab

由 `weicheng` 维护的学习与实践项目集合，采用 Monorepo 结构。仓库包含各类独立子项目：开发辅助工具、二维码与数据传输工具、桌面效率工具、游戏、前端组件实践、后端与运维以及实验性练习。每个子项目独立维护版本号、技术栈与发布产物。

[![License](https://img.shields.io/github/license/zhihengdu/learning-lab)](LICENSE)
[![Releases](https://img.shields.io/github/v/release/zhihengdu/learning-lab?label=releases&sort=semver)](https://github.com/zhihengdu/learning-lab/releases)
[![Last commit](https://img.shields.io/github/last-commit/zhihengdu/learning-lab/master)](https://github.com/zhihengdu/learning-lab/commits/master)

**二维码在线入口：** [生成二维码](https://zhihengdu.github.io/learning-lab/qrcode-transfer-web/) · [扫码接收 / Android、iOS PWA 安装](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/) · [兼容性测试与对照原文](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/diagnostics/)

## 快速导航

- [最新版本与下载](#最新版本与下载)
- [项目列表](#项目列表)
- [版本下载中心](docs/RELEASES.md)
- [全部历史版本](https://github.com/zhihengdu/learning-lab/releases)
- [发布与维护规范](docs/RELEASE_GUIDE.md)
- [仓库结构](#仓库结构)
- [项目维护说明](#项目维护说明)
- [许可证](#许可证)

## 二维码传输

[项目主页](https://zhihengdu.github.io/learning-lab/) · [在线扫码（Android / iOS PWA）](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/) · [在线生成二维码](https://zhihengdu.github.io/learning-lab/qrcode-transfer-web/) · [安装与升级教程](qrcode-multi-scanner-web/README.md#手机安装与升级)

- **[二维码数据接收端（Web/PWA）](qrcode-multi-scanner-web/README.md)** 可直接扫描或导入图片，自动解压并校验原文。手机用 Chrome 或 Safari 打开在线扫码入口并添加到主屏幕，无需 APK。首次联网确认离线资源已就绪。
- **[大容量二维码文本传输工具（Web 生成端）](qrcode-transfer-web/README.md)** 将文本转成单张或分片二维码，默认智能压缩。v1.1.0 生成的二维码可直接接收。[协议说明](docs/qrcode-web-protocol.md) · [容量实测](docs/qrcode-web-reports/benchmark.md)

**扫码端 [v1.2.1 正式版](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-multi-scanner-web-v1.2.1)** · [单文件 HTML](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.1/qrcode-multi-scanner-web-1.2.1.html) · [自部署 PWA ZIP](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.1/qrcode-multi-scanner-web-1.2.1-pwa.zip) · [SHA256](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.1/SHA256SUMS.txt) · [测试二维码与原文](https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/diagnostics/)

## 最新版本与下载

每个子项目的最新稳定版本（如有预发布版本也会单独列出）。完整产物清单与历史版本见 [版本下载中心](docs/RELEASES.md)。

<!-- AUTO:LATEST:START -->
| 项目 | 版本 | 类型 | 发布日期 | 下载 |
|---|---|---|---|---|
| 二维码数据接收端（Web/PWA） | [v1.2.1](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-multi-scanner-web-v1.2.1) | 稳定版 | 2027-01-02 | [PWA ZIP](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.1/qrcode-multi-scanner-web-1.2.1-pwa.zip) [单文件 HTML](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.1/qrcode-multi-scanner-web-1.2.1.html) |
| 大容量二维码文本传输工具（Web 生成端） | [v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-transfer-web-v1.1.0) | 稳定版 | 2027-01-01 | [单文件 HTML](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-transfer-web-v1.1.0/qrcode-transfer-web-1.1.0.html) [HTML ZIP](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-transfer-web-v1.1.0/qrcode-transfer-web-1.1.0.zip) |
| Router Title Jump | [v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/router-title-jump-v1.1.0) | 稳定版 | 2026-12-17 | [VSIX](https://github.com/zhihengdu/learning-lab/releases/download/router-title-jump-v1.1.0/router-title-jump-1.1.0.vsix) |
| Instagram Downloader | [v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/instagram-downloader-v1.1.0) | 稳定版 | 2026-12-17 | [DMG](https://github.com/zhihengdu/learning-lab/releases/download/instagram-downloader-v1.1.0/InstagramDownloader-1.1.0.dmg) |
| API Debug Toolkit | [v1.0.0](https://github.com/zhihengdu/learning-lab/releases/tag/api-debug-toolkit-v1.0.0) | 稳定版 | 2026-12-04 | [Windows ZIP](https://github.com/zhihengdu/learning-lab/releases/download/api-debug-toolkit-v1.0.0/devtool-windows-amd64.zip) |
| 合成大西瓜 | [v1.0.4](https://github.com/zhihengdu/learning-lab/releases/tag/v1.0.4-android) | 稳定版 | 2026-10-20 | [APK（debug）](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.4-android/big-watermelon-v1.0.4-debug.apk) [APK（release）](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.4-android/big-watermelon-v1.0.4-release.apk) |
| 二维码扫描器 | [v0.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/v0.1.0) | 稳定版 | 2026-09-23 | [APK（debug）](https://github.com/zhihengdu/learning-lab/releases/download/v0.1.0/qrcode-scanner-v0.1.0-debug.apk) |
| Vue Impact | [v0.2.0](https://github.com/zhihengdu/learning-lab/releases/tag/v0.2.0) | 稳定版 | 2026-09-16 | [VSIX](https://github.com/zhihengdu/learning-lab/releases/download/v0.2.0/vue-impact-0.2.0.vsix) |
| 大容量二维码文本传输工具 | [v1.0.0](https://github.com/zhihengdu/learning-lab/releases/tag/v1.0.0) | 稳定版 | 2026-09-03 | [Windows 便携版](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.0/large-qrcode-transfer.exe) [macOS ZIP](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.0/LargeQRCodeTransfer-1.0.0-arm64-mac.zip) [macOS DMG](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.0/LargeQRCodeTransfer-1.0.0-arm64.dmg) |
<!-- AUTO:LATEST:END -->

## 项目列表

项目按功能分类。`最新版本` 链接到该子项目对应的真实 Release；尚未发布的子项目提供源码入口。详细的安装方式、功能说明与开发流程请查阅各子项目自己的 README。

<!-- AUTO:PROJECTS:START -->
### 开发辅助工具

| 项目名称 | 功能简介 | 支持平台 | 最新版本 | 下载 | 文档 |
|---|---|---|---|---|---|
| [Router Title Jump](router-title-jump/) | VS Code 插件：按中文标题 / 拼音 / 首字母 / 路径搜索，AST 解析后跳转到 Vue 路由对应页面文件 | VS Code（Windows / macOS / Linux） | [v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/router-title-jump-v1.1.0) | [VSIX](https://github.com/zhihengdu/learning-lab/releases/download/router-title-jump-v1.1.0/router-title-jump-1.1.0.vsix) | [文档](router-title-jump/README.md) |
| [API Debug Toolkit](api-debug-toolkit/) | API 接口联调工具集：接口报错登记、一键解析 fetch/cURL、测试运行、人员 IP 管理、内置 nginx 代理管理 | Windows x86-64 | [v1.0.0](https://github.com/zhihengdu/learning-lab/releases/tag/api-debug-toolkit-v1.0.0) | [Windows ZIP](https://github.com/zhihengdu/learning-lab/releases/download/api-debug-toolkit-v1.0.0/devtool-windows-amd64.zip) | [文档](api-debug-toolkit/README.md) |
| [Vue Impact](vue-impact/) | Vue 项目路由级代码影响分析工具（Core + CLI + VS Code 扩展），输出回归测试范围 | VS Code 扩展 / Node.js 18+ CLI | [v0.2.0](https://github.com/zhihengdu/learning-lab/releases/tag/v0.2.0) | [VSIX](https://github.com/zhihengdu/learning-lab/releases/download/v0.2.0/vue-impact-0.2.0.vsix) | [文档](vue-impact/README.md) |

### 二维码与数据传输工具

| 项目名称 | 功能简介 | 支持平台 | 最新版本 | 下载 | 文档 |
|---|---|---|---|---|---|
| [二维码数据接收端（Web/PWA）](qrcode-multi-scanner-web/) | 用摄像头或图片接收二维码，自动解压、去重和校验，支持主屏幕安装、离线扫码和安全更新 | Web（PWA / 单文件 HTML） | [v1.2.1](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-multi-scanner-web-v1.2.1) | [PWA ZIP](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.1/qrcode-multi-scanner-web-1.2.1-pwa.zip) [单文件 HTML](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-multi-scanner-web-v1.2.1/qrcode-multi-scanner-web-1.2.1.html) | [文档](qrcode-multi-scanner-web/README.md) |
| [二维码扫描器](qrcode-multi-scanner/) | Android 多二维码文本扫描工具：按顺序逐张扫描分片二维码并拼回完整文本，完全离线 | Android 8.0+ | [v0.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/v0.1.0) | [APK（debug）](https://github.com/zhihengdu/learning-lab/releases/download/v0.1.0/qrcode-scanner-v0.1.0-debug.apk) | [文档](qrcode-multi-scanner/README.md) |
| [大容量二维码文本传输工具](large-qrcode-transfer/) | 将任意长度文本自动分片为多个二维码、扫码还原原文（Electron 桌面端） | macOS（Apple Silicon）/ Windows（x64） | [v1.0.0（历史混合发布）](https://github.com/zhihengdu/learning-lab/releases/tag/v1.0.0) | [Windows 便携版](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.0/large-qrcode-transfer.exe) [macOS ZIP](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.0/LargeQRCodeTransfer-1.0.0-arm64-mac.zip) [macOS DMG](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.0/LargeQRCodeTransfer-1.0.0-arm64.dmg) | [文档](large-qrcode-transfer/README.md) |
| [大容量二维码文本传输工具（Web 生成端）](qrcode-transfer-web/) | 本地智能压缩与会话分片的二维码生成端，支持旧版兼容模式、循环播放与完全离线单文件 HTML | Web（单文件 HTML） | [v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/qrcode-transfer-web-v1.1.0) | [单文件 HTML](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-transfer-web-v1.1.0/qrcode-transfer-web-1.1.0.html) [HTML ZIP](https://github.com/zhihengdu/learning-lab/releases/download/qrcode-transfer-web-v1.1.0/qrcode-transfer-web-1.1.0.zip) | [文档](qrcode-transfer-web/README.md) |

### 桌面效率工具

| 项目名称 | 功能简介 | 支持平台 | 最新版本 | 下载 | 文档 |
|---|---|---|---|---|---|
| [Instagram Downloader](instagram-downloader/) | macOS 原生 Instagram 图片/视频下载工具（Swift + SwiftUI），基于 gallery-dl，支持批量、统一目录保存与剪贴板自动下载 | macOS 15+（Apple Silicon） | [v1.1.0](https://github.com/zhihengdu/learning-lab/releases/tag/instagram-downloader-v1.1.0) | [DMG](https://github.com/zhihengdu/learning-lab/releases/download/instagram-downloader-v1.1.0/InstagramDownloader-1.1.0.dmg) | [文档](instagram-downloader/README.md) |

### 游戏与娱乐

| 项目名称 | 功能简介 | 支持平台 | 最新版本 | 下载 | 文档 |
|---|---|---|---|---|---|
| [合成大西瓜](cocos-big-watermelon/) | Cocos Creator 实现的合成大西瓜（含 Android 离线单机版） | Android 5.0+ | [v1.0.4](https://github.com/zhihengdu/learning-lab/releases/tag/v1.0.4-android) | [APK（debug）](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.4-android/big-watermelon-v1.0.4-debug.apk) [APK（release）](https://github.com/zhihengdu/learning-lab/releases/download/v1.0.4-android/big-watermelon-v1.0.4-release.apk) | [文档](cocos-big-watermelon/README.md) |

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

## 仓库结构

```text
learning-lab/
├── router-title-jump/          # 开发辅助工具：VS Code 路由标题跳转插件
├── api-debug-toolkit/          # 开发辅助工具：API 接口联调工具集
├── vue-impact/                 # 开发辅助工具：Vue 路由级代码影响分析
├── qrcode-multi-scanner-web/   # 二维码工具：Web 离线数据接收端
├── qrcode-multi-scanner/       # 二维码工具：Android 扫码接收端
├── large-qrcode-transfer/      # 二维码工具：Electron 大容量文本传输
├── qrcode-transfer-web/        # 二维码工具：Web 单文件生成端
├── instagram-downloader/       # 桌面效率：macOS Instagram 下载工具
├── cocos-big-watermelon/       # 游戏：合成大西瓜（含 Android 版）
├── fmac-front/                 # 前端工程：企业级微前端平台
├── fmac-front-main/            # 前端工程：微前端主应用基座与演示子应用
├── front-vue-study/            # 前端工程：vue-pure-admin 学习项目
├── vueandreactcomponent/       # 前端工程：Vue 2 + Element UI 业务模拟
├── component-lab/              # 前端工程：跨框架组件实验
├── react-admin-antd-node/      # 全栈工程：React + Koa + MySQL 管理后台
├── nginxManagement/            # 后端与运维：Nginx 可视化管理
├── java/ mybatis-study/ reactor-programming/  # 后端学习练习
├── esp32-km-switch/            # 实验性项目：ESP32-S3 键鼠切换固件
├── tracekeep-android/          # 实验性项目：Android 本地取证工具
├── novel-reader-android/       # 实验性项目：Android 小说阅读器（拾阅）
├── my-electron-app/ rust_lib/ playwright_demo/ # 工具与语言练习
├── agents_study/ awesome-ai-learning/ python-study/ deepjavascript/ # AI 与学习笔记
├── docs/                       # 版本下载中心与发布规范
├── scripts/                    # 发布索引维护脚本
└── .github/workflows/          # 现有 CI / GitHub Pages 配置
```

## 项目维护说明

- 每个子项目独立维护版本号，不为整个仓库创建虚拟全局版本号。发布规范见 [docs/RELEASE_GUIDE.md](docs/RELEASE_GUIDE.md)。
- 发布新版本后，执行 `python3 scripts/update-release-index.py` 自动刷新根目录 README 的项目表格与 [docs/RELEASES.md](docs/RELEASES.md)；脚本仅读取 GitHub Releases，不会修改远端数据。
- 项目分类、展示名称与 Release 映射集中维护在 [docs/release-projects.json](docs/release-projects.json)。
- 新增子项目时：创建目录与子项目 README，在 `docs/release-projects.json` 中登记分类、名称、平台与文档路径，然后重新运行索引脚本。
- 欢迎提交 Issues 或 Pull Requests 修复问题、补充文档或新增子项目。

## 许可证

本仓库采用 [MIT License](LICENSE)。

各子项目可能存在不同的第三方依赖与许可约束，详见对应子项目的 README 与说明文件：

- `api-debug-toolkit` 源码来自上游 DevTool，上游未声明开源许可证，详见 [api-debug-toolkit/UPSTREAM.md](api-debug-toolkit/UPSTREAM.md)；内置 nginx 遵循其自带许可。
- `cocos-big-watermelon` 美术与音频素材源自原版在线游戏，未获商用授权，仅用于个人学习。
- `instagram-downloader` 使用 gallery-dl 作为下载引擎。
- `front-vue-study` 基于 vue-pure-admin 精简版。
- `qrcode-multi-scanner-web` 使用 zxing-wasm；`qrcode-multi-scanner` 使用 ML Kit Barcode Scanning。

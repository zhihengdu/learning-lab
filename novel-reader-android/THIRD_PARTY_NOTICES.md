# 第三方组件与选型

沿用 Gradle 8.11.1、AGP 8.7.3、Kotlin 2.1.21、Compose BOM 2025.06.01、AndroidX Room 2.7.2、DataStore 1.1.7、Ktor CIO 3.1.3、Coroutines 1.10.2、kotlinx.serialization 1.8.1、ZXing core 3.5.3（Apache-2.0），Jsoup 1.18.3（MIT，Copyright Jonathan Hedley）。实际锁定直接依赖见 app/build.gradle.kts 和 gradle/libs.versions.toml。系统 WebView、系统语音和浏览器字体由设备提供。

## 参考设计（未分发其代码）

- [Readium Kotlin Toolkit](https://github.com/readium/kotlin-toolkit)，BSD-3-Clause。核查 Maven Central 3.4.0 streamer/shared AAR，分别 300234 / 1554094 字节（不含传递依赖），minSdk 24；有 PublicationOpener.open 与 EpubParser。POM 要求 Kotlin 2.4.20、协程 1.11.0，与本工程 Kotlin 2.1.21 编译器元数据版本不匹配。采用任务书允许的 ZipFile + Jsoup XML/DOM 路线，保留已有导入格式及哈希，不引入第二套 Navigator。样本验证针对实际采用的解析器。

## 随应用分发的 Foliate JS

[johnfactotum/foliate-js](https://github.com/johnfactotum/foliate-js/tree/78914aef4466eb960965702401634c2cb348e9b1)，固定提交 `78914aef4466eb960965702401634c2cb348e9b1`（package.json 版本 0.0.0）。Copyright (c) 2022 John Factotum。[MIT 原文](app/src/main/assets/web/vendor/foliate-js/LICENSE)与模块同目录。

- `paginator.js`：保留上游分页、滚动、Range 和章节渲染。拾阅调整了插图可见范围、滚动事件、手势接管、错误传递、翻页锁释放和销毁后回调。
- `overlayer.js`：用 SVG 绘制朗读句范围，仅整理文件末尾空行。
- 两个 ES Module 由 `engine/FoliateEngine.js` 本地导入。未引入上游完整应用、搜索、演示书、字体或图标。EPUB 仍由 Android 解析。

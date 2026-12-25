# 第三方组件与选型

沿用 Gradle 8.11.1、AGP 8.7.3、Kotlin 2.1.21、Compose BOM 2025.06.01、AndroidX Room 2.7.2、DataStore 1.1.7、Ktor CIO 3.1.3、Coroutines 1.10.2、kotlinx.serialization 1.8.1、ZXing core 3.5.3（Apache-2.0），Jsoup 1.18.3（MIT，Copyright Jonathan Hedley）。实际锁定直接依赖见 app/build.gradle.kts 和 gradle/libs.versions.toml。系统 WebView、系统语音和浏览器字体由设备提供。

## 参考设计（未分发其代码）

- [Readium Kotlin Toolkit](https://github.com/readium/kotlin-toolkit)，BSD-3-Clause。核查 Maven Central 3.4.0 streamer/shared AAR，分别 300234 / 1554094 字节（不含传递依赖），minSdk 24；有 PublicationOpener.open 与 EpubParser。POM 要求 Kotlin 2.4.20、协程 1.11.0，与本工程 Kotlin 2.1.21 编译器元数据版本不匹配。采用任务书允许的 ZipFile + Jsoup XML/DOM 路线，保留已有导入格式及哈希，不引入第二套 Navigator。样本验证针对实际采用的解析器。
- [foliate-js](https://github.com/johnfactotum/foliate-js)，package.json MIT。参考 paginator.js 的 DOM Range、分栏与重排定位思路；不复制源码、字体或图标，无浏览器端 EPUB 解析。

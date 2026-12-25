# 拾阅 V3 阅读链路

## 一套页面，两个入口

Android 由 Compose 书架进入 `ReaderScreen.kt`。WebView 使用 `https://appassets.androidplatform.net`，本地 GET 经 `shouldInterceptRequest` 和 `LocalApi` 返回资源，原生桥负责设备功能。局域网浏览器通过 `LanManager` 选择的地址访问 Ktor。`LanRoutes.kt` 允许本地 ES Module 路径（含 `vendor/foliate-js/`）并设置 JavaScript 与 SVG 的 MIME 类型。

两端使用相同的 [Web 入口](../app/src/main/assets/web/app.js)。`adapters/source.js` 提供书籍、目录、章节、图片地址、进度和书签。Room、原书文件和 Android 的 TXT/EPUB 导入器继续作为数据源，页面无需下载完整 EPUB 或 TXT。

## 章节与排版

1. [BookAdapter](../app/src/main/assets/web/engine/BookAdapter.js) 将目录映射为 `sections`。同章并发读取共享 Promise，切章保留邻章并预读下一章。跳转前可临时保留一个远端目标章节。图片走独立资源请求，断线不保证未加载图片可见。
2. `createDocument()` 用 `textContent` 构建标题、段落及带原始 ID 的节点。插图 URL 根据当前服务的 origin 补全。`load()` 创建 Blob，`unload()` 撤销 URL。外层 CSP 仅允许 Blob 子框架，章节 CSP 禁脚本并限制图源。输入文件中的 HTML 不能作为脚本执行。
3. [FoliateEngine](../app/src/main/assets/web/engine/FoliateEngine.js) 实例化上游 `Paginator`，用 `open`、`goTo`、`next`、`prev` 驱动真实分页。`create-overlayer` 时挂载 `Overlayer`。旧的 `reader/flow.js` 已移除。源码版本与补丁见[许可说明](../THIRD_PARTY_NOTICES.md)。
4. `reader/style.js` 按可用宽度设置栏数、间隔和版心，`setStyles` 应用中文样式。清理只改变显示，行首裁剪长度记录在 `data-cut`。`ResizeObserver` 和排版事件触发重排，再将原文锚点还原为 Range。离开页面且不进入往返缓存时释放观察器、引擎和章节 URL。

## 位置、同步与语音

[PositionMapper](../app/src/main/assets/web/engine/PositionMapper.js) 将 `relocate.range` 首端转为书、内容版本、章节、段落 ID 与原文 UTF-16 偏移，附短文本、段序、章内比例及模式。恢复先匹配 ID，再尝试短文本、段序和比例。切换字体或单双页后，同一句可以出现在页内不同高度。

主动翻页、切章、滚动意图窗口内的可见位置变化和听书推进触发保存。重排、程序恢复及隐藏页面不按普通阅读操作提交。`sync/progress.js` 处理 revision、operationId、待发进度与冲突。服务拒绝过期基线，交给读者选择接力位置。

`speech/controller.js` 管理浏览器本地语音或调用 Android 桥。`TtsService` 负责原生播放及通知。两端都以原文位置和句长调用高亮，不把页号当作听书进度。浏览器后台能力受系统限制，停止后需回到页面继续。

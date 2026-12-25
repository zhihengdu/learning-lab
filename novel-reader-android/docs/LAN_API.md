# 拾阅本地接口 · v1

Android 主动开启共享后访问页面显示的 HTTP 地址。`/` 打开书架，`/?book={bookId}&resume=1` 以服务端进度打开一本书。以下路径都加 `/api/v1` 前缀。以同源方式访问，不能通过 URL 指定文件路径。共享关闭后 Android 的本机阅读通道仍可使用。共享范围和连接方式见 [LAN.md](LAN.md)。

## 读写

| 方法与路径 | 请求及返回 |
|---|---|
| GET `/health` | `{"status":"ok"}` |
| GET `/books`、`/books/{bookId}` | 在架书摘要数组、单本摘要：`bookId,title,author,cover,contentVersion,createdAt,updatedAt,percent,kind`。作者可空；cover 为布尔，时间为毫秒，未读更新时间为 0，进度为 0～1。 |
| GET `/books/{bookId}/toc` | 目录数组，每项 `chapterId,title,ordinal,chars`。序号从 0 开始，旧记录可能缺少字数（0）。 |
| GET `/books/{bookId}/chapters/{chapterId}` | `bookId,contentVersion,chapterId,ordinal,title,blocks`。块含 `id,type,text,resourceId,width,height`，类型 paragraph、heading、image、separator。插图按资源 ID 取，正文使用文本节点。 |
| GET `/books/{bookId}/resources/{resourceId}` | 返回书内图片字节；封面使用 `cover`。 |
| GET、PUT `/books/{bookId}/progress` | 获取最新锚点、提交锚点并返回提交结果。 |
| GET、POST `/books/{bookId}/bookmarks` | 获取锚点数组、传锚点及可选 `name` 创建书签，返回含 `id`、`name` 的锚点。 |
| DELETE `/books/{bookId}/bookmarks/{bookmarkId}` | 仅移除这本书的指定书签，返回 `true`。 |

锚点字段见 [reader 模型](../app/src/main/java/io/github/zhihengdu/novelreader/reader/)。写入 `application/json`，大小 1～16384 字节。用摘要、目录与正文提供的 `bookId,contentVersion,chapterId,blockId`；`charOffset` 为原始块内 UTF-16 偏移，`mode` 为 `read` 或 `listen`。服务端计算 `paragraphIndex,anchorText,chapterRatio`。无历史时从第一章开始，定位到真实正文块后再写。

写进度另传 `baseRevision`（上次读到的 `revision`）和 `operationId`（每次操作唯一，1～100 字符，重试用同一 ID）。成功后版本递增；重放返回该操作的版本。409 的响应体是当前锚点，等待选择本机或远端；正文版本变化需重开。书签无需操作号。章节 `ETag` 随正文版本和章节 ID 变化，`If-None-Match` 命中返回 304。其他动态数据 `no-store`；客户端接受 gzip 时按需压缩大于 2048 字节的内存响应。

## 上传

`POST /imports?name={编码后的文件名}`，请求体直接发送原文件字节，必须带 Content-Length（1 字节至 300 MiB）。仅 TXT、EPUB；TXT 可选 `encoding`，如 `GB18030`。浏览器并行两本，宿主最多同时处理三本。上传结束返回 202，解析在 Android 继续进行。

`GET /imports/{jobId}` 返回 `jobId,state,result,error`。`parsing` 表示仍在解析；`success`、`duplicate` 的 result 含 `bookId,title,chapters,duplicate`；`failed` 的 error 说明编码、损坏、受保护、版式或空间等原因；`cancelled` 表示中止。服务内存保留最近 128 个状态，重启后请查书架。上传中可中止请求；解析中发 `POST /imports?cancel={jobId}` 返回 `true` 仅表示已收到请求，以任务终态为准，已经提交的书不会被删除。

错误通常返回 `{"error":"原因"}`，跨域及部分请求体校验失败返回纯文本。400 参数、文件名、上传中断或请求体异常；403 Origin 与当前服务不一致；404 不存在、已移出、旧缓存缺失或任务过期；409 进度或内容版本冲突；411 缺少上传长度；413 空文件或超限；422 正文校验失败；429 导入繁忙。解析失败请检查任务状态，不以 202 判断入库成功。

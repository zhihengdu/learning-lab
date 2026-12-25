# 拾阅 V2 实测报告 · 2026-12-25

本次在现有 `novel-reader-android` 内开发。仓库仅发现这一个阅读器，保留应用 ID、签名方式、书库、Gradle、Compose、Room、DataStore、Ktor CIO 等；更新解析、排版、读听位置、语音和局域网流程。选型见[组件核查](../THIRD_PARTY_NOTICES.md)，迁移见[架构](ARCHITECTURE.md)。

**结果**：Debug 已在 Android 13 模拟器验签安装并冷启动。JVM 8/8、Android 10/10，浏览器 10 个脚本末次均退出 0。测试经过真实 Android 内嵌服务；没有实体手机热点联调或人耳听音结论。编号状态见[任务台账](../TASKS_LOCAL.md)，分阶段复测见[执行簿](../PROGRESS_LOCAL.md)。

## 产物和构建

- Debug（可安装，15,446,564 字节）：`novel-reader-android/app/build/outputs/apk/debug/app-debug.apk`
  - SHA-256：`cbca197b88cd9bd2c1ec446d1d3a3761f93bd3bc91d2116597b42b27616af76c`
- Release（未签名，不可直接安装，10,192,319 字节）：`novel-reader-android/app/build/outputs/apk/release/app-release-unsigned.apk`
  - SHA-256：`52621ed86ccd535157248d05d1ce9d7e36f8655d47ec43094cbd7cc1874d5c08`

JDK 17.0.20.1、SDK 35、Gradle 8.11.1。子项目内依次执行，耗时为本机有构建缓存时的 Gradle 输出。仅在独立测试模拟器运行 connected 测试，避免影响个人安装或数据。

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `./gradlew :app:testDebugUnitTest` | 0 | 1 s，8 项无跳过 |
| `./gradlew :app:lintDebug` | 0 | 6 s，0 错误、35 警告 |
| `./gradlew :app:assembleDebug` | 0 | 599 ms |
| `./gradlew :app:assembleRelease` | 0 | 6 s |
| `./gradlew :app:connectedDebugAndroidTest` | 0 | 7 s，10 项无跳过 |
| `./gradlew :app:testDebugUnitTest :app:assembleDebug` | 0 | 609 ms，阶段复核 |

[测试 XML 摘要](evidence/build.txt) · [apksigner、aapt、资源和摘要](evidence/apk.txt) · [安装与启动](evidence/install.txt) · [版本校验](evidence/version-check.txt)。`io.github.zhihengdu.novelreader` 0.1.0 (1)，min 26 / target 35；13 个 Web 资源随包，无测试书。Debug 证书验签、`adb install -r` 成功，最终空架冷启动 `am start -W` 总计 1563 ms。签名不一致请勿卸载旧版。可在子项目执行 `shasum -a 256 -c app/build/outputs/apk/debug/app-debug.apk.sha256`。本地验证本项目 0.1.0 标签通过，版本不匹配、预发布和他项目标签均被拒，未运行远端发布或生产签名。

## Android、存储和共享

Android Studio AVD `wmtest`，`sdk_gphone64_arm64` / Android 13 API 33，WebView 109.0.5414.123。Mac 通过 ADB 端口转发和模拟器内 TCP 转接访问 `wlan0` 的实际 Ktor 服务。转发只用于跨越模拟器网络边界；用户连接真实热点无需 ADB。下列结果不代表实体 Wi-Fi 性能。

| 范围 | 记录 |
|---|---|
| JVM | 编码及前言、独立章名、无 BOM UTF-16、长段、分句偏移、过期回调、CIO 端口占用与停止重绑。 |
| 导入和迁移 | 设备用例覆盖 GBK 原件、进度幂等和冲突、重新分章及撤销、重复文件、移出后共享返回 404 及恢复、损坏和取消、EPUB 2 NCX / 3 nav 同页多章、图文及封面。独立旧库迁移后重开两次，非当前来源缓存、历史、书签和进度 revision 15 保留。 |
| [空间不足与中断重启](evidence/restart.txt) | 限制独立测试库可用页数，实际触发 SQLITE_FULL。旧书原件、目录完整，放宽限制后重试 120 章成功。另测残留临时目录、书签和进度。最终 APK 在上传中途强制停止进程，再次冷启并重新共享后临时文件消失，3 本书 ID、所查章节、进度、版本及书签 ID 均一致。 |
| [大文件](evidence/large.txt) | 31,467,520 字节生成 TXT，331 章。末次导入 567 ms；每 20 ms 采样进程已用 Java 堆，最高 175,654,960 字节（约 167.5 MiB）。包含进程其他分配，不是增量、系统 RSS 或连续采样的精确峰值。 |
| [原生入口](evidence/shelf.txt) | 空书架→SAF 选 lake.txt→3 章→关闭共享仍可阅读；网格/列表、导入时间排序、历史及设置返回。批量 SAF 选择未单独在实体设备验证。 |
| [阅读设置](evidence/volume.txt) | 亮度设为 57%，音量键 25/24 翻屏后 revision 125→126→127；进入常亮、退出解除。 |
| [共享](evidence/network.txt) | 关移动数据 health 成功；关模拟器 Wi-Fi 后约 4 s 已显示断开，转发端 curl 52；恢复后约 6 s 原地址再次正常。服务占用、释放和重绑见最终设备测试。[两码解码](evidence/qr.txt) 2/2，分别指向书架与在读链接。 |

## 浏览器矩阵与接力

Mac 上 Playwright 1.66.1。两引擎各测 360×800、390×844、430×932、768×1024、1366×768、1920×1080、3440×1440。均为 CSS 视口，WebKit 不等同 iPhone Safari。首屏计时从直达在读链接到正文和屏数出现，含本机转发，不含扫码及连接热点，用例未发现外站请求。

| [矩阵](evidence/matrix.txt) | 正文、目录、排版、听书面板 | 直达首屏 | 3440 默认正文宽 |
|---|---|---|---|
| Chromium 161.0.8219.4 | 7/7 | 124～132 ms | 756 px |
| WebKit 27.2 | 7/7 | 135～146 ms | 756 px |

| 脚本与实测日志 | 观察结果 |
|---|---|
| [reading](evidence/reading.txt) | 两引擎同章前翻 20 屏再后翻 20 屏，各 3 个章节请求（含预读）；预读命中跨章各 9 ms。键盘、选区、书签、双单栏、滚动改字号、视口旋转 4 次、刷新与历史返回，定位 `l19-0:0`。gzip、ETag 304、404、进度 no-store 均通过。 |
| [pages](evidence/pages.txt) | 390×844，两引擎各检查 3 章 63+6+6 屏、24,033 个正文 UTF-16 位置，含中文引号、英文长串、组合字符、emoji 和长段；3 秒定时翻屏、8 px/s 滚动和触碰暂停通过。 |
| [upload](evidence/upload.txt) | Chromium 拖放三文件，成功、重复、损坏各 1，立即阅读正常。 |
| [transfer](evidence/transfer.txt) | 两引擎选择有图 EPUB，延迟取图 500 ms，解码前后均为 346×194.625 px。Chromium 在约 30 MiB TXT 解析中取消，无残留书目，断线后重试成功。 |
| [sync](evidence/sync.txt) | 两个独立 Chromium 上下文。改变视口不写回；一端离线 30 秒，另一端快翻 9 次；重连冲突保留本地画面，无静默覆盖。选择远端后向前回读，revision 131→133→134。 |
| [reconnect](evidence/reconnect.txt) | 首次进度请求时断线，两引擎均无需刷新恢复，revision 102 未变。 |
| [voices](evidence/voices.txt) | Chromium / WebKit 可选本地中文声音 21 / 11 个。浏览器上下文离线后观察到 `speaking=true`、高亮 1 处，暂停成功。 |
| [narration](evidence/narration.txt) | 两引擎换音色、2 倍速、暂停恢复各 10 次，跨 3 章，末句「船已靠岸。」写回 `l5-0`，禁用语音 API 后提示正常。 |
| [handoff](evidence/handoff.txt) | Chromium 1366 双栏暂停，WebKit 390 单栏打开后未自动播放，手动继续仍在「第112盏灯亮了。」`l112-0:0`，revision 134→136。 |

## 复现

从子项目目录运行。生成样本和测试工具都放在临时目录；测试会上传文件、写书签和进度、刷新测试截图，请使用专用书库。需要 Python 3、支持 fetch 的 Node、Playwright 两引擎及系统中文本地声音。

```sh
work=$(mktemp -d)
python3 app/src/test/web/book.py "$work/river.txt"
python3 app/src/test/web/images.py "$work/illustrated.epub"
npm install --prefix "$work" playwright@1.66.1
"$work/node_modules/.bin/playwright" install chromium webkit
export NODE_PATH="$work/node_modules"
```

安装 Debug，打开共享，使用页面显示的地址（末尾带 `/`）作为 `READER_URL`。用网页或 SAF 导入生成的 `river.txt` 和 `app/src/androidTest/assets/lake.txt`，书名保持 river、lake。先打开 river 翻到第一章中段，使同步用例有实际起点。下例端口是本次模拟器转发入口。若复现同一 AVD，在独立终端执行 `adb forward tcp:18888 tcp:18889`，再执行 `adb shell 'toybox nc -s 127.0.0.1 -p 18889 -L toybox nc 10.0.2.16 8080'`，末两个参数按界面修改。测试后中止转接并执行 `adb forward --remove tcp:18888`。

```sh
export READER_URL=http://127.0.0.1:18888/
for script in matrix pages reading upload reconnect sync voices narration handoff
do
  node "app/src/test/web/$script.cjs" || break
done
node app/src/test/web/transfer.cjs "$work/illustrated.epub"
```

## 首次失败与复测

- Android 应用无权打开 `/dev/full`（EACCES），改用独立数据库设置 `max_page_count`。真实写满时 Room 的二次回滚错误曾覆盖 SQLITE_FULL，现保留原始异常并提示释放空间。另测输入 ENOSPC；未实际填满整台设备的文件系统。修复后复测设备 10/10 和浏览器 upload、transfer，均通过。
- [Android 旧 WebView 空白](screenshots/avd-height-before.png)：动态视口高度计算为 0，改用实际高度和最小高度，重装后[正文可见](screenshots/avd-reader.png)。[WebKit 逗号越界](screenshots/webkit-pages-failure.png)约 11 px，去掉悬挂标点后两引擎逐页检查通过。
- CIO 占用端口曾导致异常，增加预检和监听异常处理后，设备占用与重绑测试通过。首次进度请求中断后无法恢复、首播从屏首而非同步句开始的问题分别由 reconnect 和 handoff 复验。
- 并行重复上传的先后顺序不固定，改为核对结果和书目；最初取消操作晚于提交，改在出现解析状态时触发，两次复测成功。语音用例首次缺少 lake 样本，补齐后重测。lint 初次失败修复后退出 0。

[空架](screenshots/avd-start.png) · [网格](screenshots/avd-grid.png) · [共享](screenshots/avd-share.png) · [手机排版](screenshots/chromium-390-layout.png) · [桌面目录](screenshots/chromium-1366-toc.png) · [超宽屏](screenshots/webkit-3440-reader.png) · [插图](screenshots/webkit-epub.png) · [听书](screenshots/chromium-1366-listen.png)

## 未验证项和已知问题

| 编号 | 原因和下次验收操作 |
|---|---|
| L0.5、L4.2、L4.8、L7.3 | 只有模拟器。依次在 Android 作热点、共同加入另一手机热点、普通 Wi-Fi 下，关闭互联网，实际用 iPhone Safari、Mac、Windows 和另一 Android 扫两码或输地址，传书、开新章，测延迟、客户端隔离、热点重开、换网卡与 IP。新地址需重扫。 |
| L4.4 | 真机分别锁屏 15、30 分钟，由另一设备打开未预取的章节，同时测试共享与听书独立停止、厂商省电与系统超时。 |
| L5.4 | 需实际从 Android 滚动中段→电脑双栏听书暂停→iPhone 手动续听→Android 回上一章→电脑刷新，并核对重启共享后的进度。 |
| L6.2、L6.4、L6.5 | AVD 绑定 Google TTS 但[无离线中文包](screenshots/avd-voice.png)，仅验证安装提示。浏览器状态和回调不能证明扬声器可听。待装包后断外网实听，测本章结束、15/30/60 分钟停止、插图跳过、换书、锁屏控制、耳机拔出、来电和浏览器恢复。 |

其他限制：仅测 API 33，不代表所有 Android 版本；旧多来源不合并，移出不释放原件空间；带加密声明的 EPUB 包括部分字体混淆样本可能被拒。lint 尚有 35 个警告（3 个 AndroidGradlePluginVersion、16 个 GradleDependency、15 个 UseTomlInstead、1 个 DataExtractionRules）。生产签名、远端 CI 和正式发布未执行。

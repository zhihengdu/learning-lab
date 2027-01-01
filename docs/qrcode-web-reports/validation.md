# 二维码 Web 1.1.0 / 1.2.0 本地验证

验证日期：2027-01-01（Asia/Shanghai）；macOS arm64 / Apple M2，Node v20.20.2。

命令：在仓库根目录执行 `node scripts/test-qrcode-web.mjs`。实际结果：20 个步骤全部退出 0，344 项检查通过、0 失败、0 跳过。构建/benchmark 行没有额外计入断言数量；详细计数见 [原始摘要](local-test-summary.json)。

| 步骤 | 通过 | 失败 | 跳过 | 退出码 |
|---|---:|---:|---:|---:|
| generator-unit | 76 | 0 | 0 | 0 |
| receiver-unit | 40 | 0 | 0 | 0 |
| generator-build | 0 | 0 | 0 | 0 |
| receiver-build | 0 | 0 | 0 | 0 |
| artifact-audit | 19 | 0 | 0 | 0 |
| generator-smoke | 23 | 0 | 0 | 0 |
| receiver-image | 21 | 0 | 0 | 0 |
| legacy-generator | 7 | 0 | 0 | 0 |
| camera-simulation | 22 | 0 | 0 | 0 |
| permission | 5 | 0 | 0 | 0 |
| single-html | 9 | 0 | 0 | 0 |
| offline-pwa | 13 | 0 | 0 | 0 |
| compression-browsers | 64 | 0 | 0 | 0 |
| benchmark | 0 | 0 | 0 | 0 |
| pages-build | 0 | 0 | 0 | 0 |
| pages-offline | 13 | 0 | 0 | 0 |
| pages-camera | 22 | 0 | 0 | 0 |
| pages-update | 2 | 0 | 0 | 0 |
| package | 0 | 0 | 0 | 0 |
| packaged-validation | 8 | 0 | 0 | 0 |

## 覆盖与边界

- 生成端和接收端真实共享协议；独立 Node zlib 固定向量、字符/CRLF/LF/Tab/BOM/空白、JSON/XML/HTML/CSS/JS/SQL/日志/配置/随机及已压缩编码内容。1 KiB、10 KiB、100 KiB、500 KiB、1 MiB、超过 2 MiB、压缩炸弹与实际输出限额均有测试。
- 真正生成 PNG，再用本地 ZXing WASM 识别并恢复文本。双浏览器测试包含 Chromium、桌面 WebKit、移动 viewport、三种容量档位、乱序/重复、旧协议、默认压缩/关闭/无收益回退、1 MiB、Worker 不可用降级和过时任务取消。
- 单文件封禁所有 HTTP(S) 资源；PWA 完整缓存后关闭源站服务器并重新加载。保留原 Chromium offline 测试，验证子路径、Service Worker 更新和相机模拟。
- 该版本 WebKit 的 Playwright setOffline(true) 会使本地 FileReader 也返回 NotReadableError；已用独立最小复现确认。因此新 WebKit PWA 用关闭服务器测试真实断网，单文件封禁网络但保留 File API，并未跳过测试。
- 打包后重新核对所有 SHA256，附件 HTML 实际生成并解码 PNG，解压 PWA ZIP 后断网启动及识别。
- 第一次完整回归 341 项通过；安全审查新增 3 个保留 ID 与 JSON 附加字段回归后最终为 344 项。以前失败的问题已修复，没有删除、跳过或伪造失败用例。

## 尚需真实设备验证

没有 Android/iOS 真机。摄像头授权、后置镜头、相册 HEIC/旋转、Safari 主屏幕安装、系统缓存回收、系统分享、Android WebView、Windows Chrome/Edge 和长时间运行/发热仍需验证。桌面 WebKit 自动化不等于真实 iOS 设备通过。

## 远端与公开入口

- [Actions 53146146105](https://github.com/zhihengdu/learning-lab/actions/runs/53146146105) 对提交 8dbddd610926dd68151ecf57cb87747f70ef9a66 的 verify 和 deploy 均成功。Ubuntu 24.04 / Node v22.23.5，20 步骤、344 通过、0 失败、0 跳过；见 [CI 原始摘要](ci-test-summary.json) 与 [CI benchmark](ci-benchmark.md)。
- 从成功运行下载 qrcode-web-release artifact，再执行 verify-qrcode-release.mjs：8 项通过（4 个附件 SHA256、默认压缩、附件真实 PNG 跨端、PWA ZIP 断网运行、无外部请求或异常）。
- 公开 Pages 再验证 8 项通过：HTTP 200、生成端 1.1.0/默认压缩、接收端 1.2.0、实际压缩、7,142 B 生成 4 张 QR 的乱序/去重/无损恢复、正确 SW 作用域、断网重启解码、无异常或第三方请求。见 [公开入口证据](public-pages-validation.json)。
- 两个 Release 使用上述成功 CI 的原附件，草稿附件回读后与 CI 逐字节一致。正式公开下载、实际大小、SHA256、Tag 指向等证据见 [发布核验记录](release-validation.json)。
- 必要测试成功后才部署和发布。GitHub 平台对旧版 Actions 的 Node 20 运行时发出弃用提示并自动改用 Node 24；没有阻塞测试或部署。应用测试用 Node 22。

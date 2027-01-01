# QRT/1：二维码 Web 文本传输协议

状态：2027-01-01，生成端 1.1.0 / 接收端 1.2.0。唯一实现位于 qrcode-web-shared/protocol.js 与 planner.js；两个应用直接导入同一源码。pako 由各应用注入，不维护两套压缩实现。应用版本与协议版本独立。

## 帧格式

每个二维码是 UTF-8 文本，严格按以下 9 项用 ASCII 竖线分隔，不能 trim、补空格或补换行：

    QRT:1|session|compression|encoding|index|total|size|crc32|payload

| 字段 | 规则 |
|---|---|
| QRT:1 | 独立保留前缀 QRT:，协议版本 1；其他版本明确拒绝，不回退成普通文本 |
| session | crypto.getRandomValues 生成的 8 个随机字节，16 位小写十六进制；每次生成新会话 |
| compression | n = 无压缩；d = RFC 1951 raw DEFLATE，不含 zlib 或 gzip 头/尾 |
| encoding | u = RFC 4648 Base64URL，无等号填充；只允许 A-Z a-z 0-9 _ -，拒绝非零填充位 |
| index / total | 从 1 起编号，最大 8192；无前导零的小写 base36；index ≤ total |
| size | 原文 UTF-8 字节数，base36，允许 0；最大 2 MiB（2,097,152 字节） |
| crc32 | 原文 UTF-8 字节的 CRC-32/ISO-HDLC，反射多项式 0xEDB88320，初始/最终异或 FFFFFFFF，8 位小写 hex |
| payload | 对完整编码字符串切片，不能逐片解压或逐片 Base64 解码；空 payload 仅允许 n / size=0 / total=1 |

CRC32 用于发现损坏，不提供来源认证。元数据全部重复携带以支持任意顺序接收；约 40–50 字节头部相对于每张二维码的几百字节有效载荷可控。未知算法、编码、字段数量或非法数字均拒绝。

## 编码与压缩

1. 原文按 UTF-8 编码；不修改 CRLF、LF、Tab、首尾空格、NUL、BOM、中文或 Emoji。
2. 对完整原文字节计算 size 和 CRC32。
3. 智能压缩开启时，使用 pako.deflateRaw，level=6，默认窗口 15。关闭或旧版模式从不调用压缩器。
4. 无压缩与 raw DEFLATE 候选均用 Base64URL 安全编码，再整体切片。
5. 使用 qrcode 的明确 byte 模式，计入全部帧头开销并实际创建每张二维码矩阵，获得版本和容量。先选择较少二维码，再选择最大版本更低者；两者相同保留无压缩候选。两个候选均创建实际矩阵验证；体积更大的压缩编码在相同 byte 模式下不会被强制选用。
6. 矩阵创建失败或超过档位上限时减小容量 10% 后重试；不把失败结果报告成成功。图片仅按需生成，最多缓存 3 张。

容量档位：稳定 Q / ≤V20，均衡 M / ≤V25（默认），高容量 M / ≤V35。相同档位的两个候选使用相同纠错等级、相同最大版本和 4 modules 白边，不通过降低纠错等级声称压缩优势。

Base45 评估：qrcode 支持字母数字模式；Base45 理论上可提高压缩二进制的二维码容量利用率，但需要切换分段模式，并验证包括空格在内的全部字符在扫描、图片导入和保存恢复中不被改写。本次选择已有 byte 模式下稳定的 Base64URL，不发布未经真实图片端到端验证的 Base45 分支，不增加第二套编码算法。

## 接收、恢复与安全上限

- 先检查输入类型、长度、版本和全部字段，不能按 Base64 外观推断协议。
- 每个任务独立存储 index → payload；相同编号同内容去重，内容不同或元数据不同报冲突且不覆盖。
- 新协议任务使用 qrt: 加 session 作为内部 key，与历史任务分开；最多 4 个任务，其他会话不会混入当前任务，界面询问是否切换。
- 每帧最多 4096 UTF-8 字节；每任务编码载荷最多 3 MiB；全部任务累计载荷最多 8 MiB；每个任务最多 8192 片。
- 缺片只显示进度，不解码、解压或输出未校验文本。全部到齐后按 1..total 连接，再严格解码 Base64URL。
- d 仅按 raw DEFLATE 解压。pako.Inflate 流式回调逐块检查真实输出（块最多 16 KiB）；超过声明 size 或全局 2 MiB 立即抛错，不先无限解压再检查。拒绝截断流和尾随数据。
- 检查实际 UTF-8 长度、CRC32 和严格 UTF-8 解码；任意失败都不提供恢复文本或导出按钮。
- 解码器设置 ignoreBOM=true，保留原始 U+FEFF，而不是隐式删除 BOM。
- 仅通过 textContent 展示用户内容，不执行内容、不打开 URL、不上传网络。
- 可选进度恢复默认关闭。开启后 IndexedDB 仅保存未完成协议的已校验格式分片，30 分钟逻辑有效期；完成后移除对应记录，可手动清除。编码分片仍可能包含敏感内容，不是加密。到期记录在下次访问清理，不能承诺已关闭浏览器主动定时擦除磁盘。旧纯文本及解压结果不持久化。

## 历史兼容关系

| 发送内容 | 新接收端 1.2.0 | 旧 Web 接收端 1.0/1.1 | Android 原生接收端 |
|---|---|---|---|
| 历史普通文本 / 纯文本分片 | 支持，按扫码顺序拼接 | 支持 | 支持 |
| 历史 large-qrcode-transfer JSON v1.0 | 支持 gzip + Base64 + MD5 | 支持 | 只会读到 JSON 文本，不能自动恢复 |
| QRT/1 n | 自动解码、排序、校验 | 只显示协议文本，不能恢复 | 不能自动恢复 |
| QRT/1 d | 自动解码、解压、排序、校验 | 不能解压或自动恢复 | 不能解压或自动恢复 |
| 新生成端旧版兼容模式 | 支持 | 支持 | 支持 |

历史 JSON 的 checksum 是完整 Base64 字符串的 MD5，并非原文字节的 MD5；保持既有语义。历史 gzip 同样执行输出上限，拒绝资源耗尽输入。

普通文本没有编号、总数或任务标识，不能自动乱序恢复、判断完成或区分不同来源。按内容自动去重；内容相同但确实是新的分片时，由用户显式追加。旧版兼容模式保留码点安全切片（最多 1200 UTF-8 字节，稳定/均衡档可能更小）。旧程序不天然支持新压缩格式。

任意字符串均可能恰好等于合法协议文本，纯文本与任何带内标协议都不存在数学上完全无碰撞的判定。QRT: 是新协议保留前缀；若原文自身需要传输该前缀，使用新版生成端封装，接收端只识别外层，恢复内容不二次解析。

## 可复现向量与验证

qrcode-web-shared/vectors.json 保存空文本、标准 CRC32 字符串、多语种/CRLF/Tab 的完整向量，包含原文、UTF-8 hex、CRC、raw DEFLATE hex、两个 Base64URL 编码和完整帧。压缩字节独立由 Node zlib.deflateRawSync(level=6) 生成，再由 pako 编码对比并由实际接收端恢复。

    npm ci --prefix qrcode-transfer-web
    npm ci --prefix qrcode-multi-scanner-web
    npm test --prefix qrcode-transfer-web
    npm test --prefix qrcode-multi-scanner-web
    npm run benchmark --prefix qrcode-transfer-web

标准 CRC 向量：UTF-8 文本 123456789 → 9 字节，CRC32 cbf43926，未压缩 Base64URL MTIzNDU2Nzg5。

    QRT:1|0123456789abcdef|n|u|1|1|9|cbf43926|MTIzNDU2Nzg5

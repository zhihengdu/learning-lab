#!/usr/bin/env python3
"""Preview/apply Chinese release notes without changing tags or assets.
Uses the existing release-projects.json mapping and GitHub's real asset URLs.
Historical notes remain in a collapsed archive, with corrections before them.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import runpy
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
INDEX = runpy.run_path(str(ROOT / 'scripts/update-release-index.py'))
CFG = json.loads((ROOT / 'docs/release-projects.json').read_text())
REPO = CFG['repository']
BASE = 'https://github.com/' + REPO
SCANNER = 'https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/'
GENERATOR = 'https://zhihengdu.github.io/learning-lab/qrcode-transfer-web/'
MARKER = '<!-- learning-lab-release-template:v1 -->'

def gh(*args):
    return subprocess.check_output(['gh', *args], text=True).strip()

def all_releases():
    return json.loads(gh('api', '--paginate', f'repos/{REPO}/releases?per_page=100'))

def project_for(rel):
    if rel['tag_name'] == 'v1.0.0':
        return 'large-qrcode-transfer'
    return INDEX['project_for_tag'](CFG, rel['tag_name'])

def title_for(rel, pid):
    version = INDEX['version_of'](CFG, rel['tag_name'], pid)
    platform = CFG['projects'][pid].get('release_platform') or CFG['projects'][pid]['platforms']
    name = CFG['projects'][pid].get('release_name') or CFG['projects'][pid]['name']
    if rel['tag_name'] == 'v1.0.0':
        return '大容量二维码文本传输工具 + Router Title Jump · 桌面 / VS Code · v1.0.0（历史混合发布）'
    return f'{name} · {platform} · v{version}'

def original_body(body, scanner=False):
    if MARKER in body:
        match = re.search(r'<!-- original-release:start -->\n(.*?)\n<!-- original-release:end -->', body, re.S)
        return match.group(1) if match else ''
    # Remove the known generator paragraph copied into receiver 1.2.0.
    if scanner:
        body = re.sub(r'智能压缩在首次打开、清除设置后和单文件首次打开时默认开启，可在生成端取消并记忆选择。接收端自动识别新旧协议、解码和解压，数据仅在本机浏览器处理。\n*', '', body)
    return re.sub(r'(https://github\.com/[^\s)<>]+/actions/runs/\d+)[。．]', r'\1', body).strip()

def render(rel, releases, evidence=None):
    if not evidence:
        saved = re.search(r'<!-- delivery-evidence:(.*?) -->', rel.get('body') or '')
        if saved:
            evidence = json.loads(saved.group(1))
    pid = project_for(rel)
    if not pid:
        raise ValueError('Unmapped release: ' + rel['tag_name'])
    project = CFG['projects'][pid]
    peers = [r for r in releases if not r['draft'] and not r['prerelease'] and project_for(r) == pid]
    # A verified new draft is included only by the publisher after all gates.
    if evidence and rel not in peers:
        peers.append(rel)
    peers.sort(key=lambda r: INDEX['parse_version'](INDEX['version_of'](CFG, r['tag_name'], pid)) or (0, 0, 0), reverse=True)
    latest = peers[0] if peers else rel
    version = INDEX['version_of'](CFG, rel['tag_name'], pid)
    historic = rel['tag_name'] != latest['tag_name']
    scanner = pid == 'qrcode-multi-scanner-web'
    description = project['description']
    if scanner and version == '1.0.0':
        description = '历史浏览器接收端，接收普通文本分片和 JSON/GZIP，支持本地图片、摄像头及离线 PWA；不支持 QRT/1，不具备后续版本的安全更新协调机制。'
    elif scanner and version == '1.2.0':
        description = '历史浏览器接收端，引入 QRT/1 恢复，保留普通文本和 JSON/GZIP；单次多帧入口曾有缺陷，安全更新能力以该版原始实现为准。'
    elif scanner and version == '1.2.1':
        description = '浏览器接收端，实现 QRT/1 和历史协议恢复、离线资源与安全更新协调；用户另报告手机 PWA 解压异常，详见下方已知问题。'
    elif pid == 'qrcode-transfer-web' and version == '1.0.0':
        description = '历史单文件 Web 生成端，将原文切成普通文本二维码；不支持后续 1.1.0 才引入的智能压缩和 QRT/1。'
    out = []
    if scanner:
        out += [f'在线安装地址：[二维码数据接收端（Web/PWA）]({SCANNER})', '', f'生成端地址：[二维码生成传输工具]({GENERATOR})', '',
                'Android：Chrome 打开扫码端，选择「安装应用」或「添加到主屏幕」。', '',
                'iOS：Safari 打开扫码端，分享菜单 → 添加到主屏幕。', '',
                '首次联网从主屏幕启动，等待离线资源就绪；已有 PWA 联网检查更新，保存任务后安全应用更新。PWA 不需要 APK 或 IPA。', '']
    out += [MARKER, '<!-- delivery-evidence:' + json.dumps(evidence, ensure_ascii=False) + ' -->' if evidence else '', '', '## 版本简介', '', f"{project['name']}，适用于 {project['platforms']}。{description}", '',
            f"本项目最新稳定版本：[v{INDEX['version_of'](CFG, latest['tag_name'], pid)}]({latest['html_url']})。仓库整体的 Latest 不代表所有子项目的最新版本。", '']
    if historic:
        out += ['> 历史版本：保留原始 Tag、发布日期和全部附件。新用户请使用上方本项目最新稳定版本。', '']
    mixed = CFG.get('release_overrides', {}).get(rel['tag_name'], {}).get('mixed', False)
    if mixed:
        entries, warnings = INDEX['collect_entries'](CFG, releases)
        assert not warnings, warnings
        out += ['这是历史混合发布，附件属于两个独立项目，不能互相安装：', '']
        for mixed_pid in CFG['release_overrides'][rel['tag_name']]['projects']:
            stable = INDEX['sort_entries']([e for e in entries[mixed_pid].values() if not e['prerelease']])[0]
            out += [f"- {CFG['projects'][mixed_pid]['name']}：最新稳定 [v{stable['version']}]({stable['html_url']})。"]
        out += ['']
    out += ['## 在线使用 / 安装', '']
    if scanner:
        out += [f'[打开扫码端]({SCANNER}) · [生成二维码]({GENERATOR}) · [兼容性测试与对照原文]({SCANNER}diagnostics/)', '']
    elif pid == 'qrcode-transfer-web':
        out += [f'[在线生成]({GENERATOR}) · [配套扫码 / Android、iOS PWA 安装]({SCANNER})', '']
    else:
        out += ['按下方平台选择实际附件；安装和使用方法见项目文档。此项目没有在本轮重新构建或进行设备实测。', '']
    out += ['## 本次更新', '']
    if scanner and evidence:
        out += ['- 统一所有扫码来源的完成状态，拒收、损坏和缺片时不输出协议载荷。', '- 修复多个单帧任务时一键复制、TXT 和分享读取旧任务的问题，统一使用当前显示的原文。', '- 增加不含内容的来源、分片、解压及校验诊断；取消系统分享继续保护未保存结果。', '- 增加真实 PNG / 摄像头业务入口、Chromium / WebKit 和历史 PWA 安全升级回归。', '']
    else:
        out += ['本版本实际功能和发布时的验证记录保留在下方「原始版本记录」。本轮仅整理说明、下载入口与历史兼容提示，没有替换历史产物。', '']
    out += ['## 下载文件', '', '| 文件 | 平台 / 用途 | 大小 | 下载 |', '|---|---|---:|---|']
    for asset in rel['assets']:
        name = asset['name']
        owner = pid
        if mixed:
            owner = next((p for p, spec in CFG['release_overrides'][rel['tag_name']]['projects'].items() if name in spec.get('assets', {})), pid)
        platform, purpose, _ = INDEX['asset_meta'](CFG, owner, rel['tag_name'], asset, mixed)
        if scanner and name.endswith('.zip'):
            platform, purpose = 'Web/PWA', '自主部署静态目录（不是手机安装包）'
        purpose = platform + ' · ' + purpose
        out.append(f"| `{name}` | {purpose} | {asset['size']:,} B | [下载]({asset['browser_download_url']}) |")
    out += ['', 'GitHub 自动生成的 Source code ZIP 仅为源码归档，不是安装入口。', '', '## 升级方式', '']
    if scanner:
        out += ['保留原安装路径和主屏幕图标。1.2.1 及以后版本联网自动检查，暂停扫码并复制/导出当前结果后安全应用更新。1.0.0 / 1.2.0 的旧 Service Worker 可能需要保存任务后关闭本项目全部窗口，等待浏览器自然激活再重开。', '', '不默认要求卸载或清空站点数据。iOS 完全关闭 PWA 后，不能承诺立即在后台完成更新。', '']
    else:
        out += ['按本项目最新稳定版本的文档升级；历史附件保持原样。', '']
    out += ['## 兼容性', '']
    if scanner:
        if version == '1.0.0':
            out += ['支持历史普通文本及 JSON/GZIP/Base64/MD5；不支持 QRT/1 自动解码或解压。默认开启智能压缩的生成端必须配合新版接收端。', '']
        else:
            out += ['实现 QRT/1 n（未压缩）/ d（Raw DEFLATE）、Base64URL、长度与 CRC32 校验，保留历史普通文本和 JSON/GZIP。gzip、zlib 与 Raw DEFLATE 不能混用。', '']
        out += ['PWA ZIP 供 HTTPS 自主部署，不是手机安装包。HTML 供能够执行本地 HTML 的浏览器使用，不保证 iOS「文件」App 能运行或调用摄像头。', '']
    elif pid == 'qrcode-transfer-web':
        scanner_peers = [r for r in releases if not r['draft'] and not r['prerelease'] and project_for(r) == 'qrcode-multi-scanner-web']
        scanner_peers.sort(key=lambda r: INDEX['parse_version'](INDEX['version_of'](CFG, r['tag_name'], 'qrcode-multi-scanner-web')) or (0, 0, 0), reverse=True)
        recommended = scanner_peers[0]
        recommended_version = INDEX['version_of'](CFG, recommended['tag_name'], 'qrcode-multi-scanner-web')
        out += [f"新版 QRT/1 压缩或未压缩二维码推荐使用[接收端 v{recommended_version}]({recommended['html_url']})（[在线安装]({SCANNER})）；历史 Web 1.0.0 与原生 Android 扫码器不能恢复 QRT/1。旧版兼容模式按扫描顺序接收普通文本分片。", '']
    elif pid == 'qrcode-multi-scanner':
        out += ['这是 Android 原生 APK，支持历史普通文本分片；不是 Web/PWA，不支持 QRT/1 自动解压。Web/PWA 使用独立在线安装入口。', '']
    else:
        out += [f"兼容范围以本版本原始说明和[项目文档]({BASE}/blob/master/{project['doc']})为准。", '']
    out += ['## 已知问题', '']
    if scanner and version == '1.0.0':
        out += ['此历史版不支持 QRT/1，也没有新版的脱敏诊断和多窗口更新保护。请使用上方本项目最新稳定版本；不要把协议字符串当成恢复成功。', '']
    elif scanner and version == '1.2.0':
        out += ['曾存在单次扫码多帧任务停止、第一帧未被接收，以及协议分片直接显示的问题；不要将二维码识别成功等同原文已恢复。', '']
    elif scanner and version == '1.2.1':
        out += ['用户报告 Android/iOS 已安装 PWA 仍有自动解压异常，手机上的具体原因尚未确证。独立复现另确认：任务达到上限时单次面板显示协议分片；多个单帧任务时保存/一键复制可能读取旧任务。正常桌面压缩路径通过不代表手机反馈已解决。', '']
    elif scanner:
        out += ['Android/iOS 真机、实际主屏幕安装与操作系统分享面板未受控验证；浏览器自动化和移动视口不等于真机。手机若仍失败，请在设置中复制不含内容的诊断报告。', '']
    else:
        out += ['本轮未重新验证该历史版本的平台兼容性；保留原始说明中的限制，不新增测试成功声明。', '']
    out += ['## 验证记录', '']
    if evidence:
        out += [f"提交：`{evidence['commit']}`；[必要测试 / Pages / 线上验证]({BASE}/actions/runs/{evidence['run_id']})。", '', f"构建：`{evidence['build_id']}`。真实 PNG、摄像头视频帧、Chromium / WebKit、离线及原地更新已通过；未执行 Android/iOS 真机测试。", '']
    else:
        out += ['原始测试结论保留如下，不将本轮文档整理冒充历史二进制的重新测试。Tag 与附件保持不变。', '']
    out += ['## 相关文档', '', f"[项目 README]({BASE}/blob/master/{project['doc']}) · [下载中心]({BASE}/blob/master/docs/RELEASES.md) · [发布规范]({BASE}/blob/master/docs/RELEASE_GUIDE.md)", '']
    if scanner or pid == 'qrcode-transfer-web':
        out += [f'[QRT/1 协议]({BASE}/blob/master/docs/qrcode-web-protocol.md) · [本轮交付报告]({BASE}/blob/master/docs/qrcode-web-reports/pwa-delivery.md)', '']
    original = original_body(rel.get('body') or '', scanner=scanner)
    if original:
        out += ['<details><summary>原始版本记录（历史功能与发布时验证，以上方更正为准）</summary>', '', '<!-- original-release:start -->', original, '<!-- original-release:end -->', '', '</details>', '']
    return title_for(rel, pid), '\n'.join(out)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--tag')
    parser.add_argument('--out', default='/tmp/learning-lab-release-notes')
    args = parser.parse_args()
    releases = all_releases()
    out = Path(args.out); out.mkdir(parents=True, exist_ok=True)
    audit = []
    for rel in releases:
        if rel['draft'] or (args.tag and rel['tag_name'] != args.tag):
            continue
        title, body = render(rel, releases)
        dest = out / (rel['tag_name'] + '.md'); dest.write_text(body)
        before = [(a['id'], a['name'], a['size'], a.get('digest')) for a in rel['assets']]
        if args.apply:
            subprocess.run(['gh', 'release', 'edit', rel['tag_name'], '--repo', REPO, '--title', title, '--notes-file', str(dest)], check=True)
            after = json.loads(gh('api', f"repos/{REPO}/releases/{rel['id']}"))
            assert before == [(a['id'], a['name'], a['size'], a.get('digest')) for a in after['assets']], 'Historical assets changed'
            assert after['tag_name'] == rel['tag_name'] and after['published_at'] == rel['published_at']
        audit.append({'tag': rel['tag_name'], 'title': title, 'applied': args.apply, 'assets_preserved': len(before), 'body_sha256': hashlib.sha256(body.encode()).hexdigest()})
    (out / 'audit.json').write_text(json.dumps(audit, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(audit, ensure_ascii=False, indent=2))

if __name__ == '__main__':
    main()

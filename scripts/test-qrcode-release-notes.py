#!/usr/bin/env python3
"""Offline regression of project-specific notes; no GitHub mutations."""
import copy
from pathlib import Path
import runpy

notes = runpy.run_path(str(Path(__file__).with_name('maintain-release-notes.py')))

def release(tag, names=()):
    return {'id': tag, 'tag_name': tag, 'body': '原始版本功能记录',
            'draft': False, 'prerelease': False, 'published_at': '2027-01-01T00:00:00Z',
            'html_url': 'https://example.invalid/releases/' + tag,
            'assets': [{'id': n, 'name': n, 'size': 123, 'browser_download_url': 'https://example.invalid/assets/' + n} for n in names]}

def check(name, value):
    assert value, name
    print('PASS ' + name)

mixed = release('v1.0.0', ['large-qrcode-transfer.exe', 'LargeQRCodeTransfer-1.0.0-arm64-mac.zip', 'LargeQRCodeTransfer-1.0.0-arm64.dmg', 'router-title-jump-1.0.0.vsix'])
router = release('router-title-jump-v1.1.0')
scanner = release('qrcode-multi-scanner-web-v1.2.2')
generator = release('qrcode-transfer-web-v1.1.0')
old_scanner = release('qrcode-multi-scanner-web-v1.0.0')
old_generator = release('v1.0.0-web')
releases = [mixed, router, scanner, generator, old_scanner, old_generator]
before = copy.deepcopy(releases)
title, body = notes['render'](mixed, releases)
check('mixed title retains both projects', 'Router Title Jump' in title and '历史混合发布' in title)
for name, platform in [('large-qrcode-transfer.exe', 'Windows x64'), ('LargeQRCodeTransfer-1.0.0-arm64-mac.zip', 'macOS (Apple Silicon)'), ('router-title-jump-1.0.0.vsix', 'VS Code')]:
    line = next(line for line in body.splitlines() if line.startswith('| ' + chr(96) + name))
    check('mixed actual asset platform ' + name, platform in line)
check('mixed projects have independent latest links', '[v1.1.0](' + router['html_url'] + ')' in body and '[v1.0.0](' + mixed['html_url'] + ')' in body)
for asset in mixed['assets']:
    check('download URL is supplied Asset URL ' + asset['name'], '](' + asset['browser_download_url'] + ')' in body)
mixed2 = {**mixed, 'name': title, 'body': body}
check('notes are idempotent', notes['render'](mixed2, [mixed2, *releases[1:]]) == (title, body))
check('generator recommends actual scanner release', '[接收端 v1.2.2](' + scanner['html_url'] + ')' in notes['render'](generator, releases)[1])
check('old scanner never claims QRT support', '不支持 QRT/1' in notes['render'](old_scanner, releases)[1] and '也没有新版的脱敏诊断' in notes['render'](old_scanner, releases)[1])
check('old generator never claims smart compression', '不支持后续 1.1.0 才引入的智能压缩' in notes['render'](old_generator, releases)[1])
check('original source records are unmodified', before == releases)

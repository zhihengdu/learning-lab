#!/usr/bin/env python3
"""Publish verified artifacts from this successful Pages run; resume safely.
Never rebuild, replace attachments, move tags, or dispatch a second workflow.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import runpy
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
REPO = 'zhihengdu/learning-lab'
NOTES = runpy.run_path(str(ROOT / 'scripts/maintain-release-notes.py'))

def run(*args, **kwargs):
    return subprocess.check_output(args, text=True, **kwargs).strip()

def api(endpoint):
    return json.loads(run('gh', 'api', endpoint))

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--project', choices=['qrcode-multi-scanner-web', 'qrcode-transfer-web'], required=True)
    p.add_argument('--run-id', required=True)
    p.add_argument('--commit', required=True)
    p.add_argument('--artifacts', required=True)
    args = p.parse_args()
    project = args.project
    version = json.loads((ROOT / project / 'package.json').read_text())['version']
    tag = project + '-v' + version
    ci = api(f'repos/{REPO}/actions/runs/{args.run_id}')
    assert ci['head_sha'] == args.commit and ci['head_branch'] == 'master'
    assert ci['path'] == '.github/workflows/deploy-pages.yml'
    jobs = api(f'repos/{REPO}/actions/runs/{args.run_id}/jobs?per_page=100')['jobs']
    for name in ['verify', 'deploy', 'online']:
        assert any(j['name'] == name and j['conclusion'] == 'success' for j in jobs), 'Required job not successful: ' + name
    artifact_root = Path(args.artifacts)
    directory = artifact_root / project
    manifest = json.loads((artifact_root / 'release-manifest.json').read_text())
    assert manifest['commit'] == args.commit
    for name, expected in manifest['projects'][project].items():
        assert hashlib.sha256((directory / name).read_bytes()).hexdigest() == expected
    names = sorted(manifest['projects'][project])
    assert 'SHA256SUMS.txt' in names and len(names) == 3
    # Verify the online metadata again before creating a public tag.
    from urllib.request import urlopen, Request
    import time
    scanner_url = 'https://zhihengdu.github.io/learning-lab/qrcode-multi-scanner-web/version.json?check=' + str(time.time_ns())
    with urlopen(Request(scanner_url, headers={'Cache-Control': 'no-cache'}), timeout=30) as r:
        online = json.load(r)
    assert online['commit'] == args.commit and online['buildId'] == manifest['scanner']['buildId']
    listed = run('git', 'ls-remote', '--tags', 'origin', 'refs/tags/' + tag, 'refs/tags/' + tag + '^{}')
    if listed:
        refs = [line.split()[0] for line in listed.splitlines()]
        assert args.commit in refs, 'Existing tag points to another commit'
    releases = NOTES['all_releases']()
    existing = next((r for r in releases if r['tag_name'] == tag), None)
    if not existing:
        subprocess.run(['gh', 'release', 'create', tag, '--repo', REPO, '--target', args.commit, '--draft', '--title', tag, '--notes', '验证完成，正在核对正式附件。'], check=True)
        existing = next(r for r in NOTES['all_releases']() if r['tag_name'] == tag and r['draft'])
    if existing['draft'] and existing['target_commitish'] != args.commit:
        assert not listed and not existing['assets'], 'Resume the original CI run for a populated draft'
        existing = json.loads(run('gh', 'api', '--method', 'PATCH', f"repos/{REPO}/releases/{existing['id']}",
                                  '-f', 'target_commitish=' + args.commit))
        assert existing['draft'] and existing['target_commitish'] == args.commit
    # Existing attachments must match exactly. Missing draft attachments may be
    # resumed; public versions are immutable and cannot gain replacement files.
    for asset in existing['assets']:
        assert asset['name'] in names, 'Unexpected existing attachment'
    with tempfile.TemporaryDirectory(prefix='qrcode-publish-') as tmp:
        dest = Path(tmp)
        for name in names:
            asset = next((a for a in existing['assets'] if a['name'] == name), None)
            if not asset:
                assert existing['draft'], 'Cannot mutate a published release attachment set'
                subprocess.run(['gh', 'release', 'upload', tag, str(directory / name), '--repo', REPO], check=True)
            subprocess.run(['gh', 'release', 'download', tag, '--repo', REPO, '--pattern', name, '--dir', str(dest)], check=True)
            assert hashlib.sha256((dest / name).read_bytes()).hexdigest() == manifest['projects'][project][name]
        # Downloaded HTML and ZIP are executed again before publication.
        if project == 'qrcode-multi-scanner-web':
            subprocess.run(['node', str(ROOT / 'scripts/verify-qrcode-pwa-release.mjs'), str(dest)], cwd=ROOT, check=True)
        # The by-tag endpoint only sees published releases. Drafts have a stable numeric ID.
        existing = api(f"repos/{REPO}/releases/{existing['id']}")
        assert existing['tag_name'] == tag and sorted(a['name'] for a in existing['assets']) == names
        if existing['body'] == '验证完成，正在核对正式附件。':
            existing['body'] = ''
        releases = [r for r in releases if r['tag_name'] != tag] + [existing]
        title, body = NOTES['render'](existing, releases, {'commit': args.commit, 'run_id': args.run_id, 'build_id': manifest['scanner']['buildId']})
        body_file = dest / 'release-notes.md'; body_file.write_text(body)
        subprocess.run(['gh', 'release', 'edit', tag, '--repo', REPO, '--title', title, '--notes-file', str(body_file), '--draft=false', '--latest=' + ('true' if project == 'qrcode-multi-scanner-web' else 'false')], check=True)
        public = api(f'repos/{REPO}/releases/tags/{tag}')
        assert not public['draft'] and not public['prerelease']
        refs = run('git', 'ls-remote', '--tags', 'origin', 'refs/tags/' + tag, 'refs/tags/' + tag + '^{}')
        assert args.commit in [line.split()[0] for line in refs.splitlines()]
        # GitHub can give a not-yet-tagged draft a temporary html_url.
        releases = [r for r in releases if r['tag_name'] != tag] + [public]
        title, body = NOTES['render'](public, releases, {'commit': args.commit, 'run_id': args.run_id, 'build_id': manifest['scanner']['buildId']})
        body_file.write_text(body)
        subprocess.run(['gh', 'release', 'edit', tag, '--repo', REPO, '--title', title, '--notes-file', str(body_file)], check=True)
        public_dir = dest / 'public-download'; public_dir.mkdir()
        subprocess.run(['gh', 'release', 'download', tag, '--repo', REPO, '--dir', str(public_dir)], check=True)
        assert sorted(f.name for f in public_dir.iterdir()) == names
        for name in names:
            assert hashlib.sha256((public_dir / name).read_bytes()).hexdigest() == manifest['projects'][project][name]
        if project == 'qrcode-multi-scanner-web':
            subprocess.run(['node', str(ROOT / 'scripts/verify-qrcode-pwa-release.mjs'), str(public_dir)], cwd=ROOT, check=True)
    print(f'Published {tag} from run {args.run_id} at {args.commit}')

if __name__ == '__main__':
    main()

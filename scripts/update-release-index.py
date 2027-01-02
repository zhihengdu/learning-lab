#!/usr/bin/env python3
"""Update README.md project tables and docs/RELEASES.md from GitHub Releases.

Uses only the Python standard library and the already-installed `gh` CLI
(or a pre-fetched JSON file supplied with --releases-json). Never uploads,
deletes, or modifies remote Releases.

Usage:
    python3 scripts/update-release-index.py
    python3 scripts/update-release-index.py --releases-json releases.json
    python3 scripts/update-release-index.py --check   # exit 1 if files are stale
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
CONFIG_PATH = REPO_ROOT / "docs" / "release-projects.json"
README_PATH = REPO_ROOT / "README.md"
RELEASES_DOC_PATH = REPO_ROOT / "docs" / "RELEASES.md"

LATEST_START = "<!-- AUTO:LATEST:START -->"
LATEST_END = "<!-- AUTO:LATEST:END -->"
PROJECTS_START = "<!-- AUTO:PROJECTS:START -->"
PROJECTS_END = "<!-- AUTO:PROJECTS:END -->"

SEMVER_RE = re.compile(r"^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$")
TAG_VERSION_RE = re.compile(r"v(\d+\.\d+\.\d+)")


def load_config(path: Path) -> dict:
    with path.open(encoding="utf-8") as f:
        return json.load(f)


def fetch_releases() -> list:
    """Fetch ALL releases (and assets) through gh CLI with pagination."""
    cmd = [
        "gh",
        "api",
        "--paginate",
        "--slurp",
        f"repos/{load_config(CONFIG_PATH)['repository']}/releases?per_page=100",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        sys.stderr.write(proc.stderr)
        sys.exit(f"gh api failed with exit code {proc.returncode}")
    data = json.loads(proc.stdout)
    releases = []
    for page in data:
        if isinstance(page, list):
            releases.extend(page)
        else:
            releases.append(page)
    return releases


def load_releases(path: str | None) -> list:
    if path:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict):
            data = [data]
        if data and isinstance(data[0], list):
            return [r for page in data for r in page]
        return data
    return fetch_releases()


def parse_version(value: str):
    m = SEMVER_RE.match(value.strip())
    if not m:
        return None
    return tuple(int(x) for x in m.groups())


def asset_meta(cfg: dict, project_id: str, tag: str, asset: dict, is_mixed: bool):
    overrides = cfg.get("release_overrides", {})
    ov = overrides.get(tag, {})
    if is_mixed:
        ov = ov.get("projects", {}).get(project_id, {})
    meta = ov.get("assets", {}).get(asset["name"], {})
    platform = meta.get("platform")
    purpose = meta.get("purpose")
    label = meta.get("label")
    if not platform or not purpose:
        inferred = infer_asset_meta(asset["name"])
        platform = platform or inferred[0]
        purpose = purpose or inferred[1]
        label = label or inferred[2]
    return platform, purpose, label or "下载"


def infer_asset_meta(name: str):
    lower = name.lower()
    if lower == "sha256sums.txt":
        return "通用", "SHA-256 校验文件", "校验文件"
    if lower.endswith(".apk"):
        return "Android", "Android 安装包", "APK"
    if lower.endswith(".vsix"):
        return "VS Code", "VS Code 扩展安装包", "VSIX"
    if lower.endswith(".dmg"):
        return "macOS", "DMG 安装包", "DMG"
    if lower.endswith(".exe"):
        return "Windows", "Windows 可执行文件", "EXE"
    if lower.endswith(".html"):
        return "Web", "单文件网页", "HTML"
    if lower.endswith("-pwa.zip"):
        return "Web/PWA", "自部署静态网站，手机请直接打开在线入口", "PWA ZIP"
    if lower.endswith(".zip"):
        return "通用", "ZIP 压缩包", "ZIP"
    return "通用", "发布产物", "下载"


def is_checksum_asset(name: str) -> bool:
    return name.lower().startswith("sha256")


def project_for_tag(cfg: dict, tag: str):
    """Map a non-mixed release tag to a project directory id."""
    projects = cfg["projects"]
    # Explicit release enumeration wins.
    for pid, p in projects.items():
        for rel in p.get("releases", []):
            if rel["tag"] == tag:
                return pid
    # Longest project-directory prefix match: `<dir>-vX.Y.Z`.
    for pid in sorted(projects, key=len, reverse=True):
        if tag.startswith(f"{pid}-v"):
            return pid
    # Legacy global `vX.Y.Z` tags are resolved through release_overrides only.
    return None


def version_of(cfg: dict, tag: str, project_id: str = None):
    overrides = cfg.get("release_overrides", {})
    ov = overrides.get(tag, {})
    if ov.get("mixed") and project_id:
        v = ov.get("projects", {}).get(project_id, {}).get("version")
        if v:
            return v
    for pid, p in cfg["projects"].items():
        for rel in p.get("releases", []):
            if rel["tag"] == tag and rel.get("version"):
                return rel["version"]
    m = TAG_VERSION_RE.search(tag)
    return m.group(1) if m else tag


def collect_entries(cfg: dict, releases: list):
    """Return per-project release entries with attached assets."""
    overrides = cfg.get("release_overrides", {})
    entries = {pid: {} for pid in cfg["projects"]}
    warnings = []

    for rel in sorted(releases, key=lambda r: (r.get("published_at") or "", r["id"]), reverse=True):
        if rel.get("draft"):
            continue  # only published releases are indexed
        tag = rel["tag_name"]
        ov = overrides.get(tag)
        if ov and ov.get("mixed"):
            for pid, blk in ov.get("projects", {}).items():
                if pid not in entries:
                    warnings.append(f"mixed release tag {tag} maps to unknown project {pid}")
                    continue
                by_name = {a["name"]: a for a in rel.get("assets", [])}
                assets = []
                for name in blk.get("assets", {}):
                    if name in by_name:
                        assets.append(by_name[name])
                    else:
                        warnings.append(f"asset {name} not found in release {tag}")
                # Any asset not explicitly mapped still belongs to this release;
                # attach leftovers to the first project prefix match.
                mapped = {a["name"] for a in assets}
                entries[pid][tag] = {
                    "tag": tag,
                    "version": blk.get("version") or version_of(cfg, tag, pid),
                    "published_at": rel.get("published_at"),
                    "prerelease": bool(rel.get("prerelease")),
                    "html_url": rel["html_url"],
                    "assets": assets,
                    "mixed": True,
                    "mixed_unmapped": [a for a in rel.get("assets", []) if a["name"] not in mapped],
                }
            continue

        pid = (ov or {}).get("project") or project_for_tag(cfg, tag)
        if not pid or pid not in entries:
            warnings.append(f"release {tag} could not be mapped to a project; skipped")
            continue
        entries[pid][tag] = {
            "tag": tag,
            "version": version_of(cfg, tag, pid),
            "published_at": rel.get("published_at"),
            "prerelease": bool(rel.get("prerelease")),
            "html_url": rel["html_url"],
            "assets": list(rel.get("assets", [])),
            "mixed": False,
        }
    return entries, warnings


def sort_entries(entries: list) -> list:
    def key(e):
        v = parse_version(e["version"])
        return (1 if v else 0, v or (0, 0, 0), e.get("published_at") or "", e["tag"])
    return sorted(entries, key=key, reverse=True)


def latest_versions(entries: list):
    stable = [e for e in entries if not e["prerelease"] and parse_version(e["version"])]
    pre = [e for e in entries if e["prerelease"] and parse_version(e["version"])]
    def top(lst):
        return sort_entries(lst)[0] if lst else None
    return top(stable), top(pre)


def ordered_assets(entry):
    # Put installable builds ahead of debug variants and checksums.
    return sorted(entry["assets"], key=lambda a: (
        is_checksum_asset(a["name"]), a["name"].endswith("-debug.apk"),
        not a["name"].endswith(".html"),
    ))


def render_qr_pair(cfg, entries):
    lines = ["| 用途 | 在线使用 | 最新稳定版 | 离线文件与校验 |", "|---|---|---|---|"]
    for pid, role, action in [
        ("qrcode-transfer-web", "发送端", "生成二维码"),
        ("qrcode-multi-scanner-web", "接收端", "扫码或安装 PWA"),
    ]:
        stable, _ = latest_versions(list(entries.get(pid, {}).values()))
        online = cfg["projects"][pid]["online_url"]
        version, links = "暂无", []
        if stable:
            version = f"[v{stable['version']}]({stable['html_url']})"
            for asset in ordered_assets(stable):
                name = asset["name"]
                label = "SHA256" if is_checksum_asset(name) else asset_meta(cfg, pid, stable["tag"], asset, False)[2]
                links.append(f"[{label}]({asset['browser_download_url']})")
        lines.append(f"| **{role}** | [{action}]({online}) | {version} | {' · '.join(links) or '—'} |")
    return "\n".join(lines)


def render_download_links(cfg, pid, entry, limit=None):
    links = []
    for asset in ordered_assets(entry):
        if is_checksum_asset(asset["name"]):
            continue
        _, _, label = asset_meta(cfg, pid, entry["tag"], asset, entry["mixed"])
        links.append(f"[{label}]({asset['browser_download_url']})")
        if limit and len(links) >= limit:
            break
    return " ".join(links)


def render_readme_block(cfg: dict, entries: dict) -> str:
    lines = []
    for cat in cfg["categories"]:
        lines.append(f"### {cat['title']}")
        lines.append("")
        lines.append("| 项目名称 | 功能简介 | 支持平台 | 最新版本 | 下载 | 文档 |")
        lines.append("|---|---|---|---|---|---|")
        for pid in cat["projects"]:
            p = cfg["projects"][pid]
            proj_entries = list(entries.get(pid, {}).values())
            stable, pre = latest_versions(proj_entries)
            latest = stable or pre
            if latest:
                tag_label = f"v{latest['version']}"
                if latest["prerelease"]:
                    tag_label += "（预发布）"
                if latest["mixed"]:
                    tag_label += "（历史混合发布）"
                version_cell = f"[{tag_label}]({latest['html_url']})"
                download_cell = render_download_links(cfg, pid, latest) or f"[Release]({latest['html_url']})"
            else:
                version_cell = "—"
                download_cell = f"[源码]({pid}/)"
            doc = p.get("doc", pid + "/")
            doc_cell = f"[文档]({doc})"
            lines.append(
                f"| [{p['name']}]({pid}/) | {p['description']} | {p['platforms']} | "
                f"{version_cell} | {download_cell} | {doc_cell} |"
            )
        lines.append("")
    return "\n".join(lines).rstrip()


def render_latest_block(cfg: dict, entries: dict) -> str:
    rows = []
    for pid, p in cfg["projects"].items():
        proj_entries = list(entries.get(pid, {}).values())
        stable, pre = latest_versions(proj_entries)
        for e in (x for x in (stable, pre) if x):
            links = render_download_links(cfg, pid, e) or "(仅源码)"
            rows.append((e.get("published_at") or "", f"[{p['name']}](docs/RELEASES.md#{pid})", e["version"], e["prerelease"], e["html_url"], links))
    rows.sort(reverse=True)
    lines = [
        "| 项目 | 版本 | 类型 | 发布日期 | 下载 |",
        "|---|---|---|---|---|",
    ]
    for published, name, version, pre, url, links in rows:
        kind = "预发布" if pre else "稳定版"
        lines.append(f"| {name} | [v{version}]({url}) | {kind} | {(published or '')[:10]} | {links} |")
    return "\n".join(lines)


def render_releases_doc(cfg: dict, entries: dict) -> str:
    repo = cfg["repository"]
    branch = cfg.get("default_branch", "master")
    out = []
    out.append("# 版本下载中心")
    out.append("")
    out.append("本页根据 GitHub Releases 自动生成。")
    out.append("发布新版本后执行 `python3 scripts/update-release-index.py` 刷新本文件与根目录 README。")
    out.append("GitHub 自动生成的 Source code (zip) / (tar.gz) 不属于业务产物，未列入下表。")
    out.append("")
    out.extend(["## 二维码传输配套下载", "", render_qr_pair(cfg, entries), "",
                "手机从在线接收端安装。发送端 ZIP 内含 HTML，接收端 PWA ZIP 用于自部署。原生 Android APK 仅支持旧协议。", "",
                "## 已发布项目"])
    out.append("")
    for pid, p in cfg["projects"].items():
        proj_entries = list(entries.get(pid, {}).values())
        stable, pre = latest_versions(proj_entries)
        if stable or pre:
            latest = stable or pre
            state = "稳定版" if stable else "预发布"
            out.append(f"- [{p['name']}](#{pid.lower()}) — 最新{state} v{latest['version']}（共 {len(proj_entries)} 个版本）")
    out.append("")

    for pid, p in cfg["projects"].items():
        proj_entries = sort_entries(list(entries.get(pid, {}).values()))
        stable, pre = latest_versions(proj_entries)
        out.append(f"## {pid}")
        out.append("")
        out.append(f"**{p['name']}** — {p['description']}")
        out.append("")
        out.append(f"- 支持平台：{p['platforms']}")
        if p.get("online_url"):
            out.append(f"- [在线使用]({p['online_url']})")
        if p.get("compatibility"):
            out.append(f"- 兼容限制：{p['compatibility']}")
        if stable:
            out.append(f"- 最新稳定版本：[v{stable['version']}]({stable['html_url']})（发布于 {(stable.get('published_at') or '')[:10]}）")
        else:
            out.append("- 最新稳定版本：暂无")
        if pre:
            out.append(f"- 最新预发布版本：[v{pre['version']}]({pre['html_url']})（发布于 {(pre.get('published_at') or '')[:10]}）")
        else:
            out.append("- 最新预发布版本：无")
        out.append(f"- 文档：[{p['doc']}](../{p['doc']})")
        out.append("")

        if not proj_entries:
            out.append("该项目尚未发布 Release，请从子项目目录获取源码与构建说明。")
            out.append("")
            continue

        out.append("### 发布产物")
        out.append("")
        out.append("| 版本 | 发布日期 | 文件 | 平台或用途 | 下载 |")
        out.append("|---|---|---|---|---|")
        for e in proj_entries:
            date = (e.get("published_at") or "")[:10]
            ver = f"v{e['version']}"
            if e["prerelease"]:
                ver += "（预发布）"
            if stable and not e["mixed"] and not e["prerelease"] and e["tag"] != stable["tag"]:
                ver += "（历史版）"
            if e["mixed"]:
                ver += "（历史混合发布）"
            ver_cell = f"[{ver}]({e['html_url']})"
            if not e["assets"]:
                out.append(f"| {ver_cell} | {date} | — | 无附件 | [Release 详情]({e['html_url']}) |")
                continue
            for asset in ordered_assets(e):
                platform, purpose, label = asset_meta(cfg, pid, e["tag"], asset, e["mixed"])
                name = asset["name"]
                size_bytes = asset.get("size", 0)
                if size_bytes >= 1024 * 1024:
                    size_text = f"{size_bytes / 1024 / 1024:.1f} MB"
                elif size_bytes >= 1024:
                    size_text = f"{size_bytes / 1024:.0f} KB"
                else:
                    size_text = f"{size_bytes} B"
                out.append(
                    f"| {ver_cell} | {date} | `{name}`（{size_text}） | {platform} · {purpose} | "
                    f"[{label}]({asset['browser_download_url']}) |"
                )
        out.append("")

        out.append("### 历史版本")
        out.append("")
        for e in proj_entries:
            extras = []
            if e["mixed"]:
                extras.append("历史混合发布，原始 Tag、附件与下载地址保持不变")
            if e["prerelease"]:
                extras.append("预发布")
            suffix = f"（{'；'.join(extras)}）" if extras else ""
            out.append(f"- [v{e['version']}]({e['html_url']}) — Tag `{e['tag']}`{suffix}")
        out.append("")
        out.append(f"历史 Release 列表：[全部 Release](https://github.com/{repo}/releases) · [本项目的 Tags](https://github.com/{repo}/tags)")
        out.append("")

    unreleased = cfg.get("unreleased_tags", {})
    if unreleased:
        out.append("## 历史 Tag（无对应 Release）")
        out.append("")
        out.append("以下 Tag 存在于仓库中但没有对应的 Release，仅作历史记录，不提供下载：")
        out.append("")
        for tag, meta in sorted(unreleased.items()):
            out.append(f"- `{tag}` — {meta['note']}")
        out.append("")
    return "\n".join(out).rstrip() + "\n"


def replace_region(text: str, start: str, end: str, content: str) -> str:
    pattern = re.compile(re.escape(start) + r".*?" + re.escape(end), re.S)
    if not pattern.search(text):
        raise SystemExit(f"README markers not found: {start} ... {end}")
    replacement = f"{start}\n{content}\n{end}"
    return pattern.sub(lambda _: replacement, text, count=1)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", default=str(CONFIG_PATH))
    parser.add_argument("--releases-json", help="pre-fetched GitHub releases JSON (skips gh CLI)")
    parser.add_argument("--readme", default=str(README_PATH))
    parser.add_argument("--out", default=str(RELEASES_DOC_PATH))
    parser.add_argument("--check", action="store_true", help="do not write; exit 1 if files are stale")
    args = parser.parse_args()

    cfg = load_config(Path(args.config))
    releases = load_releases(args.releases_json)
    entries, warnings = collect_entries(cfg, releases)
    for w in warnings:
        sys.stderr.write(f"warning: {w}\n")

    readme_path = Path(args.readme)
    readme = readme_path.read_text(encoding="utf-8")
    new_readme = replace_region(readme, LATEST_START, LATEST_END, render_latest_block(cfg, entries))
    new_readme = replace_region(new_readme, PROJECTS_START, PROJECTS_END, render_readme_block(cfg, entries))
    new_readme = replace_region(new_readme, "<!-- AUTO:QR:START -->", "<!-- AUTO:QR:END -->",
                                render_qr_pair(cfg, entries))
    new_doc = render_releases_doc(cfg, entries)

    out_path = Path(args.out)
    stale = []
    if new_readme != readme:
        stale.append(str(readme_path))
    if not out_path.exists() or out_path.read_text(encoding="utf-8") != new_doc:
        stale.append(str(out_path))

    if args.check:
        if stale:
            sys.stderr.write("stale files: " + ", ".join(stale) + "\n")
            return 1
        print("index is up to date")
        return 0

    if new_readme != readme:
        readme_path.write_text(new_readme, encoding="utf-8")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(new_doc, encoding="utf-8")
    print(f"updated {readme_path.name} and {out_path.relative_to(REPO_ROOT)} ({sum(len(v) for v in entries.values())} release entries)")
    return 0


if __name__ == "__main__":
    sys.exit(main())

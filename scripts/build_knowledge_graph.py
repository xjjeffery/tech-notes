"""Generate the homepage graph from docs; --serve previews with automatic updates."""

import argparse
import json
import os
import posixpath
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.parse import unquote, urlsplit

try:
    import tomllib
except ImportError:  # Python < 3.11; zensical already depends on tomli there.
    import tomli as tomllib

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
OUTPUT = DOCS / "assets/data/knowledge-graph.json"
ROOT_ID = "index.md"
CONFIG = ROOT / "zensical.toml"
DEFAULT_TITLE = "知识库"  # 读不到 site_name 时使用


def markdown_files(docs):
    return sorted(path for path in docs.rglob("*.md")
                  if path.relative_to(docs).parts[0] != "assets"
                  and not any(part.startswith(".") for part in path.relative_to(docs).parts))


def site_name(config):
    try:
        with open(config, "rb") as handle:
            name = tomllib.load(handle).get("project", {}).get("site_name")
    except FileNotFoundError:
        return DEFAULT_TITLE
    return str(name or "").strip() or DEFAULT_TITLE


def directory_title(path):
    return re.sub(r"^\d+[-_ ]*", "", path.stem).replace("-", " ").replace("_", " ")


def group_for(path):
    # Qualify groups by their full prefix: linux/basic and cpp/basic stay separate.
    return "/".join(path.parent.parts[:2]) if path.parent.parts else "notes"


def build_graph(docs=DOCS):
    docs = Path(docs)
    # The center node: every top-level page and directory hangs off it,
    # whether or not docs/index.md exists.
    nodes = {ROOT_ID: {"id": ROOT_ID, "title": site_name(docs.parent / CONFIG.name), "url": "./",
                       "group": "root", "kind": "section",
                       "summary": "", "empty": False, "root": True}}
    sources = {}
    for path in markdown_files(docs):
        relative = path.relative_to(docs)
        node_id = relative.as_posix()
        if node_id == ROOT_ID:
            # Homepage links are navigation, so they are not parsed as references.
            continue
        source = path.read_text(encoding="utf-8").replace("\r\n", "\n")
        source = re.sub(r"\A---\n.*?\n---\n", "", source, flags=re.S)
        source = re.sub(r"^(`{3,}|~{3,}).*?^\1[^\n]*$", "", source, flags=re.M | re.S)
        heading = re.search(r"^#\s+(.+)$", source, re.M)
        is_section = path.name == "index.md"
        fallback = relative.parent.name if is_section else relative.stem
        title = heading[1].strip().strip("`") if heading else directory_title(Path(fallback))
        body = source[heading.end():] if heading else source
        body = re.sub(r"<[^>]*>|!\[[^\]]*\]\([^)]*\)", "", body)
        body = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", body)
        text = re.sub(r"\s+", " ", re.sub(r"[#*`>|\[\]]", "", body)).strip()
        nodes[node_id] = {"id": node_id, "title": title,
                          "url": node_id[:-8] if is_section else node_id[:-3] + "/",
                          "group": group_for(relative),
                          "kind": "section" if is_section else "article",
                          "summary": text[:140] + ("…" if len(text) > 140 else ""),
                          "empty": not bool(text)}
        sources[node_id] = source

        # Missing index.md files still form directory nodes, without broken page URLs.
        parent = relative.parent
        while parent.parts:
            directory_id = (parent / "index.md").as_posix()
            if directory_id not in nodes:
                nodes[directory_id] = {
                    "id": directory_id, "title": directory_title(parent), "url": None,
                    "group": group_for(parent / "index.md"), "kind": "section",
                    "summary": "按目录自动整理的知识分类，可通过相邻知识点继续阅读。",
                    "empty": False, "virtual": True,
                }
            parent = parent.parent

    links = {}
    for node in nodes.values():
        parent = (Path(node["id"]).parent / "index.md").as_posix()
        if parent == node["id"]:
            parent = (Path(node["id"]).parent.parent / "index.md").as_posix()
        if parent in nodes and parent != node["id"]:
            links.setdefault(tuple(sorted((node["id"], parent))), {
                "source": parent, "target": node["id"], "kind": "directory"})
        for href in re.findall(r"(?<!!)\[[^\]]*\]\(([^\s)]+)(?:\s+[^)]*)?\)", sources.get(node["id"], "")):
            parsed = urlsplit(href.strip("<>"))
            if parsed.scheme or parsed.netloc or not parsed.path:
                continue
            target = posixpath.normpath(posixpath.join(posixpath.dirname(node["id"]), unquote(parsed.path)))
            if not target.endswith(".md"):
                target = posixpath.join(target, "index.md")
            # "Back to home" links would wire deep pages straight to the center.
            if target in nodes and target not in (node["id"], ROOT_ID):
                links[tuple(sorted((node["id"], target)))] = {
                    "source": node["id"], "target": target, "kind": "reference"}
    return {"nodes": sorted(nodes.values(), key=lambda node: node["id"]),
            "links": sorted(links.values(), key=lambda link: (link["source"], link["target"]))}


def write_graph(docs=DOCS, output=OUTPUT):
    graph = build_graph(docs)
    text = json.dumps(graph, ensure_ascii=False, indent=2) + "\n"
    output = Path(output)
    if output.exists() and output.read_text(encoding="utf-8") == text:
        return False
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=output.parent,
                                         prefix=".knowledge-graph-", suffix=".tmp", delete=False) as handle:
            temporary = Path(handle.name)
            handle.write(text)
        os.replace(temporary, output)
    finally:
        if temporary is not None and temporary.exists():
            temporary.unlink()
    print(f"Knowledge graph: {len(graph['nodes'])} nodes, {len(graph['links'])} links", flush=True)
    return True


def source_snapshot(docs=DOCS):
    docs = Path(docs)
    config = docs.parent / CONFIG.name
    paths = markdown_files(docs) + ([config] if config.exists() else [])
    return tuple((path.relative_to(docs.parent).as_posix(), path.stat().st_mtime_ns, path.stat().st_size)
                 for path in paths)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--watch", action="store_true", help="watch Markdown and zensical.toml changes")
    mode.add_argument("--serve", action="store_true", help="watch Markdown and run zensical serve")
    parser.add_argument("--dev-addr", metavar="IP:PORT", help="preview address for --serve")
    args = parser.parse_args()
    if args.dev_addr and not args.serve:
        parser.error("--dev-addr requires --serve")
    previous = source_snapshot()
    write_graph()
    if not (args.watch or args.serve):
        return 0
    server = None
    try:
        if args.serve:
            command = [sys.executable, "-m", "zensical", "serve"]
            if args.dev_addr:
                command.extend(["--dev-addr", args.dev_addr])
            server = subprocess.Popen(command, cwd=ROOT)
        print("Watching docs/**/*.md for graph updates…", flush=True)
        while server is None or server.poll() is None:
            time.sleep(.75)
            try:
                snapshot = source_snapshot()
                if snapshot != previous:
                    write_graph()
                    previous = snapshot
            except (OSError, UnicodeError, tomllib.TOMLDecodeError) as error:
                print(f"Graph update deferred: {error}", file=sys.stderr, flush=True)
        return server.returncode
    except KeyboardInterrupt:
        return 0
    finally:
        if server is not None and server.poll() is None:
            server.terminate()
            try:
                server.wait(timeout=5)
            except subprocess.TimeoutExpired:
                server.kill()
                server.wait()


if __name__ == "__main__":
    raise SystemExit(main())
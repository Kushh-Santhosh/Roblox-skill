#!/usr/bin/env python3
"""Integrity, schema, link, privacy & media validator for blox-story-director (stdlib Python 3)."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

from plan_validate import check_timeline_rules, load_schemas, validate_node

ROOT = Path(__file__).resolve().parent.parent
MD_LINK_RE = re.compile(r"\[[^\]]+\]\(([^)]+)\)")
JSON_BLOCK_RE = re.compile(r"```json\s*\n(.*?)\n```", re.DOTALL)
FENCE_RE = re.compile(r"```.*?```", re.DOTALL)

EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
KEY_RE = re.compile(
    r"(?:nvapi-[A-Za-z0-9_-]{10,}|sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z\-_]{25,}|_\|WARNING:-DO-NOT-SHARE-THIS)"
)
FORBIDDEN_EXTS = {
    ".mp4", ".mov", ".mkv", ".avi", ".webm", ".mp3", ".m4a", ".wav",
    ".blend", ".glb", ".gltf", ".hdr", ".exr", ".fbx", ".fig", ".psd", ".zip", ".skill",
}
REQUIRED_REFS = [
    "viral-patterns.md", "style-profiles.md", "story-and-hook.md", "directing-camera.md",
    "characters-and-faces.md", "physics-and-animation.md", "visual-quality-layer.md",
    "voice-and-sound.md", "captions.md", "long-form.md", "reference-analysis.md",
    "rules.md", "troubleshooting.md",
]


def check_skill_md(errors: list[str]) -> None:
    p = ROOT / "SKILL.md"
    if not p.exists():
        errors.append("Missing SKILL.md")
        return
    txt = p.read_text(encoding="utf-8")
    lines = txt.splitlines()
    if len(lines) >= 500:
        errors.append(f"SKILL.md has {len(lines)} lines (must be < 500)")
    if not txt.startswith("---\n"):
        errors.append("SKILL.md missing YAML frontmatter")
        return
    end = txt.find("\n---\n", 4)
    if end == -1:
        errors.append("SKILL.md YAML frontmatter not closed")
        return
    fm = txt[4:end]
    if "name: blox-story-director" not in fm:
        errors.append("SKILL.md frontmatter missing 'name: blox-story-director'")
    if "description:" not in fm:
        errors.append("SKILL.md frontmatter missing 'description:'")


def check_required_files(errors: list[str]) -> None:
    for r in REQUIRED_REFS:
        if not (ROOT / "references" / r).exists():
            errors.append(f"Missing required reference: references/{r}")
    for rel in ("AGENTS.md", "DECISIONS.md", "config.example.json", "vendor/SOURCES.md", "templates/plan.schema.json"):
        if not (ROOT / rel).exists():
            errors.append(f"Missing required file: {rel}")


def check_schemas(errors: list[str]) -> dict[str, dict[str, Any]]:
    schemas = load_schemas()
    for name, data in schemas.items():
        if data.get("$schema") != "https://json-schema.org/draft/2020-12/schema":
            errors.append(f"Schema {name}: expected Draft 2020-12")
    return schemas


def check_examples(schemas: dict[str, dict[str, Any]], errors: list[str], warnings: list[str]) -> int:
    count = 0
    for md in sorted((ROOT / "examples").glob("*.md")):
        text = md.read_text(encoding="utf-8")
        for idx, blk in enumerate(JSON_BLOCK_RE.findall(text), 1):
            try:
                obj = json.loads(blk)
            except json.JSONDecodeError as exc:
                errors.append(f"{md.relative_to(ROOT)} block #{idx}: invalid JSON ({exc})")
                continue
            if obj.get("schemaVersion") == "1.0.0":
                count += 1
                validate_node(obj, schemas["timeline.schema.json"], schemas, f"{md.name}#{idx}", errors)
                check_timeline_rules(obj, f"{md.name}#{idx}", errors, warnings)
    return count


def check_markdown_links(errors: list[str]) -> int:
    count = 0
    for md in sorted(ROOT.rglob("*.md")):
        text = FENCE_RE.sub("", md.read_text(encoding="utf-8"))
        for m in MD_LINK_RE.finditer(text):
            target = m.group(1).strip()
            if target.startswith(("http://", "https://", "mailto:", "#")):
                continue
            tpath = target.split("#", 1)[0]
            if not tpath:
                continue
            count += 1
            if not (md.parent / tpath).resolve().exists():
                errors.append(f"Broken link in {md.relative_to(ROOT)}: {target}")
    return count


def check_privacy_and_media(errors: list[str]) -> None:
    text_exts = {".md", ".json", ".py", ".sh", ".yaml", ".yml", ".txt", ".ts", ".js", ".mjs"}
    for p in sorted(ROOT.rglob("*")):
        if not p.is_file() or "__pycache__" in p.parts:
            continue
        rel = p.relative_to(ROOT)
        if p.suffix.lower() in FORBIDDEN_EXTS:
            errors.append(f"Forbidden media/binary file inside skill: {rel}")
            continue
        if p.suffix.lower() in text_exts:
            txt = p.read_text(encoding="utf-8", errors="replace")
            unix_home = "/U" + "sers/"
            win_home = "C:\\" + "Users\\"
            if unix_home in txt or win_home in txt:
                errors.append(f"Personal home path found in {rel}")
            if EMAIL_RE.search(txt):
                errors.append(f"Email address found in {rel}")
            if KEY_RE.search(txt):
                errors.append(f"Potential API key/cookie found in {rel}")


def main() -> int:
    errors: list[str] = []
    warnings: list[str] = []
    check_skill_md(errors)
    check_required_files(errors)
    schemas = check_schemas(errors)
    tl_count = check_examples(schemas, errors, warnings)
    link_count = check_markdown_links(errors)
    check_privacy_and_media(errors)

    for w in warnings:
        print(f"WARN: {w}")
    for e in errors:
        print(f"ERROR: {e}")

    print(
        f"Summary: schemas={len(schemas)}, example_timelines={tl_count}, "
        f"links_checked={link_count}, errors={len(errors)}, warnings={len(warnings)}"
    )
    if errors:
        print("VERDICT: FAIL")
        return 1
    print("VERDICT: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

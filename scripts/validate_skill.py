#!/usr/bin/env python3
"""Automated integrity validator for the Roblox Editing Intelligence Skill.

Checks:
1. All 4 JSON schemas in schemas/ parse cleanly and declare Draft 2020-12.
2. Embedded JSON timelines in examples/ and validation/ (with schemaVersion == "1.0.0")
   strictly validate against timeline/shot/animation/edit_decision schemas,
   including monotonic shot timing, bounds checks, and editing-rule sanity checks
   (no music_cue in sfx_only, no consecutive identical pop subtypes, >=0.18s SFX spacing).
3. Every relative Markdown link [text](target) across all .md files resolves on disk.
4. Privacy & copyright scan across all newly tracked/untracked text files:
   zero /Users/ paths, C:\\Users\\ paths, emails, API keys, or newly added raw media.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
SCHEMAS_DIR = ROOT / "schemas"
MD_LINK_RE = re.compile(r"\[[^\]]+\]\(([^)]+)\)")
JSON_BLOCK_RE = re.compile(r"```json\s*\n(.*?)\n```", re.DOTALL)
FENCE_RE = re.compile(r"```.*?```", re.DOTALL)

EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
KEY_RE = re.compile(
    r"(?:sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z\-_]{25,})"
)
FORBIDDEN_EXTS = {".mp4", ".mov", ".mkv", ".avi", ".webm", ".mp3", ".m4a", ".wav", ".blend", ".glb", ".gltf", ".fig", ".psd", ".zip"}
PRESERVED_MEDIA_PREFIXES = ("extra-sounds/", "blocky-3d-story-video.skill")


def load_schemas() -> dict[str, dict[str, Any]]:
    names = ["shot.schema.json", "animation.schema.json", "edit_decision.schema.json", "timeline.schema.json"]
    schemas: dict[str, dict[str, Any]] = {}
    for name in names:
        p = SCHEMAS_DIR / name
        if not p.exists():
            raise FileNotFoundError(f"Missing schema: {p}")
        data = json.loads(p.read_text(encoding="utf-8"))
        if data.get("$schema") != "https://json-schema.org/draft/2020-12/schema":
            raise ValueError(f"{name}: expected Draft 2020-12 $schema")
        schemas[name] = data
    return schemas


def validate_node(
    value: Any,
    schema: dict[str, Any],
    all_schemas: dict[str, dict[str, Any]],
    path: str,
    errors: list[str],
) -> None:
    if "$ref" in schema:
        ref = schema["$ref"].lstrip("./")
        if ref in all_schemas:
            validate_node(value, all_schemas[ref], all_schemas, path, errors)
            return
        errors.append(f"{path}: unresolved $ref {schema['$ref']}")
        return

    if "const" in schema and value != schema["const"]:
        errors.append(f"{path}: expected const {schema['const']!r}, got {value!r}")
        return

    if "enum" in schema and value not in schema["enum"]:
        errors.append(f"{path}: {value!r} not in enum {schema['enum']}")
        return

    expected_type = schema.get("type")
    if expected_type == "object":
        if not isinstance(value, dict):
            errors.append(f"{path}: expected object, got {type(value).__name__}")
            return
        for req in schema.get("required", []):
            if req not in value:
                errors.append(f"{path}: missing required key {req!r}")
        props = schema.get("properties", {})
        addl = schema.get("additionalProperties", True)
        for k, v in value.items():
            if k in props:
                validate_node(v, props[k], all_schemas, f"{path}.{k}", errors)
            elif addl is False:
                errors.append(f"{path}: unexpected additional property {k!r}")
            elif isinstance(addl, dict):
                validate_node(v, addl, all_schemas, f"{path}.{k}", errors)
    elif expected_type == "array":
        if not isinstance(value, list):
            errors.append(f"{path}: expected array, got {type(value).__name__}")
            return
        if "minItems" in schema and len(value) < schema["minItems"]:
            errors.append(f"{path}: expected >= {schema['minItems']} items, got {len(value)}")
        item_schema = schema.get("items")
        if item_schema:
            for idx, item in enumerate(value):
                validate_node(item, item_schema, all_schemas, f"{path}[{idx}]", errors)
    elif expected_type == "string":
        if not isinstance(value, str):
            errors.append(f"{path}: expected string, got {type(value).__name__}")
            return
        if "minLength" in schema and len(value) < schema["minLength"]:
            errors.append(f"{path}: string length {len(value)} < {schema['minLength']}")
        if "pattern" in schema and not re.match(schema["pattern"], value):
            errors.append(f"{path}: {value!r} does not match pattern {schema['pattern']!r}")
    elif expected_type == "integer":
        if isinstance(value, bool) or not isinstance(value, int):
            errors.append(f"{path}: expected integer, got {type(value).__name__}")
            return
        if "minimum" in schema and value < schema["minimum"]:
            errors.append(f"{path}: {value} < minimum {schema['minimum']}")
        if "maximum" in schema and value > schema["maximum"]:
            errors.append(f"{path}: {value} > maximum {schema['maximum']}")
    elif expected_type == "number":
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            errors.append(f"{path}: expected number, got {type(value).__name__}")
            return
        if "minimum" in schema and value < schema["minimum"]:
            errors.append(f"{path}: {value} < minimum {schema['minimum']}")
        if "exclusiveMinimum" in schema and value <= schema["exclusiveMinimum"]:
            errors.append(f"{path}: {value} <= exclusiveMinimum {schema['exclusiveMinimum']}")
        if "maximum" in schema and value > schema["maximum"]:
            errors.append(f"{path}: {value} > maximum {schema['maximum']}")
    elif expected_type == "boolean":
        if not isinstance(value, bool):
            errors.append(f"{path}: expected boolean, got {type(value).__name__}")


def check_timeline_semantics(tl: dict[str, Any], label: str, errors: list[str]) -> None:
    dur = float(tl["durationSeconds"])
    shots = tl.get("shots", [])
    prev_end = 0.0
    for i, sh in enumerate(shots):
        s_start = float(sh["start"])
        s_end = s_start + float(sh["duration"])
        if s_start + 1e-6 < prev_end:
            errors.append(f"{label}: shot {sh['id']} overlaps previous shot ({s_start} < {prev_end})")
        if s_end > dur + 1e-6:
            errors.append(f"{label}: shot {sh['id']} exceeds durationSeconds ({s_end:.2f} > {dur:.2f})")
        prev_end = s_end

    for an in tl.get("animations", []):
        a_end = float(an["start"]) + float(an["duration"])
        if a_end > dur + 1e-6:
            errors.append(f"{label}: animation {an['id']} exceeds durationSeconds ({a_end:.2f} > {dur:.2f})")

    decisions = tl.get("decisions", [])
    policy = tl.get("audioPolicy")
    if policy == "sfx_only":
        for d in decisions:
            if d["type"] == "music_cue":
                errors.append(f"{label}: music_cue {d['id']} forbidden under audioPolicy=sfx_only")

    ambience = {"rain_light", "rain_heavy", "fire", "crowd_panic", "crowd_cheer", "clock_tick", "loading_anim", "loading_soft"}
    sfx_hits = sorted(
        (d for d in decisions if d["type"] == "sfx" and d.get("subtype") not in ambience),
        key=lambda x: float(x["at"]),
    )
    prev_pop = None
    prev_at = None
    for d in sfx_hits:
        at = float(d["at"])
        if at > dur + 1e-6:
            errors.append(f"{label}: decision {d['id']} starts past durationSeconds ({at} > {dur})")
        sub = d.get("subtype", "")
        if prev_at is not None and (at - prev_at) < 0.18 - 1e-6:
            errors.append(f"{label}: SFX {d['id']} spaced {at - prev_at:.2f}s (<0.18s) from previous hit")
        if "pop" in sub:
            if prev_pop == sub:
                errors.append(f"{label}: consecutive identical pop subtype {sub!r} at {d['id']}")
            prev_pop = sub
        prev_at = at


def check_markdown_links(errors: list[str]) -> int:
    count = 0
    for md in sorted(ROOT.rglob("*.md")):
        if ".git" in md.parts:
            continue
        text = FENCE_RE.sub("", md.read_text(encoding="utf-8"))
        for match in MD_LINK_RE.finditer(text):
            target = match.group(1).strip()
            if target.startswith(("http://", "https://", "mailto:", "#")):
                continue
            target_path = target.split("#", 1)[0]
            if not target_path:
                continue
            resolved = (md.parent / target_path).resolve()
            count += 1
            if not resolved.exists():
                rel_md = md.relative_to(ROOT)
                errors.append(f"Broken link in {rel_md}: {target}")
    return count


def check_timelines(all_schemas: dict[str, dict[str, Any]], errors: list[str]) -> int:
    count = 0
    for folder in ("examples", "validation"):
        dir_path = ROOT / folder
        if not dir_path.exists():
            continue
        for md in sorted(dir_path.rglob("*.md")):
            text = md.read_text(encoding="utf-8")
            for idx, block in enumerate(JSON_BLOCK_RE.findall(text), start=1):
                try:
                    data = json.loads(block)
                except json.JSONDecodeError as exc:
                    errors.append(f"{md.relative_to(ROOT)} JSON block #{idx}: invalid JSON ({exc})")
                    continue
                if isinstance(data, dict) and data.get("schemaVersion") == "1.0.0":
                    count += 1
                    label = f"{md.relative_to(ROOT)}#timeline{idx}"
                    validate_node(data, all_schemas["timeline.schema.json"], all_schemas, label, errors)
                    if not any(e.startswith(label) for e in errors):
                        check_timeline_semantics(data, label, errors)
    return count


def check_privacy_and_media(errors: list[str]) -> int:
    scanned = 0
    for p in sorted(ROOT.rglob("*")):
        if ".git" in p.parts or p.is_dir():
            continue
        rel = str(p.relative_to(ROOT))
        if rel == ".DS_Store" or rel.startswith(PRESERVED_MEDIA_PREFIXES):
            continue
        if p.suffix.lower() in FORBIDDEN_EXTS:
            errors.append(f"Forbidden raw/binary file present: {rel}")
            continue
        if p.suffix.lower() in {".md", ".json", ".py", ".txt", ".yml", ".yaml"}:
            # Skip self-reference inside this validator script's regex/docstrings
            if rel == "scripts/validate_skill.py":
                continue
            scanned += 1
            txt = p.read_text(encoding="utf-8", errors="ignore")
            if "/Users/" in txt:
                errors.append(f"Personal macOS path found in {rel}")
            if "C:\\Users\\" in txt:
                errors.append(f"Personal Windows path found in {rel}")
            for em in EMAIL_RE.findall(txt):
                errors.append(f"Email address found in {rel}: {em}")
            for key in KEY_RE.findall(txt):
                errors.append(f"Possible API key found in {rel}: {key[:8]}...")
    # Confirm untracked forbidden files via git status --short
    res = subprocess.run(["git", "status", "--short"], cwd=ROOT, capture_output=True, text=True)
    if res.returncode == 0:
        for line in res.stdout.splitlines():
            if len(line) > 3:
                fpath = line[3:].strip().strip('"')
                if not fpath.startswith(PRESERVED_MEDIA_PREFIXES):
                    if Path(fpath).suffix.lower() in FORBIDDEN_EXTS:
                        errors.append(f"Unapproved media in git status: {fpath}")
    return scanned


def main() -> int:
    errors: list[str] = []
    try:
        schemas = load_schemas()
        print(f"[OK] Loaded {len(schemas)} Draft 2020-12 JSON schemas")
    except Exception as exc:
        print(f"[FAIL] Schema load error: {exc}")
        return 1

    n_links = check_markdown_links(errors)
    n_tl = check_timelines(schemas, errors)
    n_priv = check_privacy_and_media(errors)

    print(f"[INFO] Checked {n_links} relative Markdown links")
    print(f"[INFO] Validated {n_tl} embedded JSON timelines")
    print(f"[INFO] Privacy-scanned {n_priv} text files")

    if errors:
        print(f"\n[FAIL] {len(errors)} issue(s) found:")
        for e in errors:
            print(f"  - {e}")
        return 1

    print("\n[PASS] All checks passed with 0 errors.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

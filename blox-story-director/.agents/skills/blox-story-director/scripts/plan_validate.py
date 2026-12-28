#!/usr/bin/env python3
"""Schema + semantic validator for blox-story-director episode plans (stdlib Python 3)."""
from __future__ import annotations

import argparse
import json
import re
import statistics
import sys
from pathlib import Path
from typing import Any

SKILL_ROOT = Path(__file__).resolve().parent.parent
SCHEMAS_DIR = SKILL_ROOT / "schemas"
TEMPLATES_DIR = SKILL_ROOT / "templates"


def load_schemas() -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}
    for name in ("shot.schema.json", "animation.schema.json", "edit_decision.schema.json", "timeline.schema.json"):
        out[name] = json.loads((SCHEMAS_DIR / name).read_text(encoding="utf-8"))
    out["plan.schema.json"] = json.loads((TEMPLATES_DIR / "plan.schema.json").read_text(encoding="utf-8"))
    return out


def validate_node(val: Any, schema: dict[str, Any], schemas: dict[str, dict[str, Any]], path: str, errors: list[str]) -> None:
    if "$ref" in schema:
        ref_name = Path(schema["$ref"]).name
        if ref_name in schemas:
            validate_node(val, schemas[ref_name], schemas, path, errors)
            return
        errors.append(f"{path}: unresolved $ref {schema['$ref']}")
        return
    if "const" in schema and val != schema["const"]:
        errors.append(f"{path}: expected const {schema['const']!r}, got {val!r}")
        return
    if "enum" in schema and val not in schema["enum"]:
        errors.append(f"{path}: {val!r} not in enum {schema['enum']}")
        return
    t = schema.get("type")
    if t == "object":
        if not isinstance(val, dict):
            errors.append(f"{path}: expected object, got {type(val).__name__}")
            return
        for req in schema.get("required", []):
            if req not in val:
                errors.append(f"{path}: missing required key {req!r}")
        props = schema.get("properties", {})
        addl = schema.get("additionalProperties", True)
        for k, v in val.items():
            if k in props:
                validate_node(v, props[k], schemas, f"{path}.{k}", errors)
            elif addl is False:
                errors.append(f"{path}: unexpected property {k!r}")
            elif isinstance(addl, dict):
                validate_node(v, addl, schemas, f"{path}.{k}", errors)
    elif t == "array":
        if not isinstance(val, list):
            errors.append(f"{path}: expected array, got {type(val).__name__}")
            return
        if "minItems" in schema and len(val) < schema["minItems"]:
            errors.append(f"{path}: expected >= {schema['minItems']} items, got {len(val)}")
        if "items" in schema:
            for i, item in enumerate(val):
                validate_node(item, schema["items"], schemas, f"{path}[{i}]", errors)
    elif t == "string":
        if not isinstance(val, str):
            errors.append(f"{path}: expected string, got {type(val).__name__}")
            return
        if "minLength" in schema and len(val) < schema["minLength"]:
            errors.append(f"{path}: length {len(val)} < {schema['minLength']}")
        if "pattern" in schema and not re.match(schema["pattern"], val):
            errors.append(f"{path}: {val!r} failed pattern {schema['pattern']!r}")
    elif t == "integer":
        if isinstance(val, bool) or not isinstance(val, int):
            errors.append(f"{path}: expected integer, got {type(val).__name__}")
            return
        if "minimum" in schema and val < schema["minimum"]:
            errors.append(f"{path}: {val} < minimum {schema['minimum']}")
        if "maximum" in schema and val > schema["maximum"]:
            errors.append(f"{path}: {val} > maximum {schema['maximum']}")
    elif t == "number":
        if isinstance(val, bool) or not isinstance(val, (int, float)):
            errors.append(f"{path}: expected number, got {type(val).__name__}")
            return
        if "minimum" in schema and val < schema["minimum"]:
            errors.append(f"{path}: {val} < minimum {schema['minimum']}")
        if "exclusiveMinimum" in schema and val <= schema["exclusiveMinimum"]:
            errors.append(f"{path}: {val} <= exclusiveMinimum {schema['exclusiveMinimum']}")
        if "maximum" in schema and val > schema["maximum"]:
            errors.append(f"{path}: {val} > maximum {schema['maximum']}")
    elif t == "boolean":
        if not isinstance(val, bool):
            errors.append(f"{path}: expected boolean, got {type(val).__name__}")


def check_timeline_rules(tl: dict[str, Any], label: str, errors: list[str], warnings: list[str]) -> None:
    dur = float(tl["durationSeconds"])
    profile = tl.get("styleProfile", "PROFILE_A_FAST_CUT")
    shots = tl.get("shots", [])
    prev_end = 0.0
    durations: list[float] = []
    seen_locs: set[str] = set()
    revisits = 0
    prev_side = None
    prev_loc = None

    for i, sh in enumerate(shots):
        s_start = float(sh["start"])
        s_dur = float(sh["duration"])
        s_end = s_start + s_dur
        if s_start + 1e-6 < prev_end:
            errors.append(f"{label}: shot {sh['id']} overlaps previous shot ({s_start:.2f} < {prev_end:.2f})")
        if s_end > dur + 1e-6:
            errors.append(f"{label}: shot {sh['id']} exceeds durationSeconds ({s_end:.2f} > {dur:.2f})")
        prev_end = s_end
        durations.append(s_dur)

        if profile == "PROFILE_A_FAST_CUT" and s_dur > 3.0 + 1e-6:
            warnings.append(f"{label}: shot {sh['id']} hold {s_dur:.2f}s > 3.0s")

        loc = sh.get("location", "")
        if i > 0:
            if loc in seen_locs:
                revisits += 1
        seen_locs.add(loc)

        side = sh.get("lineOfActionSide")
        if prev_loc == loc and prev_side and side and side != prev_side and side != "intentional_cross" and prev_side != "neutral":
            warnings.append(f"{label}: shot {sh['id']} crosses 180-degree line ({prev_side} -> {side}) at {loc}")
        prev_side, prev_loc = side, loc

    if durations:
        med = statistics.median(durations)
        if profile == "PROFILE_A_FAST_CUT" and not (1.2 <= med <= 2.6):
            warnings.append(f"{label}: median shot {med:.2f}s outside Profile A target (1.4-2.6s)")
    if len(shots) >= 4:
        revisit_ratio = revisits / max(1, len(shots) - 1)
        if not (0.49 <= revisit_ratio <= 0.90):
            warnings.append(f"{label}: place revisit ratio {revisit_ratio:.2f} outside 0.49-0.83 target")

    for an in tl.get("animations", []):
        a_end = float(an["start"]) + float(an["duration"])
        if a_end > dur + 1e-6:
            errors.append(f"{label}: animation {an['id']} exceeds durationSeconds ({a_end:.2f} > {dur:.2f})")

    policy = tl.get("audioPolicy", "sfx_only")
    decisions = tl.get("decisions", [])
    if policy in ("sfx_only", "vo_only", "untouched_reference"):
        for d in decisions:
            if d.get("type") == "music_cue":
                errors.append(f"{label}: music_cue {d['id']} forbidden under audioPolicy={policy}")

    ambience = {"rain_light", "rain_heavy", "fire", "crowd_panic", "crowd_cheer", "clock_tick", "loading_anim", "loading_soft", "room_tone_warm", "courtyard_breeze", "footsteps_stone"}
    sfx_hits = sorted(
        (d for d in decisions if d.get("type") == "sfx" and d.get("subtype") not in ambience),
        key=lambda x: float(x["at"]),
    )
    prev_pop = None
    prev_at = None
    for d in sfx_hits:
        at = float(d["at"])
        if at > dur + 1e-6:
            errors.append(f"{label}: decision {d['id']} past durationSeconds ({at:.2f} > {dur:.2f})")
        sub = d.get("subtype", "")
        if prev_at is not None and (at - prev_at) < 0.18 - 1e-6:
            errors.append(f"{label}: SFX {d['id']} spaced {at - prev_at:.2f}s (<0.18s) from previous hit")
        if "pop" in sub:
            if prev_pop == sub:
                errors.append(f"{label}: consecutive identical pop subtype {sub!r} at {d['id']}")
            prev_pop = sub
        prev_at = at


def main() -> int:
    ap = argparse.ArgumentParser(description="Validate a plan.json or timeline.json")
    ap.add_argument("path", help="Path to plan.json or timeline.json")
    args = ap.parse_args()

    p = Path(args.path)
    data = json.loads(p.read_text(encoding="utf-8"))
    schemas = load_schemas()
    errors: list[str] = []
    warnings: list[str] = []

    if "timeline" in data:
        validate_node(data, schemas["plan.schema.json"], schemas, "plan", errors)
        if data.get("audioPolicy") == "music_and_sfx" and not data.get("musicApprovedAtGate1", False):
            warnings.append("plan: audioPolicy=music_and_sfx without musicApprovedAtGate1=true (D1 requires GATE 1 approval)")
        if "timeline" in data and isinstance(data["timeline"], dict):
            if data["timeline"].get("audioPolicy") != data.get("audioPolicy"):
                errors.append(f"plan.audioPolicy ({data.get('audioPolicy')}) != timeline.audioPolicy ({data['timeline'].get('audioPolicy')})")
            check_timeline_rules(data["timeline"], p.name, errors, warnings)
    else:
        validate_node(data, schemas["timeline.schema.json"], schemas, "timeline", errors)
        check_timeline_rules(data, p.name, errors, warnings)

    for w in warnings:
        print(f"WARN: {w}")
    for e in errors:
        print(f"ERROR: {e}")

    if errors:
        print(f"\nVERDICT: FAIL -- {len(errors)} error(s), {len(warnings)} warning(s)")
        return 1
    print(f"VERDICT: PASS -- 0 errors, {len(warnings)} warning(s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

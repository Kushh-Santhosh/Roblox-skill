# Transition Presets

Crisp, story-motivated transitions aligned to [analysis/transition_library.md](../analysis/transition_library.md) and [schemas/edit_decision.schema.json](../schemas/edit_decision.schema.json).

---

## 1. Transition Preset Matrix

| Preset ID | `subtype` | Duration (`s`) | Audio Lead & SFX | Best Used For | Avoid When |
|---|---|---|---|---|---|
| **Hard Phrase Cut** | `hard_cut` | `0.00` | Optional `pop_soft` on new prop | 85%+ of cuts in Profile A/B/C; word/action switches | Never add gimmicks between every sentence |
| **Match-on-Action Cut** | `match_on_action` | `0.00` | Sync Foley hit on midpoint | Hand reach, punch, door slam, object throw/catch | Static poses with no shared momentum |
| **J-Cut Audio Pre-Lap** | `j_cut` | `0.15–0.35` | Incoming ambience/VO enters early | Smooth scene transitions & Profile C B-roll entry | Hard comic smash-cuts |
| **L-Cut Audio Trail** | `l_cut` | `0.20–0.50` | Outgoing dialogue trails over reaction | Emotional reactions, silent stares, reveals | Rapid montage hooks |
| **Whip Pan Bridge** | `whip_pan` | `0.22–0.36` | `whoosh_quick` (`-0.12 s` lead) | High-energy jump across town or superpower showcase | Grief, funerals, quiet dialogue |
| **Scale Punch Cut** | `scale_punch` | `0.00–0.15` | Optional `whoosh_short` (`-0.12 s`) | Disguising talking-head jump cuts (`100% -> 114%`) | Cramped wide shots already close to edge |
| **Dip to Black (Time Jump)** | `dip_to_black` | `0.40–0.70` | `transition` (`0.77 s`) or silence tail | "The next morning...", passage of years, act break | Mid-action fight sequences |
| **Memory Flash (White)** | `flash_white` | `0.18–0.30` | `camera_shutter` (`0.64 s`) or soft chime | Entering a photo album memory or superpower awakening | Repeated rapid flashes (`<= 1` per scene) |
| **Cross Dissolve (Soft)** | `cross_dissolve` | `0.35–0.60` | Soft ambience crossfade | Nostalgia, drifting memory, Profile B reflection | Fast Profile A comedy/hooks |
| **Split-Card Slide** | `slide_card` | `0.28–0.42` | `whoosh_short` (`-0.12 s`) + `pop_soft_in` | Profile C storyboard-vs-final or UI proof reveals | Pure cinematic 3D drama |
| **Teleport Instant Cut** | `instant_vanish` | `0.00` | `whoosh_short` + `pop_c` | Invisibility / teleport powers (mesh `visible=false` cleanly) | Half-transparent stuck ghosts |
| **Blackout Ending Cut** | `hard_blackout` | `0.00` | `1.08 s` trailing silence (`-24 dBFS`) or `2.22 s` tail | Cliffhanger twist, `PART 2` breath | Happy resolution loops |

---

## 2. Selection Rules

1. **Default to Hard Cut + Match-on-Action:** Transitions are seasoning, not structure. Never exceed `1` stylized transition (`flash_white`, `whip_pan`, `dip_to_black`) every `6–10 s` unless executing a deliberate rapid montage.
2. **Respect Motion Blur Policy:** Turn `motionBlur: "off"` on dialogue/face cuts; reserve `"subtle"` or `"on"` strictly for `whip_pan` bridges and fast impacts.
3. **Never Hide Missing Animation Behind Dissolves:** Fix broken blocking or stiff poses first; use `cross_dissolve` only for temporal or memory shifts.

---

## 3. Ready-to-Use JSON Snippets

```json
{
  "id": "tr_whip_to_street",
  "type": "transition",
  "at": 4.2,
  "duration": 0.28,
  "leadSeconds": 0.12,
  "subtype": "whip_pan",
  "rationale": "Whip-pan bridge from hook rooftop into street strength proof with -0.12s whoosh lead."
}
```

```json
{
  "id": "tr_next_morning",
  "type": "transition",
  "at": 48.0,
  "duration": 0.55,
  "subtype": "dip_to_black",
  "rationale": "Act-break dip to black marking the overnight shift to the tragic next morning."
}
```

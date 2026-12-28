# Actionable Transition Library (8 Core Transitions)

Every transition conforms to [schemas/edit_decision.schema.json](../schemas/edit_decision.schema.json) (`type: "transition"`). Default rule: **prefer crisp cuts over flashy gimmicks.**

---

### 1. Hard Phrase Cut (`hard_cut`)
- **Purpose:** Maintain fast storytelling momentum with zero visual distraction.
- **When to use:** Default for `~75–85%` of cuts inside the same scene or across dialogue speaker turns.
- **When NOT to use:** Soft dreamy flashback entries or jarring unmotivated jump cuts of identical framing.
- **Required inputs:** Distinct framing change (distance, angle, OR subject) between consecutive shots.
- **Timeline implementation:** `duration: 0.0 s`, `easing: "cut"`; cut strictly on phrase start or stressed word.
- **Animation behavior:** Instant snap (optional subtle `0.2 s` pop squash only on Profile A blocky comedy).
- **Timing & easing:** `0 frames`.
- **Examples:** `REF_04`, `REF_05`, `REF_08`.
- **Quality checks:** Zero `180°` jump; zero matching identical framing within `< 20°` shift.

### 2. Match-on-Action Cut (`match_action`)
- **Purpose:** Hide cuts inside physical motion so edits feel invisible and fluid.
- **When to use:** Running through doors, sitting down, throwing punches, lifting props (`REF_09` punch -> reaction).
- **When NOT to use:** Static dialogue with no overlapping limb/body arc.
- **Required inputs:** Continuous trajectory/pose velocity spanning outgoing & incoming clip.
- **Timeline implementation:** Cut `2–4 frames` before action apex (`impact` or `release`); `duration: 0.0 s`.
- **Animation behavior:** Preserve momentum direction (left->right stays left->right).
- **Timing & easing:** Instant cut aligned to velocity peak.
- **Examples:** `REF_09` (`37–40 s` impact -> dad shock -> boots drop).
- **Quality checks:** No repeated motion ("double action") or dropped momentum.

### 3. Directional Whip-Pan + Whoosh (`whip_pan`)
- **Purpose:** Energetic shift across time or location.
- **When to use:** Rapid montages, location jumps, surprise reveal turns (`<= 3–4` per reel).
- **When NOT to use:** Tight `< 1.0 s` facial close-ups (blurs expression punchline!).
- **Required inputs:** Matching exit/entry pan direction + `whoosh_quick` (`0.23 s`) or `whoosh_air` (`0.97 s`).
- **Timeline implementation:** `duration: 0.20–0.32 s`; start audio whoosh `-0.12 s` before cut.
- **Animation behavior:** Directional blur ramps up/down cleanly; peaks exactly on cut frame.
- **Timing & easing:** `smootherstep` or `easeInOut`.
- **Examples:** `Video 003` Shot 12 whip-turn to trapped girl.
- **Quality checks:** Entry frame resolves razor-sharp within `<= 4` frames after cut.

### 4. Scale-Aware Weighted Dolly / Zoom (`weighted_scale_shift`)
- **Purpose:** Transition smoothly between `wide <-> medium <-> close_up` without harsh robotic snapping.
- **When to use:** Emotional push-ins, dramatic reveals, or pulling wide to expose danger (Phase 6E standard).
- **When NOT to use:** Quick comic cutaways or rapid speaker alternation (`cut` is cleaner).
- **Required inputs:** Start & end framing scale (`shotScaleTransition`), safe wall/collision solver.
- **Timeline implementation:** `0.72–1.05 s` (`1` scale step) or `0.95–1.35 s` (`2+` scale steps).
- **Animation behavior:** Monotonic C2 progress (zero initial/final velocity kick; never slide backward).
- **Timing & easing:** `slowSettle` (into CU) or `cinematicEase` (out to wide).
- **Examples:** `Phase6ECameraQA` (`wide -> medium -> emotional_cu`).
- **Quality checks:** Peak transition speed well calmer than linear zoom (`<= 4.0 m/s`); focusDistance tracks smoothly.

### 5. Hook Directional Blur Settle (`hook_blur_open`)
- **Purpose:** Instant kinetic motion signal on frame 0 to stop scroll-past.
- **When to use:** Opening `0.0–0.45 s` of Profile A viral shorts (`REF_01`, `REF_02`, `REF_05`).
- **When NOT to use:** Somber emotional openings or unreadable text cards.
- **Required inputs:** Action-oriented opening shot + premise text.
- **Timeline implementation:** `duration: 0.28–0.45 s` blur decay into crisp frame.
- **Animation behavior:** Radial/vertical blur `1.0 -> 0.0` paired with slight zoom-settle (`1.08 -> 1.0`).
- **Timing & easing:** `easeOut`.
- **Examples:** `REF_01` (`0.0 s`), `REF_02` (`0.0 s`), `REF_05` (`0.0 s`).
- **Quality checks:** Hero readable clearly by `t = 0.5 s`.

### 6. Sound-Bridge (`j_cut` / `l_cut`)
- **Purpose:** Smoothly glue location/time changes psychologically using overlapping audio.
- **When to use:** Entering a flashback, approaching a monster, fading out cheering before whisper (`Video 003`, `REF_09`).
- **When NOT to use:** Confusing competing speech lines overlapping unpredictably.
- **Required inputs:** Clean ambience/riser/dialogue stem with trim handles.
- **Timeline implementation:** `leadSeconds: 0.4–1.2 s` (audio enters early on J-cut, or trails over next shot on L-cut).
- **Animation behavior:** Crossfade audio `0.15–0.60 s` (`smoothstep`).
- **Timing & easing:** Linear/equal-power audio crossfade.
- **Examples:** `REF_09` referee count bridging into kid reaction (`47–54 s`).
- **Quality checks:** Zero accidental syllable masking between overlapping voices.

### 7. Black-Frame Emotional Breath (`black_breath`)
- **Purpose:** Reset viewer nervous system before a major reveal, time jump, or `PART 2` card.
- **When to use:** Max `1–2` times per reel (e.g., ending `PART 2` card or faint/knockout transition).
- **When NOT to use:** Routine scene changes (kills Profile A retention).
- **Required inputs:** Pure `#000000` plate + intentional silence or single soft chime.
- **Timeline implementation:** `0.4–1.0 s` dip OR `1.2–2.2 s` ending card (`REF_09` `158.0 s`).
- **Animation behavior:** Optional crisp fade-in title text (`opacity 0 -> 1` in `0.25 s`).
- **Timing & easing:** `smoothstep` or hard cut to black.
- **Examples:** `REF_09` (`158.0 s` `"PART 2"`).
- **Quality checks:** Zero stray audio clicks at black entry.

### 8. Graphic Collage / Chapter Card Wipe (`graphic_wipe`)
- **Purpose:** Create editorial polish and pacing resets in Profile C hybrids (`REF_20`, `REF_23`, `REF_26`).
- **When to use:** Introducing a new conceptual example, stat, or case study.
- **When NOT to use:** Pure emotional Roblox story scenes (breaks immersion).
- **Required inputs:** Branded solid card or grid collage template + `click` / `pop_soft`.
- **Timeline implementation:** `duration: 0.18–0.35 s` mask/slide reveal; card held `0.8–1.8 s`.
- **Animation behavior:** Staggered tiles (`0.06–0.10 s` offset), clean horizontal black-bar text masks.
- **Timing & easing:** `easeOut` / `smootherstep`.
- **Examples:** `REF_20` (`3.7 s`, `18.3 s`), `REF_15` (`39.8 s`).
- **Quality checks:** Max 2 font families; clear contrast; zero flickering borders.

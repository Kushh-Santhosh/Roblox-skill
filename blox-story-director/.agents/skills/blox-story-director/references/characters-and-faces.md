# Characters & Faces (`references/characters-and-faces.md`)

> Synthesised from `base/09_RULEBOOK/character_bible.md`, `three_studio` (`comicFace2D.ts`, `animation/facial/`, `public/v2/chars/`), `laSenu/characters_and_faces.md`, and `yuzhang-zhong/roblox-style-video`.

## 1. Cast Structure per Episode
- **1 recurring hero** with an unmistakable silhouette and colour accent (readable in `1.5 s`, head `10–15%` of frame height).
- **1–2 partners / foils** with distinct colour palettes (verify separation under warm sunset/night light — yellow shifts orange).
- **Extras per place:** Populate each world with residents who belong there, moving in non-overlapping lanes.

## 2. Canonical Roblox-Style Visual Traits (8 Locks)
When creating or auditing characters (in `three.js`, Studio, or Blender):
1. Consistent blocky R15 (default in `studio/` GLBs) or R6 proportions.
2. Solid chamfered block hands — no creepy five-finger drift or Lego C-claws.
3. Rounded barrel/cylindrical head with clean neck seat.
4. Flat 2D expressive face decal / layered face rig flush on the head.
5. Glossy `SmoothPlastic` skin/accessories paired with textured matte/fabric clothing.
6. Layered 3D hairstyles (never flat plain caps; verify `test_phase6e_hair.ts` rules).
7. Recognizable multi-part outfits/props with crisp bevels.
8. **Original IP only:** Never copy another channel's hero outfit (e.g., iconic jacket/sleeve combo) or official Roblox logos.

## 3. Two-Layer Character DNA (`cast.json`)
- **Visual DNA:** `glbAsset`, rig (`R15`/`R6`), primary & accent hex colours, signature prop/hat, height scale.
- **Performance DNA:** `defaultTemperament`, `signatureGaze`, `signatureGesture`, `conflictReaction`.

## 4. 2D Face Rig & Lip-Sync (`three_studio` Phase 4E)
- Available verified face sheets in `ASSETS_ROOT/faces/`: `angry`, `crying`, `disbelief`, `friendly`, `glee`, `huh`, `laugh`, `love`, `mischievous`, `nervous`, `sad`, `shocked`, `smile`, `surprise`, `uhoh`, `wink`.
- **Faces stay alive:** Automatic blinks, eye gaze targeting (`look`), expression swaps motivated by exact spoken words, and viseme lip-sync driven by `words.json` on dialogue lines.
- **Style consistency:** Never mix incompatible eye rigs or flash `hollowShock` unintentionally across adjacent cuts.
- **Big expressions at turning points only:** Calm baseline faces keep shock/tears/rage impactful when they land.
- **Always inspect face images visually** — never trust a filename alone (for example, an angry decal accidentally picked for sleep).

## Phase 4.5 — Original Anime Face Set & Overlays (`faces_anime/`)
- Keep classic `faces/` untouched as an option.
- For **Profile B `"prestige-drama"`**, use our original 16-expression anime face set in `ASSETS_ROOT/faces_anime/` (big layered irises, dual crisp white highlights, upper lids & lashes, expressive brows, blush, clean mouths): `happy`, `closed_smile`, `smile`, `shocked`, `wobbly_worried`, `crying`, `angry`, `determined`, `nervous`, `sad`, `love`, `wink`, `huh`, `glee`, `disbelief`, `exhausted`.
- **Dynamic acting:** Deterministic blinks, subtle eye darts, look-at pupil offsets, and transparent **overlay decals** (`overlay_tears.png`, `overlay_sweat.png`, `overlay_bruise.png`) applied per story beat.

# Reference Analysis (`references/reference-analysis.md`)

> Synthesised from `base/Roblox-skill/workflows/reference_analysis.md`, `JuneYaooo/rea-video` (layered `VIDEO.md`), `kelano86/reverse-video` (`teardown.md` + `style.json`), `kelano86/style-short` (3-video isolation), `yt-dlp`, and `PySceneDetect`.

## 1. Golden Rule: Copy Style, Never Content
A reference video teaches **numbers and craft** — cut cadence, shot-size mix, camera height, palette brightness/saturation, caption style, loudness, WPM. **Never** copy its story, characters, dialogue, thumbnails, music, or frames one-to-one.

## 2. Local Breakdown Workflow
1. **Fetch (only with user's link/file):** Use `yt-dlp` externally for metadata/video into a gitignored `work/` folder (never commit third-party media).
2. **Measure numbers first (free, local):**
   - `ffprobe`: duration, resolution, fps, audio codec.
   - Cut detection (OpenCV frame-diff or `PySceneDetect`): cut timestamps, median shot length, cuts/min, max static hold.
   - Camera motion & face size: push-in/whip percentage, hero head height share (`10–15%`).
   - Speech clock (`faster-whisper`): WPM/WPS, max pause, hook word count in first `3 s`.
   - Colour & loudness: HSV mean brightness/saturation, palette k-means, `ffmpeg ebur128` LUFS.
3. **Inspect frames second:** Open a contact sheet + first `3 s` strip (`0.25 s` intervals). Read captions, transitions, overlays, and lighting direction honestly.
4. **Emit layered outputs (token-efficient):**
   - `teardown.md` / `VIDEO.md`: compact card + timeline map (tag every claim `[MEASURED]`, `[HEARD]`, `[SEEN]`, or `[ESTIMATED]`).
   - `style.json`: matching [templates/style.json](../templates/style.json) for reuse across episodes.
5. **Isolate style vs content (3–5 videos):** When analysing a creator's style, average 3–5 top/typical videos. Whatever repeats across all of them is **style**; what changes per video is **content**.

## 3. Our Own Foundation Samples
Measure finished clips in `STUDIO_ROOT` / `base/` (`roblox-shorts/`, `reels/`, `sample videos/`, `out/`) into gitignored `studio/reference_styles/*.json` so you have concrete `[MEASURED]` baselines matching our own aesthetic.

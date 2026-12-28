# Voice & Sound (`references/voice-and-sound.md`)

> Follows **`DECISIONS.md` D1 & D4**: default **`audioPolicy = "sfx_only"`** (voice + SFX, **no background music**). Ask **"music or no music?"** at **GATE 1** and enable `music_and_sfx` only if the user approves.
> Synthesised from `base/Roblox-skill/references/audio_design.md`, `06_AUDIO/Sound Effects/credits.json`, `kokoro-onnx`, `faster-whisper`, `mirli-ai/soundbox`, `owoevan-dev/{music,sfx}-skill`, `Clara-Vale-Studio`, and `yuzhang-zhong`.

## 1. Narrator Voice Options
| Option | Cost | Status | Notes |
|---|---|---|---|
| **`kokoro`** (`kokoro-onnx`) | Free, local | **Default** | Fast on Apple Silicon CPU; ~300 MB model (~110 MB quantized) stored outside the skill (`STUDIO_ROOT/.models/kokoro/`) |
| **`mirli`** (`mirli-ai/soundbox`) | Free, local | Alternative | Open-source local TTS / SFX / voice-cloning MCP server |
| **`recording`** | Free | Preferred for flagship | User's own voice WAV; always preserve their cadence and check clipping |
| **`elevenlabs`** | Paid API | **Optional, OFF by default (`D4`, `D13`)** | Enabled only when user explicitly opts in (`ELEVENLABS_ENABLED: true` + `ELEVENLABS_API_KEY` env var). Disabled reference IDs in `config.example.json`: Adam (`pNInz6obpgDQGcFmaJgB`), Sarah (`EXAVITQu4vr4xnSDxMaL`) — paid plan needed for monetised use. |

*(Note: `resemble-ai/chatterbox` is retired Aug 2026 and excluded as a default TTS engine. Per `D13`, local MIT Chatterbox may be used **only** when `voices.reference_clone.enabled` is turned on for your own voice or a speaker with a written `voiceConsentNote` in `cast.json` — never clone creators, actors, or voices found online.)*

## 1b. Default Voice Casting & Automatic Casting Rule (`D13`)

Apply this casting automatically on every episode without asking the user (`config.example.json` `voices` block; models in `STUDIO_ROOT/.models/kokoro/` at `24 kHz`):

| Role / Slot | `voiceId` | Recipe (Kokoro style-vector blend via `kokoro-onnx` `get_voice_style`) | Processing |
|---|---|---|---|
| **Main character / `"In this town"` narrator** (boy or girl) | **`rant`** | `am_puck` `0.6` + `am_michael` `0.4` | Generate at `speed=1.0`, then speed up **`RANT_SPEED = 1.28x`** (allowed `1.15–1.35`) **without pitch correction**: `ffmpeg -af "asetrate=<round(24000*RANT_SPEED)>,aresample=24000"` (`30720` at `1.28x`) |
| **Other female characters** (default) | **`soft`** | `af_heart` `0.7` + `af_nicole` `0.3` | Generate at `speed=0.95`, **no** speed-up or pitch change |
| **Other boys / men** (`pool_male`) | Distinct ID | `am_michael`, `am_fenrir` (deeper), `bm_george` (British) | Pick by age, gender & mood in `cast.json`; never reuse `"rant"` |
| **Other girls / women** (`pool_female`) | Distinct ID | `af_bella` (bright), `bf_emma` (British), `af_heart` | Override `"soft"` when cast needs variety; never reuse `"rant"` |
| **Reference voice clone** (`reference_clone`) | Custom | Local MIT Chatterbox (10–20 s reference clip) | **OFF by default**; allowed **only** with written `voiceConsentNote` in `cast.json` |

**Automatic casting rules:**
1. The main character — or the narrator of an `"In this town"` story, boy or girl — **always** gets `"rant"`.
2. Every other female character gets `"soft"` unless `cast.json` specifies a distinct `pool_female` voice.
3. Every other character gets a distinct Kokoro voice from `pool_male` / `pool_female` chosen by `ageGroup`, `gender`, and mood — **no two characters share a voice**, and nobody else uses `"rant"`.
4. `reference_clone` is ignored unless `voiceConsentNote` is present in `cast.json`. Never clone a creator, actor, or online voice.
5. **Excluded free/unofficial options:** Fish Audio / FineVoice / AnyVoiceLab "roblox rant" models (unknown training source, commercial use requires paid plan), CapCut TTS (manual app only, unclear commercial terms), and Microsoft Edge `edge-tts` (unofficial endpoint, no commercial licence).

## 2. Word-Clock Workflow (`faster-whisper`)
1. Generate or ingest `voice_raw.wav` (`24 kHz` mono from Kokoro; `48 kHz` for live recordings).
2. Trim excessive internal silences cleanly before speed-up (preserve natural breaths; final max pause **`<= 0.8 s`**).
3. For `"rant"` lines, apply `ffmpeg -af "asetrate=<round(24000*RANT_SPEED)>,aresample=24000"` (`1.28x` default → `30720`) to produce the **FINAL `voice.wav`**.
4. **Always run `faster-whisper` on the FINAL processed audio (AFTER the speed-up)**, then re-align to exact `script.txt` tokens (`difflib.SequenceMatcher`) into `words.json` so captions stay in sync.
5. Check pace on the final audio: **`4.5–6.0 wps`** for `"rant"` lines after `1.28x` speed-up; `3.5–4.7 wps` (`210–282 wpm`) for unsped Profile A; `3.0–3.8 wps` for Profile B dramatic holds. Max pause **`<= 0.8 s`**. **Every cut, pop, expression swap, and caption anchors to `words.json`.**

## 3. Mixing Hierarchy & Loudness Targets (`scripts/mix.sh`)
- **Master loudness:** **`-14` to `-16 LUFS`**, true peak **`<= -1.0 dBTP`**.
- **Voiceover (VO):** `0 dB` reference — crisp, centered, high-pass filtered gently (`~80 Hz`).
- **Impact SFX:** `-3` to `-6 dB` relative to VO.
- **Punctuation pops / UI clicks:** `-6` to `-9 dB` relative to VO.
- **World ambience (rain, fire, wind, crowd):** `-12` to `-14 dB` relative to VO.
- **Music (ONLY when `audioPolicy == "music_and_sfx"` approved at GATE 1):** **`8–12 dB` under the voice** (dipping cleanly during narration; optional exact speech-boundary cut per `Clara-Vale-Studio`).

## 4. SFX Placement Rules
- **SFX on visible events only:** Footsteps, brick spawn, door slam, page rustle, glass crack, whoosh.
- **Pre-cut whooshes:** Lead cuts / whip-pans by **`-0.12 s`**.
- **Risers:** End strictly on the reveal frame (`start = revealTime - riserLength`).
- **Pre-reveal silence:** Give major twists `0.5–0.8 s` of clean breath right before impact.
- **Pop rotation:** Rotate pop variants (`pop_soft_in`, `pop_c`, `pop_b`, `pop_soft`, `bell_pop`) — **never** repeat the same pop subtype consecutively.
- **Spacing:** Non-ambience SFX maintain **`>= 0.18 s`** separation.
- **Licences:** Use only original synthesized SFX, CC0 1.0 recordings (`credits.json`), or user-licensed packs. **Never** use `CC BY-NC` or official game soundtracks.

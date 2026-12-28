# Voices for blox-story-director (free, local, safe for monetised videos)

Made Dec 28, 2026. Everything chosen here is free, runs on your Mac with no account, and is licensed for commercial use.

## What the "Roblox rant" voice actually is

- The voice in most Roblox rant and Roblox story videos is a text-to-speech voice, not a Roblox feature and not one creator's real voice. Creator tutorials name **"Adam"** most often, with CapCut voices also used ([Clippie guide](https://clippie.ai/blog/roblox-rant-voice)).
- "Adam" is an **ElevenLabs** stock voice (ID `pNInz6obpgDQGcFmaJgB`, now listed as a legacy voice: [ElevenLabs default voices](https://elevenlabs.io/docs/voices/default-voices)).
- The squeaky, fast sound comes from a trick: the Adam audio is **sped up about 1.28x without pitch correction** (CapCut's speed-up), so it gets faster and higher at the same time. An open-source project documents the exact recipe: Adam, stability 0.40, similarity 0.75, then 1.28x speed-up with no pitch correction ([si857/roblox-ranter-voice-chat](https://github.com/si857/roblox-ranter-voice-chat), MIT).
- **Why we don't use the real one:** ElevenLabs' free plan has no commercial licence; monetised use needs at least the Starter plan, $6/month ($5/month yearly) for 30k credits ([ElevenLabs pricing](https://www.elevenlabs.io/pricing)). You asked for free, so it's in "not chosen".
- **Copies on other sites:** "roblox rant" voice models on Fish Audio and similar sites are uploaded by unnamed users and don't say whose voice they were trained on ([example](https://fish.audio/m/3cd3ae7e97a14b9dabb61982f250949e/)). Commercial use there also needs a paid plan. Don't use them: they may be clones of ElevenLabs output or of a real creator.

## My picks (free, local, commercial use allowed)

Engine: **Kokoro** through `kokoro-onnx`, the one Antigravity already runs. Code MIT, model and voices Apache 2.0, so monetised use is fine ([kokoro-onnx licence](https://github.com/thewh1teagle/kokoro-onnx)). Voices can be blended (kokoro-onnx has `examples/with_blending.py`).

| Role | Voice | How | Why |
| --- | --- | --- | --- |
| **Main character (the "rant" voice)** | Kokoro blend `am_puck` 60% + `am_michael` 40% | Generate at speed 1.0, then speed up **1.28x without pitch correction** (ffmpeg: `asetrate=30720,aresample=24000`) | `am_puck` is young and lively, `am_michael` adds clarity (both graded C+ by Kokoro, the best US male voices; `am_adam` is graded F+). The speed-up recreates the rant sound. |
| **Girls (soft tone)** | Kokoro blend `af_heart` 70% + `af_nicole` 30% | Speed 0.95, **no** speed-up or pitch change | `af_heart` is Kokoro's best voice (grade A), `af_nicole` is the soft, close-to-the-mic voice (graded B-, marked for headphones). Together: gentle and clear. |
| Other boys and men | `am_michael`, `am_fenrir` (deeper), `bm_george` (British), plus speed and pitch per age | Pick by age and mood from the cast sheet | Keeps the main character's voice unique. |
| Other girls and women | `af_bella` (bright), `bf_emma` (British), `af_heart` alone | Pick by age and mood | Same reason. |
| "Use this person's voice" from a reference | **Only your own voice, or someone who agrees in writing.** Record 10 to 20 s, clone with Chatterbox (MIT, run locally; the repo is now an archive but still works) | Store the consent note with the clip | Cloning anyone else (a creator, an actor) isn't allowed and can get videos taken down. |

Voice grades come from Kokoro's own voice list ([kokoro voices.js](https://github.com/hexgrad/kokoro/blob/main/kokoro.js/src/voices.js)).

**Be honest with yourself:** no free voice sounds exactly like ElevenLabs Adam. The blend plus the speed-up gets the same fast, bright, teen-rant feel. If you ever want the exact one, ElevenLabs Starter at $6/month is the cheapest legal way.

## Not chosen

| Option | Why not |
| --- | --- |
| ElevenLabs Adam (the real rant voice) | Paid for monetised use: Starter $6/month for 30k credits, enough for about ten 2-minute videos |
| ElevenLabs Sarah (soft female, ID `EXAVITQu4vr4xnSDxMaL`) | Same: paid for monetised use |
| Fish Audio / FineVoice / AnyVoiceLab "roblox rant" models | Unknown source voices, commercial use only on paid plans |
| CapCut text-to-speech voices | Free but only by hand inside the CapCut app; the skill can't call them, and I didn't confirm CapCut's terms for monetised use |
| Microsoft Edge voices via `edge-tts` | Uses an unofficial endpoint with no commercial licence |

## Casting rule for the skill

1. The main character always gets the rant voice, boy or girl (from your instruction). The narrator of an "In this town" story counts as the main character.
2. Every other female character gets the soft female voice unless the cast sheet says otherwise.
3. Every other character gets a distinct Kokoro voice from the table, chosen by age, gender and mood, never the main character's voice.
4. A reference voice is used only if the cast sheet has a consent note for it.
5. Word timings are made **after** the speed-up, so captions stay in sync.

---

## Add-on prompt for Antigravity (paste after the reference-look add-on finishes)

```markdown
# Add-on: default voice casting (free, local)

Run this after the reference-look add-on (Phase 4.5) is finished. Change only voice casting. Don't redo finished phases, don't touch base/, keep DEFAULT_AUDIO_POLICY "sfx_only" and ELEVENLABS_ENABLED false. Record every change in DECISIONS.md.

## Working rules
- Keep using the Gravitas skill: add this step to the task contract with its checks, and record evidence before marking anything verified.
- Keep using Graphify: update the graph for studio/ and the skill, and query it to find every place a voice is picked (config.example.json, voice-and-sound.md, cast.json templates, the voice script in studio/).

## Defaults to set (all Kokoro via kokoro-onnx, already installed in studio/.venv)
1. voices.main_character = "rant": Kokoro blend am_puck 0.6 + am_michael 0.4 (blend the style vectors as in kokoro-onnx examples/with_blending.py), generate at speed 1.0, then speed up 1.28x WITHOUT pitch correction: ffmpeg -af "asetrate=30720,aresample=24000" (30720 = 24000 x RANT_SPEED; Kokoro outputs 24 kHz). Keep 1.28 as a setting (RANT_SPEED, allowed 1.15-1.35) and compute the rate from it.
2. voices.female_default = "soft": Kokoro blend af_heart 0.7 + af_nicole 0.3, speed 0.95, no pitch change.
3. voices.pool_male = [am_michael, am_fenrir, bm_george]; voices.pool_female = [af_bella, bf_emma, af_heart]; pick per character by age, gender and mood from cast.json, never reusing the main character's voice.
4. voices.reference_clone: optional, off by default. Only for a voice clip that has a consent note in cast.json (my own voice or someone who agreed). Use Chatterbox (MIT, local) only then. Never clone a creator, actor or any voice found online.
5. Casting rule in SKILL.md and voice-and-sound.md: the main character (or the narrator of an "In this town" story) always gets the rant voice; other female characters get the soft voice; everyone else gets a distinct pool voice. Apply it automatically on every prompt without asking me.
6. Make faster-whisper word timings from the FINAL processed audio (after the speed-up), then re-align to the script as you already do, so captions stay in sync.
7. Add to qa_report.py: the main character's lines use the rant voice id; no two characters share a voice; words per second for rant lines is 4.5-6.0 after the speed-up.
8. Add the paid ElevenLabs Adam (pNInz6obpgDQGcFmaJgB) and Sarah (EXAVITQu4vr4xnSDxMaL) as disabled options in config.example.json with a note: "paid plan needed for monetised use".

## Check and stop
- Re-voice Test 1 Scene 1 (test1-promise-bricks) with the new casting, keep sfx_only, re-run qa_report.py, and render a new scene1_preview.mp4.
- Also render a 10-second voice sample: one line in the rant voice and one line in the soft female voice, saved as episodes/test1-promise-bricks/voice_casting_sample.wav.
- Stop and show me both files plus the QA result before finishing Test 1.
```

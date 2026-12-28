# Phase 6C — AI Asset Intelligence & Cinematic Asset Generation

Phase 6C adds a deterministic asset intelligence, acquisition, generation, procedural Blender modeling, GLB validation/processing, and manifest caching pipeline under `src/sceneDirector/` and `src/assets/`.

It bridges approved Phase 6B `StoryPlan` scenes and prepared on-disk assets for future scene assembly, without altering production videos (`Video001`–`Video005`) or requiring Blender/network calls during Remotion rendering.

## Module Architecture

- `src/sceneDirector/`: Translates approved Phase 6B `ScenePlan` / `CanonicalStory` metadata into structured `SceneVisualBrief` requirements (environment, architecture, furniture, hero/dressing props, textures, HDRI lighting, atmosphere, particles, and close-up/medium/wide camera quality targets) behind `SceneVisualDirectorProvider` (`RuleBasedSceneDirectorProvider`).
- `src/assets/registry/`: Persistent JSON-backed `AssetRegistry` with indexed search, schema validation, version updates, SHA-256 duplicate detection, plus `seedV2AssetLibrary()` which inspects existing `public/v2/{chars,props,town,tex,hdr}` files.
- `src/assets/resolver/`: Multi-factor `resolveSceneAssets()` scorer weighing semantic relevance, condition tags (`abandoned`, `damaged`, etc.), category, geometry quality, texture resolution, scale compatibility, format, R15 rig compatibility, commercial license compliance, performance score, and source priority—never substituting unsuitable assets or matching noisy filenames alone.
- `src/assets/acquisition/`: External open-library clients (`PolyHavenClient` CC0 API, `AmbientCGClient` CC0 metadata/preview client, `SketchfabAdapter` API v3 with explicit `SKETCHFAB_API_TOKEN` gate) and `ExternalAcquisitionManager` with commercial license enforcement, path-traversal guards, blocked executable/archive extensions, HTML-spoof checks, atomic `.part` writes, download caching, and SHA-256 deduplication.
- `src/assets/generation/`: Provider-neutral `AssetGenerationProvider` boundary and `GenerationRouter` (`MeshyGenerationProvider`, `Tripo3DGenerationProvider`, `LocalTripoSRProvider`). Unavailable or credential-gated providers fail honestly with explicit `setupInstructions` and never fabricate fake AI outputs.
- `src/assets/procedural/` + `scripts/procedural_6c_builder.py`: Offline Blender 5.3+ procedural 3D builder producing beveled, UV-unwrapped, multi-material PBR GLBs + Cycles CPU preview thumbnails for `abandoned_school_desk`, `abandoned_school_chair`, `damaged_school_locker`, `mysterious_notebook`, `scattered_papers`, `flickering_ceiling_light`, `broken_chalkboard_wall`, and `custom_prop`.
- `src/assets/processing/`: Non-destructive `AssetProcessor`, GLB structural & world-bound inspector (`inspectGlbFile`), and category `QualityBudget` limits derived from measured V2 studio assets.
- `src/assets/manifest/`: Reproducible `SceneAssetManifest` builder (`buildSceneAssetManifest`) with `manifestHash`, coverage checks (`evaluateSceneCoverage`), and JSON persistence.
- `src/assets/pipeline.ts`: Integrated `prepareAssetsForStoryPlan()` orchestrating Scene Director → Resolver → External/AI/Blender fulfillment → Processing → Manifest.

## Quality Budgets (`src/assets/processing/qualityBudgets.ts`)

Derived from measured existing `public/v2/` assets (`classroom_real.glb`: 72.1k tris, `prop_bench.glb`: 39.2k tris, `bookshelf_worn.glb`: 10.1k tris, `milo_blender.glb`: 168.5k tris):

- Characters: soft 180k / hard 260k tris, bottom-center grounded, R15 joint validation
- Environments / Buildings: soft 100k–120k / hard 200k–250k tris, max 2048px textures
- Furniture / Props: soft 25k–45k / hard 60k–90k tris, UVs & normals required, bottom-center origin checks, 512–1024px embedded JPEG PBR maps for fast Remotion WebGL loads

## External & AI Provider Requirements

- **Poly Haven / ambientCG:** Public CC0 REST discovery; tested live against `api.polyhaven.com` (CC0 models/textures/HDRIs). Archive `.zip` bundles from ambientCG are skipped under the direct-file security policy.
- **Sketchfab:** Public search requires no token; downloading GLBs requires `SKETCHFAB_API_TOKEN` and honors commercial CC license filters (`CC0`, `CC-BY`).
- **Meshy / Tripo3D / Local TripoSR:** Require `MESHY_API_KEY`, `TRIPO_API_KEY`, or running local inference HTTP server (`LOCAL_3D_GEN_ENDPOINT`). Untested without external paid accounts or local neural weights; adapter boundaries and retry/error handling are verified with unit tests.

## Verification

```bash
npx tsc --noEmit
TMPDIR=/private/tmp npx tsx scripts/test_phase6c_asset_intelligence.ts
TMPDIR=/private/tmp npx tsx scripts/demo_phase6c_asset_pipeline.ts
npx remotion still Phase6CAssetVisualQA /tmp/p6c_portrait.png --frame=90 --gl=angle
npx remotion still Phase6CAssetVisualQALandscape /tmp/p6c_landscape.png --frame=90 --gl=angle
```

# Physics & Animation (`references/physics-and-animation.md`)

> Foundation: `base/09_RULEBOOK/{physics_rules,animation_rules}.md` and `three_studio` Phases 1–4F (Rapier 60 Hz deterministic physics). Distilled additions from `yuzhang-zhong` and `dillydog580/animate-roblox-characters`.

## 1. Deterministic Physics Stack (`STUDIO_ROOT`, 60 Hz Rapier)
- **Phase 1 — Static colliders & grounding:** `envColliders.ts`, `physicsRig.ts` keep characters, benches, props, and debris flush on floors/stairs with realistic ~`2.35 m` R15 scale.
- **Phase 2 — Dynamic objects:** `objectPhysics.ts` handles attach/detach, drop, throw, and catch with believable mass and grip timing.
- **Phase 3 — Character physics & ragdoll:** `characterPhysics.ts`, `ragdollRig.ts` cover gravity, jump, collision recoil, collapse/fall, and smooth recovery — minor hits never launch characters across a set.
- **Determinism guarantee:** Bake physics deterministically (`createScenePhysicsBake()`). Never use `Math.random()` or unseeded `deltaTime` accumulation during frame evaluation.

## 2. Critical Collider Safety Rules
- **NEVER** include keywords `plaza`, `floor`, `ground`, `wall`, `sofa`, or `stair` in parent container `THREE.Group` names — `envColliders.ts` matches `FLOOR_NAME_RE` / `WALL_NAME_RE` recursively and merges children into one giant box.
- Assign `userData.physicsRole` (`"floor"`, `"wall"`, `"stairs"`, `"furniture"`, `"vehicle"`, `"prop"`, `"ignore"`) on **leaf meshes** or tight compound furniture groups only.
- **NEVER** include `IGNORE_NAME_RE` substrings (like `"lock"` inside `"BlockingColumn"`) in obstacle mesh names.
- Verify imported GLB axes (`prop_bench.glb` orientation, vehicle headroom) so actors sit cleanly on seats facing the camera.

## 3. Zero-Overlap Traffic & Crowd Rules
- Walking NPCs travel in strict **one-way Z lanes** with `>= 1.5 m` Z spacing and `>= 8.0 m` X spacing.
- Hero paths keep **`>= 1.5–2.0 m`** lateral clearance from stationary crowds.
- No character walks through another character, prop, closed wall, or parked car.

## 4. Animation Principles (`three_studio` Phases 4A–4F)
- **Core & blending (4A):** Masked upper/lower body layers, clean cross-blends, deterministic timeline evaluation.
- **Locomotion & IK (4B):** 2-bone foot planting — **zero foot sliding**. Characters travel physically across ground (`to`/`path`); carried props follow.
- **Actions & gestures (4C):** Anticipation → snappy action → small spring overshoot → settle. No robotic default idle loops during spoken beats.
- **Emotional acting (4D):** Continuous `0..1` intensity layered onto posture, head tilt, shoulder drop, and pacing.
- **Multi-character interactions (4F):** Coordinated gaze, speaker/listener turn-taking, handoffs, and hugs.
- **Continuity:** Fallen props, opened doors, wet puddles, and held items persist across connected shots.

## Phase 4.5 — Spring Hair, Loose Cloth & Instanced Crowds
- **Hair clumps & hood strings (`hairSpringSheen.ts`):** Deterministic spring-bone secondary motion (`three-vrm` method) driven by head turns/impacts + `MeshPhysicalMaterial` sheen highlights so chunky clumps read clearly under rim light.
- **Large crowds (`instancedCrowd.ts`):** Use `@three.ez/instanced-mesh` for arenas, schools, and busy streets — instanced blocky spectators with colour & pose-sway variation, frustum culling, and distance LOD.

# Phase 6A Story Reel Orchestrator

## Asset reference and runtime binding contract

`assetRef` and `scene.environmentRef` are serializable identifiers for authored specifications. Phase 6A does not load, find, or resolve assets from those strings. Before calling `StoryTimelineRunner.prepare`, the caller must bind every character to a loaded R15 rig and provide either a loaded `environmentRoot` or resolved collider specifications. Missing runtime bindings are validation errors. A full asset registry and resolver are deferred to Phase 6D.

## Action event support

Phase 6A routes `point` and `flinch` events to the Phase 4C action timeline. It routes `hug`, `handshake`, `argue`, `approach`, and `fall` events with a target character through the existing Phase 4F interaction coordinator. `discovery` and `reveal` inform directing only and do not animate characters. `entrance`, `turn`, `knockback`, `ragdoll`, `recover`, and `object_interaction` do not have a Phase 6A action-event implementation; callers should use explicit supported interaction/physics trigger APIs where available. Unsupported or directing-only events produce warning diagnostics.

Character physics can be requested through `physicsTriggers` (`impact`, `ragdoll`, and `recover`). Physics is baked once at `physicsHz` (default 60 Hz), independently of output `frameRate`.

## Zod dependency notice

The installed dependency tree reports Zod 3.25.76 while the Remotion dependency metadata requests Zod 4.6.7. This is a compatibility warning and may matter if Remotion or project code imports Zod APIs with version-specific behavior. The orchestrator does not import Zod, and the mismatch has not been changed in Phase 6A hardening; dependency upgrades remain out of scope.

import type * as THREE from "three";
import type { R15Rig } from "./characterAnim";
import {
  buildStaticEnvironmentColliders,
  type StaticEnvColliderSpec,
} from "./envColliders";
import {
  createScenePhysicsBake,
  type ActorStepIntent,
  type BakedActorSample,
  type ScenePhysicsBake,
} from "./physicsRig";
import { createCharacterAnimationController, type CharacterAnimationController } from "./animation/core/animationController";
import { copyRigPose, createNeutralRigPose, type RigPose } from "./animation/core/poseTypes";
import { createLocomotionController, type LocomotionController } from "./animation/locomotion";
import { createEmotionController, type EmotionController, type EmotionSegmentSpec } from "./animation/emotions";
import { createFacialController, type FacialController, type FacialEvaluation } from "./animation/facial";
import { createInteractionCoordinator } from "./animation/interactions";
import type { TalkAndListenInstruction, ComfortHugInstruction, HandshakeInstruction, ArgueAndFlinchInstruction, ApproachAndReactInstruction, FallAndConcernInstruction } from "./animation/interactions/interactionTimeline";
import { createFlinchAction, createPointAction } from "./animation/actions";
import { applyCharacterPhysicsToRig } from "./physicsRig";
import { applyRigPoseToR15 } from "./animation/core/poseTypes";
import type { ActorPhysicsTrigger } from "./characterPhysics";
import { cloneCameraPose, createCameraController, type CameraAspectInfo, type CameraPoseState } from "./animation/camera";
import { createIntelligentDirector } from "./animation/directing";
import type {
  ActionInteractionEvent,
  DialogueEvent,
  DirectingSceneInput,
  DirectingPlan,
  DirectingPreferences,
  StoryBeatEvent,
  UnifiedDirectedEvaluation,
} from "./animation/directing";
import type { ExplicitCrossingInstruction, DirectionChangeEvent } from "./animation/continuity";
import {
  buildCompositionSubjectsForShot,
  createCompositionSolver,
  type CompositionSolveSettings,
  type CompositionSubjectSpec,
} from "./animation/composition";

export type StoryInteractionEvent =
  | ({ type: "talk_and_listen" } & TalkAndListenInstruction)
  | ({ type: "comfort_hug" } & ComfortHugInstruction)
  | ({ type: "handshake" } & HandshakeInstruction)
  | ({ type: "argue_and_flinch" } & ArgueAndFlinchInstruction)
  | ({ type: "approach_and_react" } & ApproachAndReactInstruction)
  | ({ type: "fall_and_concern" } & FallAndConcernInstruction);

export type StoryCharacterSpec = {
  id: string;
  role?: "protagonist" | "partner" | "antagonist" | "supporting";
  /** Asset identifier for the composition layer to resolve, for example `v2/chars/noah_v3_blender.glb`. */
  assetRef?: string;
  /** Existing bound R15 rig reference. Asset loading stays with the composition/application layer. */
  rig: R15Rig;
  height?: number;
  startPos: [number, number, number];
  startYaw?: number;
  radius?: number;
  physics?: {
    stepHeight?: number;
    snapToGround?: number;
    maxSlopeDeg?: number;
  };
  /** Optional deterministic Phase 3 impact/ragdoll/recovery triggers evaluated during the one-time bake. */
  physicsTriggers?: readonly ActorPhysicsTrigger[];
  /** Stateless movement intent sampled during the single scene bake. */
  getIntent?: (time: number, position: [number, number, number], grounded: boolean) => ActorStepIntent;
  emotionSegments?: readonly EmotionSegmentSpec[];
  eyeStyle?: "png" | "cinema_brown" | "cinema_emerald" | "cinema_blue";
  blinkSeed?: number;
};

export type StoryReelSpec = {
  metadata: { id: string; title: string; description?: string };
  frameRate: number;
  /** Deterministic physics bake rate, independent of output frame rate (default 60 Hz). */
  physicsHz?: number;
  duration: number;
  aspect: { width: number; height: number };
  scene: {
    id: string;
    environmentRef?: string;
    environmentRoot?: THREE.Object3D;
    colliders?: readonly StaticEnvColliderSpec[];
  };
  characters: readonly StoryCharacterSpec[];
  dialogue?: readonly DialogueEvent[];
  interactions?: readonly StoryInteractionEvent[];
  storyBeats?: readonly StoryBeatEvent[];
  actionEvents?: readonly ActionInteractionEvent[];
  directingPreferences?: DirectingPreferences;
  continuity?: {
    enabled?: boolean;
    crossingInstructions?: readonly ExplicitCrossingInstruction[];
    directionChanges?: readonly DirectionChangeEvent[];
  };
  composition?: {
    enabled?: boolean;
    importantObjects?: readonly CompositionSubjectSpec[];
    settings?: Partial<CompositionSolveSettings>;
  };
};

export type StoryReelDiagnostic = {
  severity: "error" | "warning" | "info";
  code: string;
  message: string;
  path?: string;
};

export type StoryReelValidation = {
  valid: boolean;
  diagnostics: StoryReelDiagnostic[];
};

export type StoryActorFrame = {
  id: string;
  sample: BakedActorSample;
  /** Null while physics owns the rig in ragdoll mode. */
  pose: RigPose | null;
  facial: FacialEvaluation;
};

export type StoryFrameEvaluation = {
  time: number;
  frame: number;
  actors: Readonly<Record<string, StoryActorFrame>>;
  camera: CameraPoseState;
  directing: UnifiedDirectedEvaluation;
  decision: ReturnType<DirectingPlan["inspectAt"]>;
};

export type StoryPhysicsBakeFactory = typeof createScenePhysicsBake;

export class StoryReelValidationError extends Error {
  readonly diagnostics: readonly StoryReelDiagnostic[];

  constructor(diagnostics: readonly StoryReelDiagnostic[]) {
    super(`StoryReelSpec validation failed: ${diagnostics.map((d) => d.message).join("; ")}`);
    this.name = "StoryReelValidationError";
    this.diagnostics = diagnostics;
  }
}

export class StoryReelRunnerStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StoryReelRunnerStateError";
  }
}

function cloneActorSample(sample: BakedActorSample): BakedActorSample {
  return {
    ...sample,
    pos: [...sample.pos],
    collisions: [...sample.collisions],
    ragdollPose: sample.ragdollPose ? {
      ...sample.ragdollPose,
      rootPos: [...sample.ragdollPose.rootPos],
      rootQuat: [...sample.ragdollPose.rootQuat],
      pelvisQuat: [...sample.ragdollPose.pelvisQuat],
      pelvisWorldPos: [...sample.ragdollPose.pelvisWorldPos],
      pelvisLinVel: [...sample.ragdollPose.pelvisLinVel],
      pelvisAngVel: [...sample.ragdollPose.pelvisAngVel],
      limbLocalQuats: Object.fromEntries(Object.entries(sample.ragdollPose.limbLocalQuats).map(([key, value]) => [key, [...value]])),
    } : undefined,
  } as BakedActorSample;
}

/** Applies all three baked modes (procedural, ragdoll, recovery) consistently to an R15 rig. */
export function applyStoryActorFrameToRig(rig: R15Rig, frame: StoryActorFrame, time: number): void {
  applyCharacterPhysicsToRig(rig, frame.sample, time, (target) => {
    if (frame.pose) applyRigPoseToR15(target, frame.pose);
  });
}

export function validateStoryReelSpec(spec: StoryReelSpec): StoryReelValidation {
  const diagnostics: StoryReelDiagnostic[] = [];
  const add = (code: string, message: string, path?: string, severity: "error" | "warning" | "info" = "error") => diagnostics.push({ severity, code, message, path });
  if (!isObject(spec)) return { valid: false, diagnostics: [{ severity: "error", code: "spec.required", message: "A StoryReelSpec object is required." }] };
  if (!isObject(spec.metadata) || typeof spec.metadata.id !== "string" || !spec.metadata.id.trim()) add("metadata.id", "Project metadata id must be a non-empty string.", "metadata.id");
  if (!isObject(spec.metadata) || typeof spec.metadata.title !== "string" || !spec.metadata.title.trim()) add("metadata.title", "Project metadata title must be a non-empty string.", "metadata.title");
  if (!Number.isFinite(spec.frameRate) || spec.frameRate <= 0) add("frameRate", "Frame rate must be a positive finite number.", "frameRate");
  if (spec.physicsHz !== undefined && (!Number.isFinite(spec.physicsHz) || spec.physicsHz <= 0)) add("physicsHz", "Physics frequency must be a positive finite number.", "physicsHz");
  if (!Number.isFinite(spec.duration) || spec.duration <= 0) add("duration", "Duration must be a positive finite number.", "duration");
  if (!isObject(spec.aspect) || !Number.isFinite(spec.aspect.width) || !Number.isFinite(spec.aspect.height) || spec.aspect.width <= 0 || spec.aspect.height <= 0) add("aspect", "Aspect width and height must be positive finite numbers.", "aspect");
  if (!isObject(spec.scene) || typeof spec.scene.id !== "string" || !spec.scene.id.trim()) add("scene.id", "Scene id must be a non-empty string.", "scene.id");
  if (!isObject(spec.scene) || (!spec.scene.environmentRoot && !Array.isArray(spec.scene.colliders))) add("scene.environment", "Provide a pre-resolved environment root or collider specifications.", "scene");
  if (spec.scene?.environmentRef !== undefined && (typeof spec.scene.environmentRef !== "string" || !spec.scene.environmentRef.trim())) add("scene.environmentRef", "Environment reference must be a non-empty serializable identifier.", "scene.environmentRef");
  const asArray = (value: unknown, label: string): unknown[] => { if (value === undefined) return []; if (!Array.isArray(value)) { add("entry.array", `${label} must be an array.`, label); return []; } return value; };
  const sceneColliders = asArray(spec.scene?.colliders, "scene.colliders");
  for (let i=0;i<sceneColliders.length;i++) {
    const collider=sceneColliders[i];
    if (!isObject(collider) || typeof collider.id!=="string" || typeof collider.role!=="string" || typeof collider.shape!=="string" || !Array.isArray(collider.position) || collider.position.length!==3 || !Array.isArray(collider.rotation) || collider.rotation.length!==4) add("entry.invalid", "Collider entry needs id, role, shape, position and rotation fields.", `scene.colliders[${i}]`);
  }
  if (spec.continuity !== undefined && !isObject(spec.continuity)) add("entry.invalid", "Continuity options must be an object.", "continuity");
  if (isObject(spec.continuity)) {
    for (const key of ["crossingInstructions", "directionChanges"]) { const list=asArray((spec.continuity as any)[key],`continuity.${key}`); for(let i=0;i<list.length;i++) if(!isObject(list[i])) add("entry.invalid", "Continuity event must be an object.", `continuity.${key}[${i}]`); }
  }
  if (spec.composition !== undefined && !isObject(spec.composition)) add("entry.invalid", "Composition options must be an object.", "composition");
  if (isObject(spec.composition)) { const objects=asArray(spec.composition.importantObjects,"composition.importantObjects"); for(let i=0;i<objects.length;i++) if(!isObject(objects[i])) add("entry.invalid", "Composition subject must be an object.", `composition.importantObjects[${i}]`); }
  const chars = asArray(spec.characters, "characters");
  if (!chars.length) add("characters.required", "At least one character is required.", "characters");
  const ids = new Set<string>();
  for (let i=0;i<chars.length;i++) {
    const c=chars[i], path=`characters[${i}]`;
    if (!isObject(c)) { add("entry.invalid", "Character entry must be an object.", path); continue; }
    if (typeof c.id !== "string" || !c.id.trim()) add("character.id", "Character id must be a non-empty string.", `${path}.id`);
    else if (ids.has(c.id)) add("character.duplicate", `Duplicate character id "${c.id}".`, `${path}.id`); else ids.add(c.id);
    if (!c.rig) add("character.rig", `Character "${c.id || i}" requires a pre-resolved R15 rig; assetRef is only a serializable identifier.`, `${path}.rig`);
    if (c.assetRef !== undefined && (typeof c.assetRef !== "string" || !c.assetRef.trim())) add("character.assetRef", "Asset reference must be a non-empty serializable identifier.", `${path}.assetRef`);
    if (!Array.isArray(c.startPos) || c.startPos.length!==3 || c.startPos.some((v:any)=>!Number.isFinite(v))) add("character.position", "Character needs a finite three-value start position.", `${path}.startPos`);
    if (c.physicsTriggers !== undefined && !Array.isArray(c.physicsTriggers)) add("entry.array", "Physics triggers must be an array.", `${path}.physicsTriggers`);
    if (Array.isArray(c.physicsTriggers)) for (let j=0;j<c.physicsTriggers.length;j++) {
      const trigger=c.physicsTriggers[j] as any, triggerPath=`${path}.physicsTriggers[${j}]`;
      if(!isObject(trigger)||!Number.isFinite(trigger.at)||trigger.at<0||trigger.at>spec.duration||!["impact","ragdoll","recover"].includes(trigger.kind)) add("physics.trigger","Physics trigger must have a supported kind and timestamp within the reel.",triggerPath);
      else if(trigger.kind==="impact"&&(!Array.isArray(trigger.impulse)||trigger.impulse.length!==3||trigger.impulse.some((v:any)=>!Number.isFinite(v)))) add("physics.trigger","Impact trigger needs a finite three-value impulse.",`${triggerPath}.impulse`);
      else if(trigger.kind==="recover"&&trigger.duration!==undefined&&(!Number.isFinite(trigger.duration)||trigger.duration<=0)) add("physics.trigger","Recovery duration must be positive and finite.",`${triggerPath}.duration`);
    }
    const emotions=asArray(c.emotionSegments,`${path}.emotionSegments`);
    for(let j=0;j<emotions.length;j++){const e=emotions[j];if(!isObject(e)||!Number.isFinite(e.start)||e.start<0||e.start>spec.duration||!Number.isFinite(e.intensity??1)||(e.intensity??1)<0||(e.intensity??1)>1)add("character.emotion","Emotion segment has invalid timing or intensity.",`${path}.emotionSegments[${j}]`);}
  }
  const validTime=(t:unknown)=>typeof t==="number"&&Number.isFinite(t)&&t>=0&&t<=spec.duration;
  const eventIds=new Set<string>();
  const checkId=(e:Record<string,any>,path:string)=>{if(e.id===undefined)return;if(typeof e.id!=="string"||!e.id.trim())add("event.id","Event id must be a non-empty string when provided.",`${path}.id`);else if(eventIds.has(e.id))add("event.duplicate",`Duplicate event id "${e.id}".`,`${path}.id`);else eventIds.add(e.id);};
  const dialogue=asArray(spec.dialogue,"dialogue");
  const spoken=new Map<string,Array<{start:number;end:number;path:string}>>();
  for(let i=0;i<dialogue.length;i++){const d=dialogue[i],path=`dialogue[${i}]`;if(!isObject(d)){add("entry.invalid","Dialogue entry must be an object.",path);continue;}checkId(d,path);if(!validTime(d.start)||!validTime(d.end)||d.end<=d.start)add("dialogue.time","Dialogue needs a positive interval within reel duration.",path);if(typeof d.speakerId!=="string"||!ids.has(d.speakerId))add("dialogue.speaker",`Unknown dialogue speaker "${String(d.speakerId)}".`,`${path}.speakerId`);if(d.listenerId!==undefined&&(typeof d.listenerId!=="string"||!ids.has(d.listenerId)))add("dialogue.listener",`Unknown dialogue listener "${String(d.listenerId)}".`,`${path}.listenerId`);if(typeof d.speakerId==="string"&&Number.isFinite(d.start)&&Number.isFinite(d.end)){const list=spoken.get(d.speakerId)??[];list.push({start:d.start,end:d.end,path});spoken.set(d.speakerId,list);}}
  for(const [speaker,lines] of spoken){
    lines.sort((a,b)=>a.start-b.start);
    let furthest=lines[0];
    for(let i=1;i<lines.length;i++){
      if(lines[i].start<furthest.end)add("dialogue.overlap",`Dialogue overlaps for speaker "${speaker}".`,lines[i].path);
      if(lines[i].end>furthest.end)furthest=lines[i];
    }
  }
  const interactions=asArray(spec.interactions,"interactions");
  for(let i=0;i<interactions.length;i++){const e=interactions[i],path=`interactions[${i}]`;if(!isObject(e)){add("entry.invalid","Interaction entry must be an object.",path);continue;}checkId(e,path);let participants:unknown[]=[];if(e.type==="talk_and_listen")participants=[e.speakerId,e.listenerId];else if(e.type==="comfort_hug")participants=[e.comforterId,e.recipientId];else if(e.type==="handshake")participants=[e.actorAId,e.actorBId];else if(e.type==="argue_and_flinch")participants=[e.aggressorId,e.targetId];else if(e.type==="approach_and_react")participants=[e.approacherId,e.reactorId];else if(e.type==="fall_and_concern")participants=[e.victimId,e.helperId];else add("interaction.type",`Unsupported interaction type "${String(e.type)}".`,`${path}.type`);for(const id of participants)if(typeof id!=="string"||!ids.has(id))add("interaction.actor",`Unknown interaction participant "${String(id)}".`,path);if(!validTime(e.start)||!Number.isFinite(e.duration)||e.duration<=0||e.start+e.duration>spec.duration+1e-6)add("interaction.time","Interaction needs a positive interval within reel duration.",path);}
  const actions=asArray(spec.actionEvents,"actionEvents"),beats=asArray(spec.storyBeats,"storyBeats");
  for(const [label,events] of [["storyBeats",beats],["actionEvents",actions]] as const)for(let i=0;i<events.length;i++){const e=events[i],path=`${label}[${i}]`;if(!isObject(e)){add("entry.invalid",`${label} entry must be an object.`,path);continue;}checkId(e,path);if(!validTime(e.start)||(label==="storyBeats"&&!validTime(e.end))||(e.end!==undefined&&(!validTime(e.end)||e.end<e.start)))add("event.time",`${label} event has invalid timing.`,path);for(const key of ["primaryCharacterId","secondaryCharacterId","actorId","targetId"]){if(e[key]!==undefined&&(typeof e[key]!=="string"||!ids.has(e[key])))add("event.actor",`Unknown character "${String(e[key])}".`,`${path}.${key}`);}if(label==="actionEvents"){if(typeof e.actorId!=="string"||!ids.has(e.actorId))add("event.actor","Action event requires a known actorId.",`${path}.actorId`);if(["hug","handshake","argue","approach","fall"].includes(String(e.kind))&&(typeof e.targetId!=="string"||!ids.has(e.targetId)))add("event.actor",`Action kind "${String(e.kind)}" requires a known targetId.`,`${path}.targetId`);if(e.duration!==undefined&&(!Number.isFinite(e.duration)||e.duration<=0))add("action.duration","Action duration must be a positive finite number.",`${path}.duration`);if(e.duration!==undefined&&Number.isFinite(e.start)&&e.start+e.duration>spec.duration+1e-6)add("event.time","Action duration extends beyond reel duration.",path);const supported=["point","flinch","hug","handshake","argue","approach","fall"].includes(String(e.kind));if(["discovery","reveal"].includes(String(e.kind)))add("action.directing_only",`Action kind "${String(e.kind)}" affects directing only and has no character animation.`,path,"warning");else if(!supported)add("action.unsupported",`Action kind "${String(e.kind)}" is not animated by Phase 6A.`,path,"warning");}}
  return {valid:!diagnostics.some(d=>d.severity==="error"),diagnostics};
}
function isObject(value: unknown): value is Record<string, any> { return value !== null && typeof value === "object" && !Array.isArray(value); }

type CharacterRuntime = {
  spec: StoryCharacterSpec;
  anim: CharacterAnimationController;
  emotion: EmotionController;
  facial: FacialController;
  locomotion: LocomotionController | null;
};

export class StoryTimelineRunner {
  readonly spec: StoryReelSpec;
  readonly aspectInfo: CameraAspectInfo;
  readonly physicsBake: ScenePhysicsBake;
  readonly directingPlan: DirectingPlan;
  readonly diagnostics: StoryReelDiagnostic[];
  private readonly runtimes: ReadonlyMap<string, CharacterRuntime>;
  private readonly originalCamera: ReturnType<typeof createCameraController>;
  private readonly continuityCamera: ReturnType<typeof createCameraController>;
  private readonly continuityResult;
  private readonly envColliders: readonly StaticEnvColliderSpec[];
  private readonly directingInput: DirectingSceneInput;
  private readonly compositionSolver: ReturnType<typeof createCompositionSolver>;
  private disposed = false;

  private constructor(args: {
    spec: StoryReelSpec;
    aspectInfo: CameraAspectInfo;
    physicsBake: ScenePhysicsBake;
    runtimes: Map<string, CharacterRuntime>;
    directingPlan: DirectingPlan;
    continuityResult: ReturnType<ReturnType<typeof createIntelligentDirector>["applyContinuityToPlan"]>;
    diagnostics: StoryReelDiagnostic[];
    envColliders: readonly StaticEnvColliderSpec[];
    directingInput: DirectingSceneInput;
    originalCamera: ReturnType<typeof createCameraController>;
    continuityCamera: ReturnType<typeof createCameraController>;
    compositionSolver: ReturnType<typeof createCompositionSolver>;
  }) {
    this.spec = args.spec;
    this.aspectInfo = args.aspectInfo;
    this.physicsBake = args.physicsBake;
    this.runtimes = args.runtimes;
    this.directingPlan = args.directingPlan;
    this.continuityResult = args.continuityResult;
    this.diagnostics = args.diagnostics;
    this.envColliders = args.envColliders;
    this.directingInput = args.directingInput;
    this.originalCamera = args.originalCamera;
    this.continuityCamera = args.continuityCamera;
    this.compositionSolver = args.compositionSolver;
  }

  static async prepare(spec: StoryReelSpec, options: { physicsBakeFactory?: StoryPhysicsBakeFactory } = {}): Promise<StoryTimelineRunner> {
    const validation = validateStoryReelSpec(spec);
    if (!validation.valid) throw new StoryReelValidationError(validation.diagnostics);
    const aspectInfo = { ...spec.aspect, aspect: spec.aspect.width / spec.aspect.height, isPortrait: spec.aspect.height > spec.aspect.width, isLandscape: spec.aspect.width >= spec.aspect.height };
    const envColliders = spec.scene.colliders ? [...spec.scene.colliders] : buildStaticEnvironmentColliders(spec.scene.environmentRoot!).specs;
    const runtimes = new Map<string, CharacterRuntime>();
    const diagnostics: StoryReelDiagnostic[] = validation.diagnostics.filter((d) => d.severity === "warning");

    // Controllers needed by the bake are created before Rapier evaluates the actors.
    for (const character of spec.characters) {
      const anim = createCharacterAnimationController();
      const emotion = createEmotionController();
      for (const segment of character.emotionSegments ?? []) emotion.addEmotion(segment);
      emotion.attachToController(anim, { start: 0, duration: spec.duration, layer: 1, priority: 1 });
      const facial = createFacialController({ speakerId: character.id, eyeStyle: character.eyeStyle, blinkSeed: character.blinkSeed ?? 0 });
      facial.syncWithEmotionController(emotion);
      runtimes.set(character.id, { spec: character, anim, emotion, facial, locomotion: null });
    }

    const bakeFactory = options.physicsBakeFactory ?? createScenePhysicsBake;
    const physicsBake = await bakeFactory({
      duration: spec.duration,
      fps: spec.physicsHz ?? 60,
      subSteps: 1,
      envColliders,
      actors: spec.characters.map((c) => ({
        id: c.id,
        startPos: [...c.startPos] as [number, number, number],
        startYaw: c.startYaw,
        radius: c.radius,
        height: c.height,
        stepHeight: c.physics?.stepHeight,
        snapToGround: c.physics?.snapToGround,
        maxSlopeDeg: c.physics?.maxSlopeDeg,
        triggers: c.physicsTriggers ? [...c.physicsTriggers] : undefined,
        rig: c.rig,
        evaluatePose: runtimes.get(c.id)!.anim.toPoseEvaluator(),
        getIntent: c.getIntent ?? (() => ({ targetXZ: [c.startPos[0], c.startPos[2]], speed: 0, faceYaw: c.startYaw ?? 0 })),
      })),
    });

    // Locomotion depends on baked tracks; interactions depend on all actor controllers and samples.
    for (const [id, runtime] of runtimes) {
      runtime.locomotion = createLocomotionController({ actorTrack: physicsBake.getActorTrack(id), fps: physicsBake.fps, envColliders });
      runtime.anim.setCustomBaseEvaluator(runtime.locomotion.evaluatePose);
    }
    const interactionCoordinator = createInteractionCoordinator();
    for (const [id, runtime] of runtimes) interactionCoordinator.registerActor({
      id, rig: runtime.spec.rig, animCtl: runtime.anim, emotionCtl: runtime.emotion, facialCtl: runtime.facial,
      getSample: (time) => physicsBake.sampleActor(id, time),
    });
    for (const event of spec.interactions ?? []) {
      if (event.type === "talk_and_listen") interactionCoordinator.scheduleTalkAndListen(event);
      else if (event.type === "comfort_hug") interactionCoordinator.scheduleComfortHug(event);
      else if (event.type === "handshake") interactionCoordinator.scheduleHandshake(event);
      else if (event.type === "argue_and_flinch") interactionCoordinator.scheduleArgueAndFlinch(event);
      else if (event.type === "approach_and_react") interactionCoordinator.scheduleApproachAndReact(event);
      else interactionCoordinator.scheduleFallAndConcern(event);
    }
    for (const event of spec.actionEvents ?? []) {
      const duration = event.duration ?? (event.end !== undefined ? event.end - event.start : undefined);
      const runtime = runtimes.get(event.actorId);
      if (event.kind === "point" && runtime) runtime.anim.addAction(createPointAction({ id: event.id ?? `story_point_${event.actorId}_${event.start}`, start: event.start, duration, targetWorld: event.worldTarget, intensity: event.intensity }));
      else if (event.kind === "flinch" && runtime) runtime.anim.addAction(createFlinchAction({ id: event.id ?? `story_flinch_${event.actorId}_${event.start}`, start: event.start, duration, intensity: event.intensity }));
      else if (event.kind === "hug" && event.targetId) interactionCoordinator.scheduleComfortHug({ id: event.id, comforterId: event.actorId, recipientId: event.targetId, start: event.start, duration: duration ?? 1.8, comforterEmotion: event.emotion });
      else if (event.kind === "handshake" && event.targetId) interactionCoordinator.scheduleHandshake({ id: event.id, actorAId: event.actorId, actorBId: event.targetId, start: event.start, duration: duration ?? 1.8 });
      else if (event.kind === "argue" && event.targetId) interactionCoordinator.scheduleArgueAndFlinch({ id: event.id, aggressorId: event.actorId, targetId: event.targetId, start: event.start, duration: duration ?? 2.0 });
      else if (event.kind === "approach" && event.targetId) interactionCoordinator.scheduleApproachAndReact({ id: event.id, approacherId: event.actorId, reactorId: event.targetId, start: event.start, duration: duration ?? 2.0 });
      else if (event.kind === "fall" && event.targetId) interactionCoordinator.scheduleFallAndConcern({ id: event.id, victimId: event.actorId, helperId: event.targetId, start: event.start, duration: duration ?? 2.0, fallAt: event.start });
    }
    for (const dialogue of spec.dialogue ?? []) {
      if (!dialogue.text) continue;
      const alreadyCompiled = (spec.interactions ?? []).some((i) => i.type === "talk_and_listen" && i.speakerId === dialogue.speakerId && i.dialogue === dialogue.text && Math.abs(i.start - dialogue.start) < 0.02);
      if (!alreadyCompiled) runtimes.get(dialogue.speakerId)!.facial.lipSync.addSentence(dialogue.text, dialogue.start, dialogue.end);
      if (dialogue.emotion) runtimes.get(dialogue.speakerId)!.emotion.addEmotion({ emotion: dialogue.emotion, intensity: dialogue.emotionIntensity ?? 0.8, start: dialogue.start, fadeDuration: 0.3 });
    }

    const directingCharacters = spec.characters.map((c) => {
      const runtime = runtimes.get(c.id)!;
      return {
        id: c.id, role: c.role, rig: c.rig, height: c.height ?? 1.8, emotionCtl: runtime.emotion, facialCtl: runtime.facial,
        getSample: (time: number) => physicsBake.sampleActor(c.id, time),
        getYaw: (time: number) => physicsBake.sampleActor(c.id, time)?.yaw ?? c.startYaw ?? 0,
      };
    });
    const directingInput: DirectingSceneInput = {
      characters: directingCharacters,
      dialogue: spec.dialogue,
      interactions: spec.actionEvents,
      storyBeats: spec.storyBeats,
      sceneDuration: spec.duration,
      preferences: spec.directingPreferences,
    };
    const director = createIntelligentDirector({ aspect: spec.aspect });
    const directingPlan = director.generatePlan(directingInput);
    const continuityResult = director.applyContinuityToPlan(null, directingPlan, directingInput, {
      enabled: spec.continuity?.enabled ?? true,
      crossingInstructions: spec.continuity?.crossingInstructions,
      directionChanges: spec.continuity?.directionChanges,
    });
    const originalCamera = createCameraController({ defaultAspect: aspectInfo });
    originalCamera.registerClips(directingPlan.cameraClips);
    const continuityCamera = createCameraController({ defaultAspect: aspectInfo });
    continuityCamera.registerClips(continuityResult.cameraClips);
    const compositionSolver = createCompositionSolver({ aspect: aspectInfo, settings: spec.composition?.settings });
    diagnostics.push({ severity: "info", code: "physics.baked", message: `Scene physics baked once at ${physicsBake.fps} Hz for ${physicsBake.duration.toFixed(2)} seconds.` });
    return new StoryTimelineRunner({ spec, aspectInfo, physicsBake, runtimes, directingPlan, continuityResult, diagnostics, envColliders, directingInput, originalCamera, continuityCamera, compositionSolver });
  }

  evaluateAt(time: number): StoryFrameEvaluation {
    if (this.disposed) throw new StoryReelRunnerStateError("Cannot evaluate a disposed StoryTimelineRunner.");
    if (!Number.isFinite(time) || time < 0 || time > this.spec.duration) throw new RangeError(`Timestamp ${time} is outside [0, ${this.spec.duration}].`);
    const actors: Record<string, StoryActorFrame> = {};
    for (const [id, runtime] of this.runtimes) {
      const sampled = this.physicsBake.sampleActor(id, time);
      if (!sampled) throw new StoryReelRunnerStateError(`Physics bake has no actor sample for "${id}" at ${time}.`);
      const sample = cloneActorSample(sampled);
      const pose = sample.mode === "ragdoll" ? null : copyRigPose(createNeutralRigPose(), runtime.anim.evaluateToPose(runtime.spec.rig, time, sample));
      const facial = runtime.facial.evaluate(time, { rig: runtime.spec.rig, physicsSample: sample });
      actors[id] = { id, sample, pose, facial };
    }
    const decision = this.directingPlan.inspectAt(time);
    const originalPose = this.originalCamera.evaluate(time, this.aspectInfo);
    const continuityEnabled = this.spec.continuity?.enabled ?? true;
    const continuityPose = continuityEnabled ? this.continuityCamera.evaluate(time, this.aspectInfo) : cloneCameraPose(originalPose);
    const continuityInspection = continuityEnabled ? this.continuityResult.inspectAt(time) : null;
    const compositionEnabled = this.spec.composition?.enabled ?? true;
    let compositionResult: UnifiedDirectedEvaluation["compositionResult"] = null;
    let correctedPose = cloneCameraPose(continuityPose);
    if (compositionEnabled) {
      const { subjects, sceneCharacters } = buildCompositionSubjectsForShot({
        shotType: decision?.shotType,
        primaryId: decision?.primarySubjectId ?? this.spec.characters[0]?.id,
        secondaryId: decision?.secondarySubjectId ?? null,
        worldTarget: decision?.worldTarget ?? null,
        characters: this.directingInput.characters.map((character) => ({ id: character.id, target: character, height: character.height })),
        importantObjects: this.spec.composition?.importantObjects,
        time,
      });
      compositionResult = this.compositionSolver.solve({
        cameraPose: continuityPose,
        subjects,
        environmentColliders: this.envColliders,
        sceneCharacters,
        time,
        aspect: this.aspectInfo,
        shotHint: decision?.shotType,
      });
      correctedPose = compositionResult.correctedPose;
    }
    const directing: UnifiedDirectedEvaluation = {
      time,
      decision,
      originalPose,
      continuityPose,
      correctedPose,
      continuityApplied: continuityEnabled,
      continuityInspection,
      continuityResult: this.continuityResult,
      compositionApplied: compositionEnabled,
      compositionResult,
    };
    return { time, frame: Math.round(time * this.spec.frameRate), actors, camera: directing.correctedPose, directing, decision: directing.decision };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
  }

  get isDisposed(): boolean { return this.disposed; }
}

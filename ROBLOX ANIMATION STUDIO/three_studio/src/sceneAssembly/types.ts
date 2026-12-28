import type * as THREE from "three";
import type { StaticEnvColliderSpec } from "../envColliders";
import type { AssetDiagnostic, AssetRecord, Vec3 } from "../assets/types";
import type { SceneAssetManifest } from "../assets/manifest/assetManifest";
import type { SceneVisualBrief } from "../sceneDirector/types";
import type { R15Rig } from "../characterAnim";
import type { BlenderHDFaceRig } from "../comicFace2D";
import type {
  CharacterHairRig,
  HairGeometryLibraryLike,
  HairStylePreset,
  HairWindConfig,
} from "../animation/hair";
import type { StoryAspect, StoryPlan, StoryRuntimeBindings } from "../story/types";
import type { DirectingPreferences, DirectingShotFamily } from "../animation/directing";

export type AssemblyEnvironmentKind =
  | "abandoned_classroom"
  | "classroom"
  | "hallway_connected"
  | "clubhouse_interior"
  | "courtyard_outdoor"
  | "custom";

export type PlacementAnchorType =
  | "ground"
  | "surface"
  | "under_surface"
  | "wall_mount"
  | "ceiling_mount"
  | "relative";

export type WorldBoxBounds = {
  min: Vec3;
  max: Vec3;
  size: Vec3;
};

export type PlacedAssetSpec = {
  id: string;
  needId: string;
  assetId: string;
  filePath: string;
  kind: "architecture" | "furniture" | "prop" | "lighting" | "vegetation";
  physicsRole: "floor" | "wall" | "stairs" | "furniture" | "vehicle" | "prop" | "ignore";
  zoneId: string;
  position: Vec3;
  rotationY: number;
  rotation?: Vec3;
  scale: Vec3;
  localBounds: WorldBoxBounds;
  worldBounds: WorldBoxBounds;
  anchor: PlacementAnchorType;
  parentId?: string;
  relationshipTag?: string;
  castShadow: boolean;
  receiveShadow: boolean;
  isProceduralSupplement?: boolean;
};

export type CharacterStance = "standing" | "seated_at_desk" | "entering" | "conversing";

export type PlacedCharacterSpec = {
  id: string;
  role: "protagonist" | "partner" | "antagonist" | "supporting";
  assetId: string;
  filePath: string;
  zoneId: string;
  position: Vec3;
  yaw: number;
  height: number;
  radius: number;
  stance: CharacterStance;
  facingTargetId?: string;
  lookAtWorld?: Vec3;
  anchorObjectId?: string;
};

export type DoorwayOpeningSpec = {
  id: string;
  zoneAId: string;
  zoneBId: string;
  center: Vec3;
  width: number;
  height: number;
  axis: "x" | "z";
};

export type ConnectedSpaceZone = {
  id: string;
  label: string;
  kind: "indoor" | "outdoor";
  boundsMin: Vec3;
  boundsMax: Vec3;
  floorY: number;
  ceilingY?: number;
  enclosedShellAssetId?: string;
  doorwayOpenings: readonly DoorwayOpeningSpec[];
};

export type PracticalLightSpec = {
  id: string;
  attachedAssetId: string;
  kind: "point" | "spot";
  position: Vec3;
  target?: Vec3;
  colorHex: string;
  intensity: number;
  distance: number;
  decay: number;
  castShadow: boolean;
  flickerSpeed?: number;
};

export type LightingRigPlan = {
  timeOfDay: "dawn" | "day" | "sunset" | "night" | "midnight" | "overcast";
  mood: string;
  skyPreset: string;
  skyFilePath: string;
  fogColorHex: string;
  fogDensity: number;
  exposure: number;
  skyBgIntensity: number;
  skyEnvIntensity: number;
  ambientSkyHex: string;
  ambientGroundHex: string;
  ambientIntensity: number;
  keyLight: {
    colorHex: string;
    intensity: number;
    position: Vec3;
    target: Vec3;
    castShadow: boolean;
  };
  fillLight: {
    colorHex: string;
    intensity: number;
    position: Vec3;
  };
  rimLight?: {
    colorHex: string;
    intensity: number;
    position: Vec3;
    target: Vec3;
    angleRad: number;
    penumbra: number;
  };
  practicalLights: readonly PracticalLightSpec[];
};

export type EnvironmentDressingPlan = {
  floorSurfaceAssetId: string;
  floorTexturePath: string;
  floorRepeat: [number, number];
  particleMode: "none" | "dust" | "embers";
  particleCount: number;
  particleColorHex: string;
  particleBoundsMin: Vec3;
  particleBoundsMax: Vec3;
};

export type CameraStagingCheck = {
  shotId: string;
  shotType: DirectingShotFamily;
  subjectIds: readonly string[];
  estimatedCameraPos: Vec3;
  targetPos: Vec3;
  visibleSubjects: readonly string[];
  occludedSubjects: readonly string[];
  adjustedForSightline: boolean;
};

export type SpatialValidationIssue = {
  severity: "error" | "warning";
  code: string;
  message: string;
  objectIds: readonly string[];
};

export type SceneAssemblyValidation = {
  valid: boolean;
  groundingPassed: boolean;
  intersectionPassed: boolean;
  containmentPassed: boolean;
  clearancePassed: boolean;
  cameraSightlinesPassed: boolean;
  issues: readonly SpatialValidationIssue[];
};

export type SceneAssemblyPlan = {
  schemaVersion: "1.0.0";
  assemblyId: string;
  assemblyHash: string;
  storyId: string;
  sceneId: string;
  manifestId: string;
  manifestHash: string;
  seed: number;
  aspect: StoryAspect;
  environmentKind: AssemblyEnvironmentKind;
  zones: readonly ConnectedSpaceZone[];
  architecture: readonly PlacedAssetSpec[];
  furniture: readonly PlacedAssetSpec[];
  props: readonly PlacedAssetSpec[];
  lighting: LightingRigPlan;
  dressing: EnvironmentDressingPlan;
  characters: readonly PlacedCharacterSpec[];
  colliders: readonly StaticEnvColliderSpec[];
  cameraChecks: readonly CameraStagingCheck[];
  importantCompositionObjects: readonly {
    id: string;
    center: Vec3;
    radius: number;
    height: number;
    priority: number;
  }[];
  directingPreferences?: DirectingPreferences;
  validation: SceneAssemblyValidation;
  diagnostics: readonly AssetDiagnostic[];
};

export const DEFAULT_GROUND_TOLERANCE_M = 0.04;
export const DEFAULT_INTERSECTION_TOLERANCE_M = 0.025;
export const DEFAULT_MIN_CHARACTER_SEPARATION_M = 0.72;
export const DEFAULT_WALL_MOUNT_CONTACT_TOLERANCE_M = 0.18;

export type SceneAssemblyConfig = {
  seed?: number;
  strict?: boolean;
  environmentKindOverride?: AssemblyEnvironmentKind;
  connectedHallway?: boolean;
  verifyManifestOnDisk?: boolean;
  manifestRootDir?: string;
  diskIntegrityVerifier?: (
    manifest: SceneAssetManifest,
    rootDir: string,
  ) => { ok: boolean; diagnostics: readonly AssetDiagnostic[] };
  allowSyntheticBoundsFallback?: boolean;
  groundToleranceM?: number;
  intersectionToleranceM?: number;
  minCharacterSeparationM?: number;
  allowConditionFallback?: boolean;
  characterDimensions?: Readonly<Record<string, { height?: number; radius?: number }>>;
};

export type LoadedGlbInstance = {
  object: THREE.Object3D;
};

export type LoadedCharacterRuntime = {
  rig: R15Rig;
  face: BlenderHDFaceRig | null;
  hair?: CharacterHairRig | null;
};

export type BuildSceneRuntimeOptions = {
  enableDynamicHair?: boolean;
  hairPresetsByCharacter?: Readonly<Record<string, HairStylePreset>>;
  hairWind?: HairWindConfig;
};

export interface AssemblyThreeAssetLoader {
  loadGlb(filePath: string): Promise<THREE.Object3D>;
  loadCharacterRig(character: PlacedCharacterSpec): Promise<LoadedCharacterRuntime>;
  loadHdrSky?(skyFilePath: string): Promise<{ bg: THREE.Texture; env: THREE.Texture; dispose?: () => void }>;
  loadPbrTextures?(diffFilePath: string, repeatX: number, repeatY: number): Promise<{
    map: THREE.Texture;
    normalMap?: THREE.Texture;
    roughnessMap?: THREE.Texture;
    dispose?: () => void;
  }>;
}

export type AssembledSceneRuntime = {
  plan: SceneAssemblyPlan;
  threeScene: THREE.Scene;
  environmentRoot: THREE.Group;
  architectureGroup: THREE.Group;
  furnitureGroup: THREE.Group;
  propsGroup: THREE.Group;
  lightingGroup: THREE.Group;
  dressingGroup: THREE.Group;
  colliders: readonly StaticEnvColliderSpec[];
  objectsById: ReadonlyMap<string, THREE.Object3D>;
  charactersById: ReadonlyMap<string, LoadedCharacterRuntime>;
  flickerLights: readonly { light: THREE.PointLight; baseIntensity: number; speed: number; seed: number }[];
  dustSystem?: { points: THREE.Points; baseY: Float32Array };
  hairLibrary?: HairGeometryLibraryLike;
  runtimeBindings: StoryRuntimeBindings;
  dispose: () => void;
};

export type AssembleScenePlanInput = {
  storyPlan: StoryPlan;
  sceneId?: string;
  brief: SceneVisualBrief;
  manifest: SceneAssetManifest;
  registry?: { get(id: string): AssetRecord | undefined; list(): AssetRecord[] };
  config?: SceneAssemblyConfig;
};

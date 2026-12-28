import * as THREE from "three";
import type { R15Rig } from "../../characterAnim";
import type { Vec3Tuple } from "../camera/cameraTypes";
import { createHairGeometryLibrary } from "./hairGeometry";
import { evaluateHairDynamicsAt } from "./hairDynamics";
import type {
  CharacterHairRig,
  HairGeometryLibraryLike,
  HairMeshStats,
  HairMotionSample,
  HairPivotGroupMap,
  HairRigAttachmentOptions,
  HairStylePreset,
  HairWindConfig,
  HeadKinematicsSample,
  HeadMeasuredBounds,
} from "./hairTypes";

const DEFAULT_HEAD_BOX_MIN: Vec3Tuple = [-0.345, 0.08, -0.345];
const DEFAULT_HEAD_BOX_MAX: Vec3Tuple = [0.345, 0.695, 0.345];

/** Legacy rigid hair mesh matcher matching `realismEngine.ts` / `comicFace2D.ts` conventions (preserves headbands/brows). */
export function isLegacyHairNodeName(name: string): boolean {
  if (!name) return false;
  if (/Hairband|Headband|Scarf|Brow|Eye|Ear|Neck|Band/i.test(name)) return false;
  return /Spike_|Hair|WaveLock|Bang_|Bun/i.test(name);
}

/** Deterministic character-slug preset mapper covering existing V2 studio cast. */
export function inferHairPresetForCharacter(characterIdOrPath: string): HairStylePreset {
  const s = characterIdOrPath.toLowerCase();
  if (/amy|lucy|mom|girl|student_f|town_f|grandma|elder_woman/.test(s)) return "long_layered";
  if (/milo|cinema_boy|young_noah|younger_brother/.test(s)) return "messy_fringe";
  if (/ben|noah/.test(s)) return "side_parted";
  if (/rival|hero|action/.test(s)) return "spiky_hero";
  if (/friend3|curly/.test(s)) return "curly_stylized";
  if (/friend2|tousled|student_g/.test(s)) return "medium_tousled";
  return "short_layered";
}

/** Inspects `headJ` children to measure accurate local head ellipsoid & extract legacy hair color swatch. */
export function inspectHeadForHairAttachment(headJ: THREE.Object3D | null): {
  bounds: HeadMeasuredBounds;
  detectedHairHex: string;
  legacyMeshes: THREE.Mesh[];
} {
  const legacyMeshes: THREE.Mesh[] = [];
  let detectedHairHex = "#4b3122";
  let foundHairColor = false;

  const headBox = new THREE.Box3();
  const invHead = new THREE.Matrix4();
  const relMat = new THREE.Matrix4();
  const tempBox = new THREE.Box3();

  if (headJ) {
    headJ.updateWorldMatrix(true, true);
    invHead.copy(headJ.matrixWorld).invert();

    headJ.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (isLegacyHairNodeName(mesh.name)) {
        legacyMeshes.push(mesh);
        if (!foundHairColor) {
          const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
          const std = mat as THREE.MeshStandardMaterial | undefined;
          if (std && std.color) {
            // Avoid pure white base texture tint when texture holds dark brown pigment
            const lum = std.color.r * 0.299 + std.color.g * 0.587 + std.color.b * 0.114;
            if (lum < 0.85 || !std.map) {
              detectedHairHex = `#${std.color.getHexString()}`;
              foundHairColor = true;
            }
          }
        }
        return;
      }
      if (/Head$/i.test(mesh.name) || /_Head$/i.test(mesh.name) || /HeadMesh/i.test(mesh.name)) {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        if (mesh.geometry.boundingBox) {
          // Single combined headJ-local transform avoids AABB inflation when character is rotated in world space
          relMat.multiplyMatrices(invHead, mesh.matrixWorld);
          tempBox.copy(mesh.geometry.boundingBox).applyMatrix4(relMat);
          headBox.union(tempBox);
        }
      }
    });
  }

  const min: Vec3Tuple = !headBox.isEmpty()
    ? [headBox.min.x, headBox.min.y, headBox.min.z]
    : [...DEFAULT_HEAD_BOX_MIN];
  const max: Vec3Tuple = !headBox.isEmpty()
    ? [headBox.max.x, headBox.max.y, headBox.max.z]
    : [...DEFAULT_HEAD_BOX_MAX];

  const center: Vec3Tuple = [
    (min[0] + max[0]) * 0.5,
    (min[1] + max[1]) * 0.5,
    (min[2] + max[2]) * 0.5,
  ];
  const halfExtents: Vec3Tuple = [
    Math.max(0.22, (max[0] - min[0]) * 0.5),
    Math.max(0.22, (max[1] - min[1]) * 0.5),
    Math.max(0.22, (max[2] - min[2]) * 0.5),
  ];

  return { bounds: { min, max, center, halfExtents }, detectedHairHex, legacyMeshes };
}

function buildHeadScaleKey(halfExtents: Vec3Tuple): string {
  return `${Math.round(halfExtents[0] * 100)}_${Math.round(halfExtents[1] * 100)}_${Math.round(halfExtents[2] * 100)}`;
}

/**
 * Replaces rigid block hair on an R15 rig non-destructively with stylized, layered dynamic geometry
 * calibrated to measured `HeadJ` bounds and driven deterministically via `evaluateAndApply`.
 */
export function attachDynamicHairToRig(
  rig: R15Rig,
  options: HairRigAttachmentOptions = {},
): CharacterHairRig {
  const preset: HairStylePreset =
    options.preset ?? inferHairPresetForCharacter(rig.root.name || "character");
  const ownsLibrary = !options.library;
  const library: HairGeometryLibraryLike = options.library ?? createHairGeometryLibrary();

  const { bounds, detectedHairHex, legacyMeshes } = inspectHeadForHairAttachment(rig.headJ);
  const baseColorHex = options.colorHex ?? detectedHairHex;
  const baseColor = new THREE.Color(baseColorHex);
  const highlightColor = options.highlightColorHex
    ? new THREE.Color(options.highlightColorHex)
    : baseColor.clone().multiplyScalar(1.18);

  const hideLegacy = options.hideLegacyHair !== false;
  const savedLegacyVis = legacyMeshes.map((mesh) => ({ mesh, visible: mesh.visible }));
  if (hideLegacy) {
    for (const mesh of legacyMeshes) {
      mesh.visible = false;
    }
  }

  const strandTex = library.acquireStrandTexture();
  const headScaleKey = buildHeadScaleKey(bounds.halfExtents);
  const bundle = library.acquirePresetGeometries(preset, headScaleKey, bounds.halfExtents);

  // Per-character owned materials so characters never share mutable tint or risk cross-disposal
  const baseMat = new THREE.MeshPhysicalMaterial({
    name: `E6HairBase_${preset}`,
    color: baseColor,
    roughness: 0.58,
    metalness: 0.02,
    sheen: 0.24,
    sheenRoughness: 0.58,
    sheenColor: baseColor.clone().multiplyScalar(1.35),
    vertexColors: true,
    bumpMap: strandTex,
    bumpScale: 0.015,
    roughnessMap: strandTex,
  });
  const highlightMat = new THREE.MeshPhysicalMaterial({
    name: `E6HairHighlight_${preset}`,
    color: highlightColor,
    roughness: 0.52,
    metalness: 0.02,
    sheen: 0.28,
    sheenRoughness: 0.52,
    sheenColor: baseColor.clone().multiplyScalar(1.45),
    vertexColors: true,
    bumpMap: strandTex,
    bumpScale: 0.013,
    roughnessMap: strandTex,
  });

  const root = new THREE.Group();
  root.name = `E6HairRoot_${preset}`;
  root.position.set(bounds.center[0], bounds.center[1], bounds.center[2]);
  root.userData.physicsRole = "ignore";

  const makePivot = (name: string, pos: Vec3Tuple): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(pos[0], pos[1], pos[2]);
    g.userData.physicsRole = "ignore";
    return g;
  };

  const pivots: HairPivotGroupMap = {
    crown: makePivot("E6HairPivot_Crown", [0, 0, 0]),
    fringe: makePivot("E6HairPivot_Fringe", bundle.pivots.fringe),
    sideLeft: makePivot("E6HairPivot_SideL", bundle.pivots.sideLeft),
    sideRight: makePivot("E6HairPivot_SideR", bundle.pivots.sideRight),
    backUpper: makePivot("E6HairPivot_BackUpper", bundle.pivots.backUpper),
    backLower: makePivot("E6HairPivot_BackLower", bundle.pivots.backLowerRelativeToUpper),
    topAccent: makePivot("E6HairPivot_TopAccent", bundle.pivots.topAccent),
  };

  root.add(pivots.crown);
  root.add(pivots.fringe);
  root.add(pivots.sideLeft);
  root.add(pivots.sideRight);
  root.add(pivots.backUpper);
  pivots.backUpper.add(pivots.backLower);
  root.add(pivots.topAccent);

  let totalTriangles = 0;
  let strandCount = 0;
  for (const part of bundle.parts) {
    const mesh = new THREE.Mesh(part.geometry, part.isHighlightLayer ? highlightMat : baseMat);
    mesh.name = part.name;
    mesh.position.set(part.localOffset[0], part.localOffset[1], part.localOffset[2]);
    mesh.rotation.set(part.localEuler[0], part.localEuler[1], part.localEuler[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.physicsRole = "ignore";
    pivots[part.role].add(mesh);

    const triCount = part.geometry.index
      ? Math.round(part.geometry.index.count / 3)
      : Math.round((part.geometry.attributes.position?.count ?? 0) / 3);
    totalTriangles += triCount;
    if (part.role !== "crown") strandCount++;
  }

  // Record base pivot resting translations for subtle bounce without drift
  const crownBaseY = pivots.crown.position.y;
  const fringeBaseY = pivots.fringe.position.y;
  const backUpperBaseY = pivots.backUpper.position.y;

  if (rig.headJ) {
    rig.headJ.add(root);
  } else {
    rig.root.add(root);
  }

  let currentWind: HairWindConfig | undefined = options.wind ? { ...options.wind } : undefined;
  let disposed = false;
  const enableClamp = options.enableCollisionClamp !== false;

  const applyMotionSample = (sample: HairMotionSample) => {
    if (disposed) return;

    // Clamping prevents inward penetration into skull or upper torso while preserving lively swing
    const clampRoll = (v: number, min: number, max: number) =>
      enableClamp ? THREE.MathUtils.clamp(v, min, max) : v;

    pivots.fringe.rotation.set(
      clampRoll(sample.fringePitch, -0.45, 0.04),
      clampRoll(sample.fringeYaw, -0.32, 0.32),
      clampRoll(sample.fringeRoll, -0.32, 0.32),
    );
    pivots.sideLeft.rotation.set(
      clampRoll(sample.sideLeftPitch, -0.35, 0.45),
      0,
      clampRoll(sample.sideLeftRoll, -0.03, 0.52),
    );
    pivots.sideRight.rotation.set(
      clampRoll(sample.sideRightPitch, -0.35, 0.45),
      0,
      clampRoll(sample.sideRightRoll, -0.52, 0.03),
    );
    pivots.backUpper.rotation.set(
      clampRoll(sample.backUpperPitch, -0.05, 1.05),
      clampRoll(sample.backUpperYaw, -0.52, 0.52),
      clampRoll(sample.backUpperRoll, -0.42, 0.42),
    );
    pivots.backLower.rotation.set(
      clampRoll(sample.backLowerPitch, -0.04, 1.15),
      clampRoll(sample.backLowerYaw, -0.72, 0.72),
      clampRoll(sample.backLowerRoll, -0.58, 0.58),
    );
    pivots.topAccent.rotation.set(sample.topAccentPitch, 0, sample.topAccentRoll);

    pivots.crown.position.y = crownBaseY + sample.verticalBounceY * 0.25;
    pivots.fringe.position.y = fringeBaseY + sample.verticalBounceY * 0.7;
    pivots.backUpper.position.y = backUpperBaseY + sample.verticalBounceY;
  };

  return {
    preset,
    root,
    pivots,
    baseColorHex,
    applyMotionSample,
    evaluateAndApply(sampleHeadAt: (time: number) => HeadKinematicsSample, time: number): HairMotionSample {
      const sample = evaluateHairDynamicsAt(sampleHeadAt, time, {
        preset,
        stiffness: options.stiffness,
        damping: options.damping,
        wind: currentWind,
        characterSeed: options.characterSeed,
      });
      applyMotionSample(sample);
      return sample;
    },
    setWind(wind: HairWindConfig | undefined) {
      currentWind = wind ? { ...wind } : undefined;
    },
    setVisible(visible: boolean) {
      root.visible = visible;
    },
    getStats(): HairMeshStats {
      return {
        preset,
        meshCount: bundle.parts.length,
        strandCount,
        totalTriangles,
        legacyHiddenCount: hideLegacy ? legacyMeshes.length : 0,
        sharedGeometryCount: bundle.parts.length,
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      baseMat.dispose();
      highlightMat.dispose();
      library.releasePresetGeometries(bundle.cacheKey);
      library.releaseStrandTexture();
      if (ownsLibrary) {
        library.disposeAll();
      }
      for (const saved of savedLegacyVis) {
        saved.mesh.visible = saved.visible;
      }
    },
  };
}

/**
 * Deterministically evaluates and applies dynamic hair across every character in a scene at `time`,
 * using causal history samples without retaining mutable cross-frame state.
 * Restores each rig to its pose at exact timestamp `time` before returning.
 */
export function updateCharactersHairDeterministically<TActorFrame>(opts: {
  characters: ReadonlyMap<
    string,
    {
      rig: R15Rig;
      hair?: CharacterHairRig | null;
    }
  >;
  time: number;
  evaluateFrameAt: (t: number) => { actors: Readonly<Record<string, TActorFrame | undefined>> };
  applyActorFrame: (rig: R15Rig, frame: TActorFrame, t: number) => void;
  getLocomotionAt?: (id: string, frame: TActorFrame, t: number) => { speedMps: number; stridePhaseRad?: number };
}): void {
  const { characters, time, evaluateFrameAt, applyActorFrame, getLocomotionAt } = opts;
  const wPos = new THREE.Vector3();
  const wQuat = new THREE.Quaternion();

  // Sample once at each causal timestamp across all active characters so timeline evaluation runs O(taps) total
  const tapDt = 0.045;
  const tapCount = 10;
  const cachedByTau = new Map<number, ReturnType<typeof evaluateFrameAt>>();
  const getCached = (tau: number) => {
    const key = Math.round(Math.max(0, tau) * 10000);
    let ev = cachedByTau.get(key);
    if (!ev) {
      ev = evaluateFrameAt(Math.max(0, tau));
      cachedByTau.set(key, ev);
    }
    return ev;
  };
  for (let i = 0; i < tapCount; i++) {
    const tau = time - i * tapDt;
    if (tau > 0) getCached(Math.max(0, tau - tapDt));
    getCached(Math.max(0, tau));
    if (tau <= 0) break;
  }

  const currentEval = getCached(time);
  for (const [id, charEntry] of characters.entries()) {
    const hair = charEntry.hair;
    const currentActor = currentEval.actors[id];
    if (!hair || !currentActor) continue;

    hair.evaluateAndApply((tau: number): HeadKinematicsSample => {
      const clampedT = Math.max(0, tau);
      const ev = getCached(clampedT);
      const actorFrame = ev.actors[id];
      if (!actorFrame || !charEntry.rig.headJ) {
        return { headPosition: [0, 1.35, 0], headQuaternion: [0, 0, 0, 1], locomotionSpeedMps: 0 };
      }
      applyActorFrame(charEntry.rig, actorFrame, clampedT);
      charEntry.rig.headJ.updateWorldMatrix(true, false);
      charEntry.rig.headJ.getWorldPosition(wPos);
      charEntry.rig.headJ.getWorldQuaternion(wQuat);
      const loco = getLocomotionAt ? getLocomotionAt(id, actorFrame, clampedT) : undefined;
      return {
        headPosition: [wPos.x, wPos.y, wPos.z],
        headQuaternion: [wQuat.x, wQuat.y, wQuat.z, wQuat.w],
        locomotionSpeedMps: loco?.speedMps,
        stridePhaseRad: loco?.stridePhaseRad,
      };
    }, time);

    // Ensure rig ends posed at exact target `time`
    applyActorFrame(charEntry.rig, currentActor, time);
  }
}

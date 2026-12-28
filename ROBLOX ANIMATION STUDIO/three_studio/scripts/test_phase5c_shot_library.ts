import assert from "node:assert/strict";
import * as THREE from "three";
import {
  CameraAspectInfo,
  CameraPoseState,
  ShotCharacterDescriptor,
  balancedTwoShot,
  characterEntranceShot,
  closeUp,
  createCameraAspectInfo,
  createCameraController,
  createConversationAlternation,
  dialogueShot,
  dutchAngleShot,
  emotionalCloseUp,
  extremeCloseUp,
  extremeWideShot,
  fullShot,
  groundLevelShot,
  heroShot,
  highAngleShot,
  listenerCloseUp,
  lookingUpShot,
  lowAngleShot,
  mediumCloseUp,
  mediumFullShot,
  mediumShot,
  overTheShoulderLeft,
  overTheShoulderRight,
  povShot,
  reactionCloseUp,
  reactionShot,
  resolveShotCharacter,
  reverseOverTheShoulder,
  silhouetteRevealShot,
  speakerCloseUp,
  twoPersonConversationShot,
  twoShot,
  villainRevealShot,
  wideShot,
} from "../src/animation/camera";

function poseMaxDiff(a: CameraPoseState, b: CameraPoseState): number {
  let m = 0;
  for (let i = 0; i < 3; i++) {
    m = Math.max(m, Math.abs(a.position[i] - b.position[i]));
    m = Math.max(m, Math.abs(a.target[i] - b.target[i]));
  }
  return Math.max(
    m,
    Math.abs(a.rollDeg - b.rollDeg),
    Math.abs(a.fov - b.fov),
    Math.abs(a.focusDistance - b.focusDistance),
    Math.abs(a.aperture - b.aperture),
    Math.abs(a.maxBlur - b.maxBlur),
  );
}

function projectToNdc(
  pose: CameraPoseState,
  aspectInfo: CameraAspectInfo,
  worldPoint: [number, number, number],
): { x: number; y: number; z: number } {
  const ctl = createCameraController({ defaultAspect: aspectInfo });
  const cam = new THREE.PerspectiveCamera(pose.fov, aspectInfo.aspect, 0.1, 150);
  ctl.applyPose(cam, pose, { aspectInfo });
  const v = new THREE.Vector3(worldPoint[0], worldPoint[1], worldPoint[2]).project(cam);
  return { x: v.x, y: v.y, z: v.z };
}

function makeTestActors(): {
  noah: ShotCharacterDescriptor;
  ben: ShotCharacterDescriptor;
} {
  return {
    noah: {
      id: "noah",
      position: [-1.05, 0, 0.2],
      getYaw: () => 0.22,
      height: 2.05,
      headOffsetY: 1.65,
      chestOffsetY: 1.15,
      pelvisOffsetY: 0.96,
    },
    ben: {
      id: "ben",
      position: [1.05, 0, -0.35],
      getYaw: () => -1.32,
      height: 2.05,
      headOffsetY: 1.65,
      chestOffsetY: 1.15,
      pelvisOffsetY: 0.96,
    },
  };
}

function testBasicShotDistanceHierarchyAndFraming(): void {
  const { noah } = makeTestActors();
  const aspect9x16 = createCameraAspectInfo(720, 1280);
  const aspect16x9 = createCameraAspectInfo(1280, 720);

  const presets = [
    extremeWideShot({ id: "ews", start: 0, duration: 1, target: noah }),
    wideShot({ id: "ws", start: 1, duration: 1, target: noah }),
    fullShot({ id: "fs", start: 2, duration: 1, target: noah }),
    mediumFullShot({ id: "mfs", start: 3, duration: 1, target: noah }),
    mediumShot({ id: "ms", start: 4, duration: 1, target: noah }),
    mediumCloseUp({ id: "mcu", start: 5, duration: 1, target: noah }),
    closeUp({ id: "cu", start: 6, duration: 1, target: noah }),
    extremeCloseUp({ id: "ecu", start: 7, duration: 1, target: noah }),
  ];

  for (const aspect of [aspect9x16, aspect16x9]) {
    const ctl = createCameraController({ defaultAspect: aspect });
    ctl.registerClips(presets);
    const dists = presets.map((_, i) => {
      const p = ctl.evaluate(i + 0.5, aspect);
      return Math.hypot(
        p.position[0] - p.target[0],
        p.position[1] - p.target[1],
        p.position[2] - p.target[2],
      );
    });
    for (let i = 1; i < dists.length; i++) {
      assert.ok(
        dists[i] < dists[i - 1],
        `Expected shot distance ${i} (${dists[i].toFixed(2)}) < ${i - 1} (${dists[i - 1].toFixed(2)}) for aspect=${aspect.aspect.toFixed(2)}`,
      );
    }

    // Full shot keeps head and feet within NDC bounds [-0.95, 0.95]
    const fsPose = ctl.evaluate(2.5, aspect);
    const char = resolveShotCharacter(noah, 2.5);
    const headNdc = projectToNdc(fsPose, aspect, char.headPos);
    const feetNdc = projectToNdc(fsPose, aspect, char.feetPos);
    assert.ok(Math.abs(headNdc.y) < 0.92 && Math.abs(feetNdc.y) < 0.95, "Full shot must fit feet to head cleanly");

    // Close-up centers face cleanly
    const cuPose = ctl.evaluate(6.5, aspect);
    const cuHeadNdc = projectToNdc(cuPose, aspect, char.headPos);
    assert.ok(Math.abs(cuHeadNdc.x) < 0.25 && Math.abs(cuHeadNdc.y) < 0.35, "Close-up must center head cleanly");
  }
}

function testAspectTwoShotAndConversation(): void {
  const { noah, ben } = makeTestActors();
  const aspect9x16 = createCameraAspectInfo(720, 1280);
  const aspect16x9 = createCameraAspectInfo(1280, 720);

  // Two-shot keeps BOTH Noah & Ben inside viewport bounds in both 9:16 and 16:9!
  const two = balancedTwoShot({ id: "two", start: 0, duration: 2, characters: [noah, ben] });
  const ctl = createCameraController();
  ctl.registerClips([two]);

  const p9 = ctl.evaluate(1.0, aspect9x16);
  const p16 = ctl.evaluate(1.0, aspect16x9);
  const dist9 = Math.hypot(p9.position[0] - p9.target[0], p9.position[2] - p9.target[2]);
  const dist16 = Math.hypot(p16.position[0] - p16.target[0], p16.position[2] - p16.target[2]);
  assert.ok(dist9 > dist16, `9:16 two-shot (${dist9.toFixed(2)}) should adapt wider distance than 16:9 (${dist16.toFixed(2)})`);

  for (const [label, aspect, pose] of [
    ["9:16", aspect9x16, p9],
    ["16:9", aspect16x9, p16],
  ] as const) {
    const cN = resolveShotCharacter(noah, 1.0);
    const cB = resolveShotCharacter(ben, 1.0);
    const nNdc = projectToNdc(pose, aspect, cN.headPos);
    const bNdc = projectToNdc(pose, aspect, cB.headPos);
    assert.ok(Math.abs(nNdc.x) < 0.88 && Math.abs(nNdc.y) < 0.90, `${label} two-shot Noah out of frame: ${JSON.stringify(nNdc)}`);
    assert.ok(Math.abs(bNdc.x) < 0.88 && Math.abs(bNdc.y) < 0.90, `${label} two-shot Ben out of frame: ${JSON.stringify(bNdc)}`);
  }

  // OTS geometry: camera sits behind foreground shoulder looking past toward primary subject
  const otsCtl = createCameraController({ defaultAspect: aspect16x9 });
  otsCtl.registerClips([
    overTheShoulderLeft({ id: "ots_l", start: 0, duration: 2, subject: noah, foreground: ben }),
    overTheShoulderRight({ id: "ots_r", start: 2, duration: 2, subject: noah, foreground: ben }),
    reverseOverTheShoulder({ id: "ots_rev", start: 4, duration: 2, subject: noah, foreground: ben, side: "left" }),
  ]);

  const otsL = otsCtl.evaluate(1.0);
  const otsR = otsCtl.evaluate(3.0);
  const otsRev = otsCtl.evaluate(5.0);
  const fgBen = resolveShotCharacter(ben, 1.0);
  const subNoah = resolveShotCharacter(noah, 1.0);

  // For OTS Left/Right with fg=Ben -> Subj=Noah, camera is behind Ben relative to Ben->Noah vector
  const dirBNX = subNoah.headPos[0] - fgBen.headPos[0];
  const dirBNZ = subNoah.headPos[2] - fgBen.headPos[2];
  const camFromBenL = [otsL.position[0] - fgBen.headPos[0], otsL.position[2] - fgBen.headPos[2]];
  assert.ok(camFromBenL[0] * dirBNX + camFromBenL[1] * dirBNZ < 0, "OTS camera must stand behind foreground character");
  // Left vs Right shoulder camera positions differ cleanly on opposite lateral sides
  const sideSep = Math.hypot(otsL.position[0] - otsR.position[0], otsL.position[2] - otsR.position[2]);
  assert.ok(sideSep > 0.4, `Expected left vs right OTS separation > 0.4m, got ${sideSep}`);
  // Reverse OTS flips side to look at Ben cleanly
  const revDistBen = Math.hypot(otsRev.target[0] - fgBen.headPos[0], otsRev.target[2] - fgBen.headPos[2]);
  assert.ok(revDistBen < 0.35, "Reverse OTS must aim at foreground->new subject Ben");
}

function testSpecialShotsTransitionsAndFallback(): void {
  const { noah, ben } = makeTestActors();
  const ctl = createCameraController({ defaultAspect: createCameraAspectInfo(720, 1280) });
  const clips = [
    wideShot({ id: "ws", start: 0, duration: 1.5, target: noah }),
    mediumShot({ id: "ms", start: 1.5, duration: 1.5, target: noah, transitionDuration: 0.4 }),
    closeUp({ id: "cu", start: 3.0, duration: 1.5, target: noah, transitionDuration: 0.4 }),
    ...createConversationAlternation({
      speakerA: noah,
      speakerB: ben,
      turns: [
        { speaker: "A", start: 4.5, duration: 1.2, style: "ots" },
        { speaker: "B", start: 5.7, duration: 1.2, style: "ots" },
        { speaker: "A", start: 6.9, duration: 1.0, style: "cu" },
      ],
    }),
    twoShot({ id: "two", start: 7.9, duration: 1.2, characters: [noah, ben], transitionDuration: 0.3 }),
    reactionCloseUp({ id: "react", start: 9.1, duration: 1.2, target: ben, reactTo: noah, transitionDuration: 0.35 }),
    povShot({ id: "pov", start: 10.3, duration: 1.2, viewer: noah, lookAt: ben, transitionDuration: 0.3 }),
    lowAngleShot({ id: "low", start: 11.5, duration: 1.0, target: noah }),
    highAngleShot({ id: "high", start: 12.5, duration: 1.0, target: noah }),
    dutchAngleShot({ id: "dutch", start: 13.5, duration: 1.0, target: ben, intensity: 0.8 }),
    groundLevelShot({ id: "ground", start: 14.5, duration: 1.0, target: noah }),
    lookingUpShot({ id: "lookup", start: 15.5, duration: 1.0, target: noah }),
    heroShot({ id: "hero", start: 16.5, duration: 1.5, target: noah }),
    villainRevealShot({ id: "villain", start: 18.0, duration: 1.5, target: ben }),
    characterEntranceShot({ id: "entrance", start: 19.5, duration: 1.5, target: noah }),
    silhouetteRevealShot({ id: "silhouette", start: 21.0, duration: 1.5, target: ben }),
    emotionalCloseUp({ id: "emotional", start: 22.5, duration: 1.5, target: noah }),
    dialogueShot({ id: "dlg", start: 24.0, duration: 1.0, target: noah, partner: ben }),
    speakerCloseUp({ id: "spk", start: 25.0, duration: 1.0, target: noah }),
    listenerCloseUp({ id: "lst", start: 26.0, duration: 1.0, target: ben }),
    twoPersonConversationShot({ id: "two_c", start: 27.0, duration: 1.0, characters: [noah, ben] }),
    reactionShot({ id: "react2", start: 28.0, duration: 1.0, target: ben }),
  ];
  ctl.registerClips(clips);

  // Verify special shot properties
  assert.ok(ctl.evaluate(12.0).position[1] < ctl.evaluate(13.0).position[1], "Low angle must sit lower than high angle");
  assert.ok(Math.abs(ctl.evaluate(14.0).rollDeg) > 5, "Dutch angle must introduce crisp non-zero roll");
  assert.ok(ctl.evaluate(15.0).position[1] < 0.35, "Ground-level shot must stay close to floor height");

  // Hero & Emotional push-ins approach smoothly over clip duration
  const heroStart = ctl.evaluate(16.6);
  const heroEnd = ctl.evaluate(17.9);
  const dH0 = Math.hypot(heroStart.position[0] - heroStart.target[0], heroStart.position[2] - heroStart.target[2]);
  const dH1 = Math.hypot(heroEnd.position[0] - heroEnd.target[0], heroEnd.position[2] - heroEnd.target[2]);
  assert.ok(dH1 < dH0, "Hero shot should gradually dolly in");

  // Determinism across forward / reverse / shuffled / repeated
  const ts: number[] = [];
  for (let i = 0; i <= 116; i++) ts.push(Number((i * 0.25).toFixed(3)));
  const fwd = ts.map((t) => ctl.evaluate(t));
  let maxDiff = 0;
  for (let i = ts.length - 1; i >= 0; i--) {
    maxDiff = Math.max(maxDiff, poseMaxDiff(fwd[i], ctl.evaluate(ts[i])));
  }
  const idx = ts.map((_, i) => i);
  let seed = 9001;
  for (let i = idx.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const j = seed % (i + 1);
    const tmp = idx[i];
    idx[i] = idx[j];
    idx[j] = tmp;
  }
  for (const k of idx) {
    maxDiff = Math.max(maxDiff, poseMaxDiff(fwd[k], ctl.evaluate(ts[k])));
  }
  assert.ok(maxDiff <= 1e-6, `Phase 5C determinism failure: maxDiff=${maxDiff}`);

  // Null / unresolved character safety fallback
  const unresolved = resolveShotCharacter(() => null, 1.0);
  assert.ok(Number.isFinite(unresolved.headPos[0]) && Number.isFinite(unresolved.headPos[1]));
}

function main(): void {
  testBasicShotDistanceHierarchyAndFraming();
  testAspectTwoShotAndConversation();
  testSpecialShotsTransitionsAndFallback();
  console.log(
    JSON.stringify(
      {
        status: "PASS",
        phase: "5C",
        checks: [
          "basic_shot_distance_hierarchy_and_ndc_bounds",
          "aspect_ratio_9x16_vs_16x9_two_shot_adaptation",
          "ots_left_right_reverse_geometry",
          "special_cinematic_shots_transitions_and_determinism",
          "unresolved_target_safe_fallback",
        ],
      },
      null,
      2,
    ),
  );
}

main();

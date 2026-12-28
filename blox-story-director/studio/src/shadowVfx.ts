import * as THREE from "three";

/**
 * Heavy billowing dark smoke + crimson ash embers enveloping the Dark Creature (`user request: add smoke effect in dark creature`).
 */
export interface DarkCreatureSmokeHandle {
  group: THREE.Group;
  update: (t: number, intensity?: number) => void;
}

export function createDarkCreatureSmokeVFX(attachParent: THREE.Object3D): DarkCreatureSmokeHandle {
  const group = new THREE.Group();
  group.name = "DarkCreatureSmokeFX";

  const puffs: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    phase: number;
    ox: number;
    oy: number;
    oz: number;
    speed: number;
    baseScale: number;
  }> = [];

  for (let i = 0; i < 24; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: i % 5 === 0 ? "#180a0d" : "#07080c",
      emissive: i % 7 === 0 ? "#380404" : "#000000",
      emissiveIntensity: i % 7 === 0 ? 0.45 : 0.0,
      roughness: 0.96,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), mat);
    const a = (i / 24) * Math.PI * 2.0 * 1.7;
    const rad = 0.45 + (i % 4) * 0.24;
    const ox = Math.cos(a) * rad;
    const oz = Math.sin(a) * rad;
    const oy = 0.55 + (i % 6) * 0.52;
    group.add(mesh);
    puffs.push({ mesh, mat, phase: i * 0.47, ox, oy, oz, speed: 0.8 + (i % 3) * 0.3, baseScale: 0.75 + (i % 4) * 0.25 });
  }

  // Crimson ember ash motes rising out of dark smoke
  const embers: Array<{ mesh: THREE.Mesh; phase: number; ox: number; oz: number }> = [];
  const emberMat = new THREE.MeshBasicMaterial({
    color: "#ff2a18",
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let e = 0; e < 14; e++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), emberMat);
    const ang = e * 1.9;
    group.add(m);
    embers.push({ mesh: m, phase: e * 0.61, ox: Math.cos(ang) * 0.95, oz: Math.sin(ang) * 0.95 });
  }

  attachParent.add(group);

  return {
    group,
    update(t: number, intensity = 1.0) {
      group.visible = intensity > 0.02;
      if (!group.visible) return;
      for (const p of puffs) {
        const u = ((t * p.speed + p.phase) % 1.8) / 1.8;
        p.mesh.position.set(
          p.ox + Math.sin(t * 2.1 + p.phase) * 0.28,
          p.oy + u * 1.45,
          p.oz + Math.cos(t * 1.8 + p.phase) * 0.28,
        );
        const sc = p.baseScale * (0.70 + u * 0.85) * intensity;
        p.mesh.scale.set(sc * 1.35, sc * 0.72, sc * 1.15);
        p.mesh.rotation.set(t * 0.7 + p.phase, t * 0.5, 0);
        p.mat.opacity = Math.sin(u * Math.PI) * 0.54 * intensity;
      }
      for (const e of embers) {
        const u = ((t * 1.15 + e.phase) % 1.4) / 1.4;
        e.mesh.position.set(e.ox + Math.sin(t * 3 + e.phase) * 0.22, 0.35 + u * 2.6, e.oz + Math.cos(t * 2.5 + e.phase) * 0.22);
        e.mesh.scale.setScalar(Math.max(0.1, (1 - u) * intensity));
      }
    },
  };
}

/** Pitch-black protective shield barrier (flat hexagonal wall or massive floor-expanding room dome!). */
export function createBlackShieldBarrier(isDome = false): THREE.Group {
  const g = new THREE.Group();
  const darkShieldMat = new THREE.MeshPhysicalMaterial({
    color: "#040509",
    emissive: "#0a0c14",
    emissiveIntensity: 0.40,
    roughness: 0.46,
    metalness: 0.14,
    clearcoat: 0.10,
    transparent: true,
    opacity: isDome ? 0.86 : 0.78,
    side: THREE.DoubleSide,
  });
  const rimWireMat = new THREE.MeshBasicMaterial({
    color: "#22293a",
    wireframe: true,
    transparent: true,
    opacity: 0.55,
  });

  if (isDome) {
    const domeGeo = new THREE.SphereGeometry(1.0, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const shell = new THREE.Mesh(domeGeo, darkShieldMat);
    const wire = new THREE.Mesh(domeGeo, rimWireMat);
    wire.scale.setScalar(1.01);
    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.06, 48),
      new THREE.MeshBasicMaterial({ color: "#090a10", transparent: true, opacity: 0.88, side: THREE.DoubleSide }),
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.03;
    g.add(shell, wire, floorRing);
  } else {
    const wallGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.10, 6);
    const panel = new THREE.Mesh(wallGeo, darkShieldMat);
    panel.rotation.x = Math.PI / 2;
    const wire = new THREE.Mesh(wallGeo, rimWireMat);
    wire.rotation.x = Math.PI / 2;
    wire.scale.setScalar(1.02);
    g.add(panel, wire);
  }
  return g;
}

/** Stretchy pitch-black shadow pool & extending ground/wall tendril (`grabs legs, stretches up walls, points behind!`). */
export function createStretchShadowTendril(): {
  group: THREE.Group;
  setSegment: (start: THREE.Vector3, end: THREE.Vector3, thickness?: number) => void;
} {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: "#020204",
    roughness: 0.94,
    metalness: 0.0,
  });
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.04, 24), mat);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.24, 1.0, 14), mat);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 12), mat);
  group.add(pool, arm, tip);

  return {
    group,
    setSegment(start: THREE.Vector3, end: THREE.Vector3, thickness = 1.0) {
      pool.position.copy(start);
      pool.position.y += 0.02;
      pool.scale.setScalar(thickness);

      const dir = new THREE.Vector3().subVectors(end, start);
      const len = Math.max(0.05, dir.length());
      arm.position.copy(start).addScaledVector(dir, 0.5);
      arm.scale.set(thickness, len, thickness);
      arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());

      tip.position.copy(end);
      tip.scale.setScalar(thickness);
      tip.quaternion.copy(arm.quaternion);
    },
  };
}

/** Creates an eerie stretched pitch-black human shadow rising seamlessly from a ground shadow pool (`zero floating edges!`). */
export function createFlatOrSkyShadowMesh(): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: "#010103", transparent: true, opacity: 0.94, side: THREE.DoubleSide });
  const basePool = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), m);
  basePool.rotation.x = -Math.PI / 2;
  basePool.position.y = 0.02;

  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 1.0, 14), m);
  legs.position.y = 0.50;
  legs.scale.z = 0.14;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.72, 6, 14), m);
  torso.position.y = 1.38;
  torso.scale.set(1.15, 1.0, 0.14);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), m);
  head.position.y = 2.08;
  head.scale.set(0.95, 1.15, 0.14);
  for (const sgn of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.75, 4, 10), m);
    arm.position.set(sgn * 0.44, 1.35, 0);
    arm.rotation.z = sgn * 0.18;
    arm.scale.z = 0.14;
    g.add(arm);
  }
  g.add(basePool, legs, torso, head);
  return g;
}

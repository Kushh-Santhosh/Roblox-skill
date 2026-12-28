import * as THREE from "three";

export type SpringHairClump = {
  pivot: THREE.Group;
  restRotX: number;
  restRotZ: number;
  phase: number;
  stiffness: number;
};

/**
 * Builds chunky stylised hair clumps with subtle sheen highlights and deterministic
 * spring-bone secondary motion (inspired by pixiv/three-vrm spring bone behaviour).
 */
export function createSpringHairCluster(colorHex = "#2d201a", sheenHex = "#786255"): {
  group: THREE.Group;
  clumps: SpringHairClump[];
} {
  const group = new THREE.Group();
  group.name = "SpringHairCluster";

  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.48,
    metalness: 0.04,
    sheen: 0.85,
    sheenRoughness: 0.35,
    sheenColor: new THREE.Color(sheenHex),
  });

  // Crown base cap (sits cleanly above forehead)
  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.74), mat);
  crown.position.set(0, 0.20, -0.02);
  crown.castShadow = true;
  crown.receiveShadow = true;
  group.add(crown);

  const clumps: SpringHairClump[] = [];
  // Shortened front bangs so layered anime eyes + brows stay 100% readable!
  const specs = [
    { x: -0.22, y: 0.14, z: 0.34, w: 0.15, h: 0.18, d: 0.10, rx: 0.22, rz: -0.14, p: 0.0, k: 1.0 },
    { x: -0.03, y: 0.16, z: 0.35, w: 0.17, h: 0.15, d: 0.10, rx: 0.24, rz: 0.06, p: 0.7, k: 1.15 },
    { x: 0.18, y: 0.15, z: 0.34, w: 0.16, h: 0.17, d: 0.10, rx: 0.20, rz: 0.16, p: 1.3, k: 0.95 },
    { x: -0.35, y: 0.10, z: 0.14, w: 0.11, h: 0.38, d: 0.18, rx: 0.06, rz: -0.14, p: 2.0, k: 0.9 },
    { x: 0.35, y: 0.10, z: 0.14, w: 0.11, h: 0.38, d: 0.18, rx: 0.06, rz: 0.14, p: 2.5, k: 0.92 },
  ];

  for (const s of specs) {
    const pivot = new THREE.Group();
    pivot.position.set(s.x, s.y, s.z);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), mat);
    mesh.position.y = -s.h * 0.42;
    mesh.castShadow = true;
    pivot.add(mesh);
    pivot.rotation.set(s.rx, 0, s.rz);
    group.add(pivot);
    clumps.push({ pivot, restRotX: s.rx, restRotZ: s.rz, phase: s.p, stiffness: s.k });
  }

  return { group, clumps };
}

/** Deterministic spring-damped oscillation from head velocity/impulse (no frame state). */
export function updateSpringHair(
  clumps: SpringHairClump[],
  t: number,
  impulseStrength = 0.0,
  impulseTime = -10.0,
) {
  const dt = t - impulseTime;
  const hitWave = dt > 0 && dt < 1.2 ? Math.exp(-3.6 * dt) * Math.sin(13.5 * dt) * impulseStrength : 0;
  for (const c of clumps) {
    const idleX = Math.sin(t * 2.1 * c.stiffness + c.phase) * 0.028;
    const idleZ = Math.cos(t * 1.7 * c.stiffness + c.phase) * 0.022;
    c.pivot.rotation.x = c.restRotX + idleX + hitWave * 0.32;
    c.pivot.rotation.z = c.restRotZ + idleZ + hitWave * 0.18;
  }
}

/** Hanging hood strings driven by the same deterministic spring curve. */
export function createHoodStrings(colorHex = "#e8edf5"): { group: THREE.Group; strings: SpringHairClump[] } {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.85, metalness: 0.0 });
  const strings: SpringHairClump[] = [];
  for (const sx of [-0.14, 0.14]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0, 0);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 8), mat);
    cord.position.y = -0.17;
    const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 8), new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.7, roughness: 0.3 }));
    aglet.position.y = -0.34;
    pivot.add(cord, aglet);
    group.add(pivot);
    strings.push({ pivot, restRotX: 0.08, restRotZ: sx < 0 ? -0.05 : 0.05, phase: sx * 9, stiffness: 1.1 });
  }
  return { group, strings };
}

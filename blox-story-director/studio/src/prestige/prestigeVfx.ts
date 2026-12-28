import * as THREE from "three";

export type PrestigeVfxHandle = {
  group: THREE.Group;
  update: (t: number) => void;
};

/** Arena dust motes floating inside warm overhead light shafts (100% deterministic). */
export function createArenaDustMotes(count = 220, radius = 6.5, height = 6.0): PrestigeVfxHandle {
  const group = new THREE.Group();
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = (i * 2.399963) % (Math.PI * 2);
    const r = Math.sqrt((i + 0.5) / count) * radius;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = 0.6 + ((i * 0.618034) % 1) * height;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    seeds[i * 3] = x;
    seeds[i * 3 + 1] = y;
    seeds[i * 3 + 2] = z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: "#ffe4b5",
    size: 0.055,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  group.add(pts);

  return {
    group,
    update: (t: number) => {
      const attr = geo.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < count; i++) {
        attr.setXYZ(
          i,
          seeds[i * 3] + Math.sin(t * 0.35 + i * 0.7) * 0.25,
          seeds[i * 3 + 1] + Math.sin(t * 0.22 + i * 1.1) * 0.22,
          seeds[i * 3 + 2] + Math.cos(t * 0.3 + i * 0.5) * 0.25,
        );
      }
      attr.needsUpdate = true;
    },
  };
}

/** Volumetric soft overhead arena spotlight cone. */
export function createArenaLightShaft(colorHex = "#ffcb7d", topR = 1.6, botR = 4.6, height = 7.5): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(topR, botR, height, 32, 1, true);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.085,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = height * 0.5 + 0.2;
  return mesh;
}

/** Rain streaks with expanding splash rings (for funeral / storm flashback beats). */
export function createRainWithSplashes(streakCount = 160, ringCount = 24): PrestigeVfxHandle {
  const group = new THREE.Group();
  const sPos = new Float32Array(streakCount * 6);
  const sSeeds = new Float32Array(streakCount * 3);
  for (let i = 0; i < streakCount; i++) {
    sSeeds[i * 3] = (((i * 1.618) % 1) - 0.5) * 14;
    sSeeds[i * 3 + 1] = (i * 0.37) % 8;
    sSeeds[i * 3 + 2] = (((i * 2.718) % 1) - 0.5) * 14;
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  const lines = new THREE.LineSegments(sGeo, new THREE.LineBasicMaterial({ color: "#b8d0eb", transparent: true, opacity: 0.42 }));
  group.add(lines);

  const rings: THREE.Mesh[] = [];
  const rGeo = new THREE.RingGeometry(0.08, 0.11, 20);
  rGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < ringCount; i++) {
    const rm = new THREE.Mesh(rGeo, new THREE.MeshBasicMaterial({ color: "#c8ddf5", transparent: true, opacity: 0.35, depthWrite: false }));
    rm.position.set((((i * 3.14) % 1) - 0.5) * 8, 0.02, (((i * 1.41) % 1) - 0.5) * 8);
    group.add(rm);
    rings.push(rm);
  }

  return {
    group,
    update: (t: number) => {
      const a = sGeo.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < streakCount; i++) {
        const y = 8.0 - ((sSeeds[i * 3 + 1] + t * 9.5) % 8.0);
        const x = sSeeds[i * 3];
        const z = sSeeds[i * 3 + 2];
        a.setXYZ(i * 2, x, y, z);
        a.setXYZ(i * 2 + 1, x - 0.06, y - 0.45, z);
      }
      a.needsUpdate = true;
      for (let i = 0; i < rings.length; i++) {
        const p = (t * 1.4 + i * 0.23) % 1;
        rings[i].scale.setScalar(0.5 + p * 2.8);
        (rings[i].material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.35;
      }
    },
  };
}

import * as THREE from "three";

export type CrowdHandle = {
  group: THREE.Group;
  update: (t: number) => void;
};

/**
 * Instanced blocky arena/street spectator crowd (zero-overhead THREE.InstancedMesh
 * compatible across all Three.js revisions & headless ANGLE WebGL; follows the
 * @three.ez/instanced-mesh pattern of colour variation + deterministic sway).
 */
export function createInstancedCrowd(opts: {
  count?: number;
  innerRadius?: number;
  rows?: number;
  rowHeight?: number;
  rowDepth?: number;
} = {}): CrowdHandle {
  const rows = opts.rows ?? 4;
  const innerR = opts.innerRadius ?? 5.6;
  const rowH = opts.rowHeight ?? 0.68;
  const rowD = opts.rowDepth ?? 1.05;
  const total = opts.count ?? 140;

  const group = new THREE.Group();
  group.name = "InstancedArenaCrowd";

  const torsoGeo = new THREE.BoxGeometry(0.56, 0.66, 0.34);
  const torsoMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.0 });
  const headGeo = new THREE.BoxGeometry(0.36, 0.36, 0.36);
  const headMat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.0 });

  const torsos = new THREE.InstancedMesh(torsoGeo, torsoMat, total);
  const heads = new THREE.InstancedMesh(headGeo, headMat, total);

  const palette = ["#475569", "#7c2d12", "#1e3a8a", "#581c87", "#0f766e", "#991b1b", "#854d0e", "#3f6212"];
  const skinPalette = ["#e2b99a", "#c89774", "#9e6b4a", "#f0ccb0"];

  const meta: Array<{ x: number; y: number; z: number; yaw: number; phase: number; amp: number }> = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < total; i++) {
    const rIdx = i % rows;
    const perRow = Math.ceil(total / rows);
    const colIdx = Math.floor(i / rows);
    const angle = -Math.PI * 0.90 + (colIdx / Math.max(1, perRow - 1)) * Math.PI * 0.80;
    const rad = innerR + rIdx * rowD + ((i * 37) % 10) * 0.03;
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    const y = 0.7 + rIdx * rowH;
    const yaw = Math.atan2(-x, -z);
    meta.push({ x, y, z, yaw, phase: (i * 1.73) % (Math.PI * 2), amp: 0.035 + (i % 5) * 0.012 });

    dummy.position.set(x, y + 0.35, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    torsos.setMatrixAt(i, dummy.matrix);
    torsos.setColorAt(i, new THREE.Color(palette[i % palette.length]));

    dummy.position.set(x, y + 0.88, z);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
    heads.setColorAt(i, new THREE.Color(skinPalette[i % skinPalette.length]));
  }
  torsos.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  if (torsos.instanceColor) torsos.instanceColor.needsUpdate = true;
  if (heads.instanceColor) heads.instanceColor.needsUpdate = true;

  group.add(torsos, heads);

  const update = (t: number) => {
    for (let i = 0; i < total; i++) {
      const m = meta[i];
      const bob = Math.sin(t * 2.4 + m.phase) * m.amp;
      dummy.position.set(m.x, m.y + 0.88 + bob, m.z);
      dummy.rotation.set(0, m.yaw, 0);
      dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix);
    }
    heads.instanceMatrix.needsUpdate = true;
  };

  return { group, update };
}

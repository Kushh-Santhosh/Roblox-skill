import * as THREE from "three";

export type AnimeExpression =
  | "happy"
  | "closed_smile"
  | "smile"
  | "shocked"
  | "wobbly_worried"
  | "crying"
  | "angry"
  | "determined"
  | "nervous"
  | "sad"
  | "love"
  | "wink"
  | "huh"
  | "glee"
  | "disbelief"
  | "exhausted";

export type AnimeFaceRig = {
  group: THREE.Group;
  baseMat: THREE.MeshStandardMaterial;
  overlayMat: THREE.MeshBasicMaterial;
  textures: Record<string, THREE.Texture>;
  overlays: {
    tears: THREE.Texture | null;
    sweat: THREE.Texture | null;
    bruise: THREE.Texture | null;
  };
  basePos: THREE.Vector3;
};

const ALL_EXPRESSIONS: AnimeExpression[] = [
  "happy", "closed_smile", "smile", "shocked", "wobbly_worried", "crying",
  "angry", "determined", "nervous", "sad", "love", "wink", "huh", "glee",
  "disbelief", "exhausted",
];

export async function createAnimeFaceRig(baseUrl: string, size = 0.62): Promise<AnimeFaceRig> {
  const loader = new THREE.TextureLoader();
  const textures: Record<string, THREE.Texture> = {};
  await Promise.all(
    ALL_EXPRESSIONS.map(async (expr) => {
      try {
        const tx = await loader.loadAsync(`${baseUrl}/v2/faces_anime/${expr}.png`);
        tx.colorSpace = THREE.SRGBColorSpace;
        tx.anisotropy = 4;
        textures[expr] = tx;
      } catch {
        // Skip gracefully if missing
      }
    }),
  );

  const loadOpt = async (name: string): Promise<THREE.Texture | null> => {
    try {
      const tx = await loader.loadAsync(`${baseUrl}/v2/faces_anime/${name}.png`);
      tx.colorSpace = THREE.SRGBColorSpace;
      return tx;
    } catch {
      return null;
    }
  };
  const [tears, sweat, bruise] = await Promise.all([
    loadOpt("overlay_tears"),
    loadOpt("overlay_sweat"),
    loadOpt("overlay_bruise"),
  ]);

  const group = new THREE.Group();
  group.name = "AnimeFaceRig";

  const baseMat = new THREE.MeshStandardMaterial({
    map: textures.determined ?? textures.smile ?? null,
    transparent: true,
    alphaTest: 0.04,
    roughness: 0.55,
    metalness: 0.0,
    depthWrite: false,
  });
  const basePlane = new THREE.Mesh(new THREE.PlaneGeometry(size, size), baseMat);
  basePlane.position.z = 0.0;
  group.add(basePlane);

  const overlayMat = new THREE.MeshBasicMaterial({
    map: null,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const ovPlane = new THREE.Mesh(new THREE.PlaneGeometry(size, size), overlayMat);
  ovPlane.position.z = 0.008;
  group.add(ovPlane);

  return {
    group,
    baseMat,
    overlayMat,
    textures,
    overlays: { tears, sweat, bruise },
    basePos: group.position.clone(),
  };
}

/** Deterministic blink + subtle eye darts + look-at offset + overlay decal selector. */
export function updateAnimeFaceRig(
  rig: AnimeFaceRig,
  t: number,
  expression: AnimeExpression,
  opts: {
    seed?: number;
    overlay?: "none" | "tears" | "sweat" | "bruise";
    lookX?: number;
    lookY?: number;
  } = {},
) {
  const seed = opts.seed ?? 0;
  const cycle = (t + seed * 1.37) % 3.6;
  const isBlink = cycle > 3.44 && expression !== "shocked";
  const effective: AnimeExpression = isBlink ? "closed_smile" : expression;

  const tx = rig.textures[effective] ?? rig.textures.smile;
  if (tx && rig.baseMat.map !== tx) {
    rig.baseMat.map = tx;
    rig.baseMat.needsUpdate = true;
  }

  // Subtle deterministic eye-dart offset (bounded so decals stay flush on head)
  const dartX = Math.sin(t * 0.9 + seed) > 0.88 ? 0.008 : Math.sin(t * 0.7 + seed) < -0.92 ? -0.008 : 0;
  const ox = THREE.MathUtils.clamp((opts.lookX ?? 0) * 0.02 + dartX, -0.022, 0.022);
  const oy = THREE.MathUtils.clamp((opts.lookY ?? 0) * 0.015, -0.016, 0.016);
  rig.group.position.set(rig.basePos.x + ox, rig.basePos.y + oy, rig.basePos.z);

  const ov = opts.overlay ?? "none";
  if (ov === "none" || !rig.overlays[ov]) {
    rig.overlayMat.opacity = 0;
  } else {
    rig.overlayMat.map = rig.overlays[ov];
    rig.overlayMat.opacity = ov === "bruise" ? 0.88 : 0.92;
    rig.overlayMat.needsUpdate = true;
  }
}

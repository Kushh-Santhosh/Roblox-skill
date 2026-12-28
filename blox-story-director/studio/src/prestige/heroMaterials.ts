import * as THREE from "three";

/**
 * Generates deterministic high-resolution procedural fabric detail maps for close-up
 * hero shots (< MCU): knit weave, leather grain, denim twill, and satin sheen.
 */
function makeProceduralFabricTexture(kind: "knit" | "leather" | "denim", size = 1024): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;

  const b = document.createElement("canvas");
  b.width = size;
  b.height = size;
  const bctx = b.getContext("2d")!;

  if (kind === "knit") {
    ctx.fillStyle = "#d8dce2";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);
    const cols = 32;
    const rows = 48;
    const cw = size / cols;
    const rh = size / rows;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const px = x * cw;
        const py = y * rh;
        ctx.strokeStyle = (x % 2 === 0) ? "#f4f6fa" : "#b8c0cc";
        ctx.lineWidth = Math.max(2, cw * 0.22);
        ctx.beginPath();
        ctx.moveTo(px + cw * 0.2, py + rh * 0.1);
        ctx.lineTo(px + cw * 0.5, py + rh * 0.85);
        ctx.lineTo(px + cw * 0.8, py + rh * 0.1);
        ctx.stroke();

        bctx.strokeStyle = "#d8d8d8";
        bctx.lineWidth = Math.max(2, cw * 0.2);
        bctx.beginPath();
        bctx.moveTo(px + cw * 0.2, py + rh * 0.1);
        bctx.lineTo(px + cw * 0.5, py + rh * 0.85);
        bctx.lineTo(px + cw * 0.8, py + rh * 0.1);
        bctx.stroke();
      }
    }
  } else if (kind === "leather") {
    ctx.fillStyle = "#e2dedd";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#7a7a7a";
    bctx.fillRect(0, 0, size, size);
    // Deterministic pebble grain
    for (let i = 0; i < 4200; i++) {
      const px = ((i * 73.13) % 1) * size;
      const py = ((i * 191.71 + Math.sin(i * 0.4) * 3.1) % 1) * size;
      const r = 3 + ((i * 17) % 6);
      ctx.fillStyle = i % 3 === 0 ? "rgba(255,255,255,0.22)" : "rgba(90,78,76,0.16)";
      ctx.beginPath();
      ctx.arc(Math.abs(px), Math.abs(py), r, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = i % 2 === 0 ? "rgba(220,220,220,0.18)" : "rgba(45,45,45,0.18)";
      bctx.beginPath();
      bctx.arc(Math.abs(px), Math.abs(py), r, 0, Math.PI * 2);
      bctx.fill();
    }
  } else {
    ctx.fillStyle = "#2c3f59";
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "rgba(180,205,235,0.18)";
    ctx.lineWidth = 2;
    bctx.strokeStyle = "rgba(225,225,225,0.22)";
    bctx.lineWidth = 2;
    for (let i = -size; i < size * 2; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
      bctx.beginPath();
      bctx.moveTo(i, 0);
      bctx.lineTo(i + size, size);
      bctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = 8;

  return { map, bump };
}

export function createHeroKnitMaterial(tintHex = "#5c6f94"): THREE.MeshPhysicalMaterial {
  const { map, bump } = makeProceduralFabricTexture("knit", 1024);
  return new THREE.MeshPhysicalMaterial({
    color: tintHex,
    map,
    bumpMap: bump,
    bumpScale: 0.035,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.9,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color("#b8c7e0"),
  });
}

export function createHeroLeatherGloveMaterial(colorHex = "#a61c18"): THREE.MeshPhysicalMaterial {
  const { map, bump } = makeProceduralFabricTexture("leather", 1024);
  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
    map,
    bumpMap: bump,
    bumpScale: 0.025,
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.72,
    clearcoatRoughness: 0.24,
  });
}

/** Multi-part hero boxing glove with wrist cuff, crisp stitch seam, and laces. */
export function createDetailedBoxingGlove(colorHex = "#a61c18", detailed = true): THREE.Group {
  const g = new THREE.Group();
  const gloveMat = detailed
    ? createHeroLeatherGloveMaterial(colorHex)
    : new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.65 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: "#e5e7eb", roughness: 0.65 });
  const laceMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.75 });

  const main = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.54), gloveMat);
  main.castShadow = true;
  main.receiveShadow = true;
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.20, 0.30), gloveMat);
  thumb.position.set(0.24, -0.05, 0.06);
  const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.26), cuffMat);
  cuff.position.set(0, -0.03, -0.34);
  g.add(main, thumb, cuff);

  if (detailed) {
    // Crisp white wrist laces & raised leather seam
    for (let i = 0; i < 4; i++) {
      const lace = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.022), laceMat);
      lace.position.set(0, 0.095, -0.26 - i * 0.05);
      g.add(lace);
    }
    const stitch = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.018, 0.018), laceMat);
    stitch.position.set(0, 0.0, 0.265);
    g.add(stitch);
  }
  return g;
}

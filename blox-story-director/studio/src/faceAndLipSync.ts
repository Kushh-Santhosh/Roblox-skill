import * as THREE from "three";

export type Viseme = "rest" | "mbp" | "aa" | "oh" | "ee" | "smile" | "sad" | "gasp" | "laugh";
export type Emotion = "neutral" | "happy" | "laughing" | "sad" | "crying" | "angry" | "shocked" | "surprised" | "smirk";

export type WordEvent = { word: string; start: number; end: number };

export type FaceRig = {
  headJ: THREE.Object3D;
  browL?: THREE.Object3D;
  browR?: THREE.Object3D;
  browLRestY: number;
  browRRestY: number;
  mouthMesh: THREE.Mesh;
  mouthTex: THREE.CanvasTexture;
  mouthCtx: CanvasRenderingContext2D;
  lidL: THREE.Mesh;
  lidR: THREE.Mesh;
  tearL: THREE.Mesh;
  tearR: THREE.Mesh;
  lastKey: string;
};

/** Maps active word + intra-word time progress to crisp animated English visemes (`never floating black circles!`). */
export function pickSpeechViseme(word: string, progress: number): Viseme {
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return "rest";
  const idx = Math.min(clean.length - 1, Math.floor(progress * clean.length));
  const ch = clean[idx];
  if ("mbp".includes(ch)) return "mbp";
  if ("ouwq".includes(ch)) return "oh";
  if ("aei".includes(ch)) {
    if (ch === "i" || ch === "e") return "ee";
    return "aa";
  }
  return idx % 2 === 0 ? "aa" : "ee";
}

function drawMouthCanvas(ctx: CanvasRenderingContext2D, v: Viseme, showMustacheClear = false) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.clearRect(0, 0, W, H);
  const cx = W * 0.5;
  const cy = H * (showMustacheClear ? 0.56 : 0.50);
  const ink = "#1e1210";
  const lip = "#782628";
  const inside = "#451116";
  const tongue = "#e26874";
  const teeth = "#f8f9fc";

  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (v === "rest") {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx - 42, cy);
    ctx.quadraticCurveTo(cx, cy + 10, cx + 42, cy);
    ctx.stroke();
    return;
  }
  if (v === "smile") {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx - 50, cy - 10);
    ctx.quadraticCurveTo(cx, cy + 28, cx + 50, cy - 10);
    ctx.stroke();
    return;
  }
  if (v === "sad") {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx - 42, cy + 12);
    ctx.quadraticCurveTo(cx, cy - 16, cx + 42, cy + 12);
    ctx.stroke();
    return;
  }
  if (v === "mbp") {
    ctx.strokeStyle = lip;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(cx - 46, cy);
    ctx.quadraticCurveTo(cx, cy + 3, cx + 46, cy);
    ctx.stroke();
    return;
  }

  // Open visemes (`aa`, `oh`, `ee`, `gasp`, `laugh`): sculpted cavity clipped w/ clean upper teeth + soft tongue!
  let rx = 46;
  let ry = 26;
  if (v === "oh") { rx = 28; ry = 30; }
  else if (v === "ee") { rx = 52; ry = 18; }
  else if (v === "gasp") { rx = 34; ry = 36; }
  else if (v === "laugh") { rx = 58; ry = 34; }

  ctx.save();
  ctx.beginPath();
  if (v === "laugh") {
    ctx.moveTo(cx - rx, cy - 14);
    ctx.quadraticCurveTo(cx, cy - 18, cx + rx, cy - 14);
    ctx.quadraticCurveTo(cx + rx * 0.85, cy + ry * 1.4, cx, cy + ry * 1.4);
    ctx.quadraticCurveTo(cx - rx * 0.85, cy + ry * 1.4, cx - rx, cy - 14);
  } else {
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  }
  ctx.fillStyle = inside;
  ctx.fill();
  ctx.clip();

  // Upper crisp white teeth row (prevents ugly black oval hole!)
  ctx.fillStyle = teeth;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 0.48);

  // Soft coral tongue at bottom of cavity
  ctx.fillStyle = tongue;
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.72, rx * 0.62, ry * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Clean subtle outer lip contour
  ctx.strokeStyle = lip;
  ctx.lineWidth = 7;
  ctx.beginPath();
  if (v === "laugh") {
    ctx.moveTo(cx - rx, cy - 14);
    ctx.quadraticCurveTo(cx, cy - 18, cx + rx, cy - 14);
    ctx.quadraticCurveTo(cx + rx * 0.85, cy + ry * 1.4, cx, cy + ry * 1.4);
    ctx.quadraticCurveTo(cx - rx * 0.85, cy + ry * 1.4, cx - rx, cy - 14);
  } else {
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  }
  ctx.stroke();
}

export function attachFaceRig(root: THREE.Object3D, slug: string): FaceRig | null {
  let headJ: THREE.Object3D | undefined;
  let browL: THREE.Object3D | undefined;
  let browR: THREE.Object3D | undefined;
  let skinMat: THREE.Material | undefined;

  root.traverse((o) => {
    const n = o.name;
    // Strip ANY leftover baked Blender mouth/teeth/tongue/lid parts so dynamic canvas mouth & curved eyelids stay spotless!
    if ((o as THREE.Mesh).isMesh && /tongue|teeth|openmouth|_mouth|smile|lidcap|_lid(?![a-z])/i.test(n)) {
      o.visible = false;
    }
    if (n.endsWith("_HeadJ")) headJ = o;
    if (n.includes("_Brow_1")) browL = o;
    if (n.includes("_Brow_-1")) browR = o;
    if (!skinMat && (n.includes("_Head") || n.includes("_HandBox")) && (o as THREE.Mesh).isMesh) {
      skinMat = (o as THREE.Mesh).material as THREE.Material;
    }
  });
  if (!headJ) return null;

  // Dynamic smooth curved-flush mouth decal (`front cylinder y=-0.354 -> GLB +Z=+0.354, z=0.205 -> +Y=0.205`)
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;
  drawMouthCanvas(ctx, "rest");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mouthGeo = new THREE.CylinderGeometry(0.356, 0.356, 0.14, 18, 1, true, -0.26, 0.52);
  const mouthMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const mouthMesh = new THREE.Mesh(mouthGeo, mouthMat);
  mouthMesh.position.set(0, 0.205, 0.002);
  headJ.add(mouthMesh);

  // Curved thin blinking eyelid caps sitting cleanly OVER eyes (`tucked flush behind lashes so zero corner bulge at 3/4 angles`)
  const lidColor = (skinMat as THREE.MeshStandardMaterial)?.color ?? new THREE.Color("#eec0a2");
  const lidMat = new THREE.MeshStandardMaterial({ color: lidColor, roughness: 0.52, metalness: 0.0 });
  const makeLid = (sx: number) => {
    const geo = new THREE.SphereGeometry(0.078, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.50);
    const m = new THREE.Mesh(geo, lidMat);
    m.position.set(sx * 0.128, 0.342, 0.314);
    m.scale.set(0.95, 1.08, 0.44);
    m.rotation.x = -Math.PI * 0.49; // retracted cleanly up behind upper lash when open!
    headJ!.add(m);
    return m;
  };
  const lidR = makeLid(-1);
  const lidL = makeLid(1);

  // Glossy specular 3D tears (`positioned directly beneath lower eye rim so ECU shows glistening tear drop!`)
  const tearMat = new THREE.MeshPhysicalMaterial({
    color: "#bfeaff",
    roughness: 0.05,
    metalness: 0.05,
    transmission: 0.72,
    transparent: true,
    opacity: 0.94,
    ior: 1.333,
    clearcoat: 1.0,
  });
  const makeTear = (sx: number) => {
    const geo = new THREE.SphereGeometry(0.018, 12, 10);
    const m = new THREE.Mesh(geo, tearMat);
    m.position.set(sx * 0.132, 0.285, 0.358);
    m.scale.set(0.8, 1.8, 0.7);
    m.visible = false;
    headJ!.add(m);
    return m;
  };
  const tearR = makeTear(-1);
  const tearL = makeTear(1);

  return {
    headJ,
    browL,
    browR,
    browLRestY: browL ? browL.position.y : 0.44,
    browRRestY: browR ? browR.position.y : 0.44,
    mouthMesh,
    mouthTex: tex,
    mouthCtx: ctx,
    lidL,
    lidR,
    tearL,
    tearR,
    lastKey: "rest",
  };
}

export function updateFaceRig(
  rig: FaceRig | null,
  t: number,
  emotion: Emotion,
  activeWords: WordEvent[] | null,
  blinkSeed = 0.0,
  tearing = false,
  isGrandpa = false,
) {
  if (!rig) return;

  // 1. Natural blink (`1 blink every ~2.9s, duration 0.14s`) + sad/crying droop!
  const cycle = (t + blinkSeed) % 2.95;
  const blinkAmt = cycle < 0.14 ? Math.sin((cycle / 0.14) * Math.PI) : 0.0;
  let baseDrop = 0.0;
  if (emotion === "sad" || emotion === "crying") baseDrop = 0.24;
  else if (emotion === "smirk") baseDrop = 0.22;
  else if (emotion === "angry") baseDrop = 0.18;

  const lidClose = Math.min(1.0, baseDrop + blinkAmt * (1.0 - baseDrop));
  // -0.48*PI = wide open behind brow; +0.02*PI = closed shut over eye center!
  const lidPitch = THREE.MathUtils.lerp(-Math.PI * 0.48, Math.PI * 0.04, lidClose);
  rig.lidL.rotation.x = lidPitch;
  rig.lidR.rotation.x = lidPitch;

  // 2. Brow tilt matching emotion (`Note in GLB +Y up: Z-roll tilts brows cleanly`)
  const browMap: Record<Emotion, [number, number]> = {
    neutral: [0.06, 0.0],
    happy: [-0.14, 0.014],
    laughing: [-0.18, 0.020],
    sad: [-0.26, -0.008],
    crying: [-0.32, -0.010],
    angry: [0.30, -0.016],
    shocked: [-0.20, 0.030],
    surprised: [-0.18, 0.026],
    smirk: [0.12, 0.006],
  };
  const [bRoll, bDy] = browMap[emotion] ?? browMap.neutral;
  if (rig.browR) { rig.browR.rotation.z = bRoll; rig.browR.position.y = rig.browRRestY + bDy; }
  if (rig.browL) { rig.browL.rotation.z = -bRoll; rig.browL.position.y = rig.browLRestY + bDy; }

  // 3. Phoneme-accurate lip-sync ONLY while speaking (`silent characters keep resting expression!`)
  let viseme: Viseme = "rest";
  if (emotion === "happy") viseme = "smile";
  else if (emotion === "laughing") viseme = "laugh";
  else if (emotion === "sad" || emotion === "crying") viseme = "sad";
  else if (emotion === "shocked" || emotion === "surprised") viseme = "gasp";

  if (activeWords && activeWords.length > 0) {
    for (const w of activeWords) {
      if (t >= w.start && t <= w.end + 0.04) {
        const dur = Math.max(0.08, w.end - w.start);
        viseme = pickSpeechViseme(w.word, Math.min(1, (t - w.start) / dur));
        break;
      }
    }
  }

  const key = `${viseme}_${isGrandpa ? 1 : 0}`;
  if (key !== rig.lastKey) {
    drawMouthCanvas(rig.mouthCtx, viseme, isGrandpa);
    rig.mouthTex.needsUpdate = true;
    rig.lastKey = key;
  }

  // 4. Rolling 3D glossy teardrops when tearing (`visible right below lower lid through upper cheek`)
  for (const [idx, tr] of ([rig.tearR, rig.tearL] as const).entries()) {
    tr.visible = tearing;
    if (tearing) {
      const phase = ((t * 0.72 + idx * 0.45) % 1.0);
      tr.position.y = 0.292 - phase * 0.115;
      const sc = phase < 0.15 ? phase / 0.15 : 1.0;
      tr.scale.set(0.85 * sc, 1.85 * sc, 0.75 * sc);
    }
  }
}

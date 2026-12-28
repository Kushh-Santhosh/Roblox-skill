import * as THREE from "three";

export type HDFaceMood =
  | "friendly"
  | "smile"
  | "glee"
  | "laugh"
  | "love"
  | "wink"
  | "huh"
  | "nervous"
  | "angry"
  | "sad"
  | "crying"
  | "shocked"
  | "disbelief"
  | "surprise";

export type Viseme = "rest" | "mbp" | "aa" | "oh" | "ee" | "gasp" | "grin";

export type BrowMode = "auto" | "worried" | "angry" | "hopeful" | "shocked";

export type ParametricMouthOpt = {
  openness: number;
  width: number;
  roundness: number;
  smile: number;
  teeth: boolean;
  tongue: boolean;
  tremble?: number;
};

export type FaceCinemaOpts = {
  /** Use luminous painted Reference-style anime/Roblox eyes instead of static PNG sticker (`cinema_brown | cinema_emerald | cinema_blue`). */
  eyeStyle?: "png" | "cinema_brown" | "cinema_emerald" | "cinema_blue";
  /** Subtle horizontal/vertical pupil/iris look offset (`-1..+1`) for eye-line acting & glances. */
  lookX?: number;
  lookY?: number;
  /** Animated expressive eyebrows layered cleanly over base expression. */
  browMode?: BrowMode;
  /** 0..1 under-eye purple/red bruise & cheek scuffing for fight/injury drama. */
  bruiseLevel?: number;
  /** 0..1 warm cheek flush for emotional exertion or crying. */
  flushLevel?: number;
  /** Phase 4E optional continuous overrides (`existing callers omit these and behave identically`). */
  blinkOverride?: number;
  browRaise?: number;
  browTilt?: number;
  squintLevel?: number;
  pupilScale?: number;
  mouthShape?: ParametricMouthOpt;
};

export type WordCue = {
  word: string;
  start: number;
  end: number;
  speaker: string;
  mood: HDFaceMood;
};

export type BlenderHDFaceRig = {
  headJ: THREE.Object3D;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  faces: Record<HDFaceMood, HTMLImageElement>;
  skinHex: string;
  lastKey: string;
};

export function pickViseme(word: string, prog: number): Viseme {
  const c = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!c) return "rest";
  const i = Math.min(c.length - 1, Math.floor(prog * c.length));
  const ch = c[i];
  if ("mbp".includes(ch)) return "mbp";
  if ("ouwq".includes(ch)) return "oh";
  if ("ei".includes(ch)) return "ee";
  return i % 2 === 0 ? "aa" : "ee";
}

function makeHairStrandBump(): THREE.CanvasTexture {
  const b = document.createElement("canvas");
  b.width = 256; b.height = 256;
  const btx = b.getContext("2d")!;
  btx.fillStyle = "#808080";
  btx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 200; i++) {
    const x = (i / 200) * 256 + ((i * 37) % 7) - 3;
    btx.strokeStyle = (i % 2 === 0) ? "#dcdcdc" : "#3a3a3a";
    btx.lineWidth = 2.0 + (i % 3) * 0.5;
    btx.beginPath();
    btx.moveTo(x, 0);
    btx.bezierCurveTo(x + Math.sin(i) * 8, 85, x - Math.cos(i) * 8, 170, x, 256);
    btx.stroke();
  }

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  return bumpMap;
}

function makeKnitBumpTexture(): THREE.CanvasTexture {
  const b = document.createElement("canvas");
  b.width = 256; b.height = 256;
  const ctx = b.getContext("2d")!;
  for (let x = 0; x < 256; x++) {
    const v = Math.round(128 + Math.sin((x / 256) * Math.PI * 32) * 115);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 1, 256);
  }
  const tex = new THREE.CanvasTexture(b);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/** Restores rich tactile Blender hair strands, ribbed knit sweater grooves & cotton weave in Three.js while preserving exact hair color! */
export function enhanceBlenderCastTextures(root: THREE.Object3D) {
  const hairBump = makeHairStrandBump();
  const knitBump = makeKnitBumpTexture();

  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const mesh = o as THREE.Mesh;
    const nm = mesh.name;
    const mat = (mesh.material as THREE.MeshStandardMaterial).clone();

    if (/Spike_|Hair|WaveLock|Bang_|Bun/i.test(nm) && !/Hairband/i.test(nm)) {
      mat.bumpMap = hairBump;
      mat.bumpScale = 0.042;
      mat.roughness = /Crown|HairPart|HairTopDome|BackCap|BackDrape/i.test(nm) ? 0.66 : 0.54;
      mat.envMapIntensity = 0.42;
    } else if (/Torso|UpperArm|LowerArm|RolledCuff|Scarf|Card|PurpleTop|LegWarmer|Chest|Sweater|Beanie|Vest/i.test(nm)) {
      mat.bumpMap = knitBump;
      mat.bumpScale = 0.028;
      mat.roughness = 0.78;
    } else if (/Thigh|Shin|PantCuff|Cargo|Pleat|Skirt|Pants/i.test(nm)) {
      mat.bumpMap = knitBump;
      mat.bumpScale = 0.010;
      mat.roughness = 0.74;
    }
    mesh.material = mat;
  });
}

function drawCinemaPaintedEyesAndMouth(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  eyeStyle: "cinema_brown" | "cinema_emerald" | "cinema_blue",
  mood: HDFaceMood,
  viseme: Viseme | null,
  gazeDx: number,
  gazeDy: number,
  cinema?: FaceCinemaOpts,
  animTime = 0,
) {
  const pal =
    eyeStyle === "cinema_emerald"
      ? { top: "#173d27", mid: "#2e734a", bot: "#8ce0a8" }
      : eyeStyle === "cinema_blue"
      ? { top: "#103260", mid: "#256fc4", bot: "#82ccff" }
      : { top: "#241108", mid: "#5c321a", bot: "#b46c3a" };

  // Soft airbrushed warm cheek blush + delicate nose shadow (`Reference Nine Count face warmth!`)
  for (const side of [-1, 1] as const) {
    const bx = W * 0.5 + side * W * 0.22;
    const by = H * 0.52;
    const bg = ctx.createRadialGradient(bx, by, 4, bx, by, 52);
    bg.addColorStop(0, "rgba(228, 108, 96, 0.26)");
    bg.addColorStop(1, "rgba(228, 108, 96, 0)");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(bx, by, 52, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const ng = ctx.createRadialGradient(W * 0.5, H * 0.54, 2, W * 0.5, H * 0.54, 22);
  ng.addColorStop(0, "rgba(175, 105, 80, 0.24)");
  ng.addColorStop(1, "rgba(175, 105, 80, 0)");
  ctx.fillStyle = ng;
  ctx.beginPath();
  ctx.arc(W * 0.5, H * 0.54, 22, 0, Math.PI * 2);
  ctx.fill();

  // Large expressive Roblox/anime eyes w/ feathered upper lash wings (`placed lower-wide at H*0.36!`)
  const eyeY = H * 0.36;
  const squint = THREE.MathUtils.clamp(cinema?.squintLevel ?? 0, 0, 1);
  const pupScale = THREE.MathUtils.clamp(cinema?.pupilScale ?? 1.0, 0.55, 1.45);
  for (const side of [-1, 1] as const) {
    const ex = W * 0.5 + side * W * 0.175;
    if (squint > 0.62) {
      // Happy / laughing crescent eye-smile (`^^`)
      ctx.strokeStyle = "#171110";
      ctx.lineCap = "round";
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(ex - 40, eyeY + 4);
      ctx.quadraticCurveTo(ex, eyeY - 36, ex + 40, eyeY + 4);
      ctx.stroke();
      continue;
    }

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(ex - 42, eyeY - 48 + squint * 16, 84, Math.max(44, 96 - squint * 32), 36);
    ctx.fillStyle = "#fafbff";
    ctx.fill();
    ctx.clip();

    // Soft top-lid cast shadow inside eye whites
    const sg = ctx.createLinearGradient(ex, eyeY - 48, ex, eyeY - 14);
    sg.addColorStop(0, "rgba(145, 160, 190, 0.42)");
    sg.addColorStop(1, "rgba(145, 160, 190, 0)");
    ctx.fillStyle = sg;
    ctx.fillRect(ex - 46, eyeY - 50, 92, 40);

    // Tracked gradient iris (`moves cleanly with gazeDx / gazeDy!`)
    const ix = ex + gazeDx * 0.9;
    const iy = eyeY + 2 + gazeDy * 0.85;
    const ig = ctx.createLinearGradient(ix, iy - 34, ix, iy + 36);
    ig.addColorStop(0, pal.top);
    ig.addColorStop(0.55, pal.mid);
    ig.addColorStop(1, pal.bot);
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.ellipse(ix, iy, 31 * (0.9 + pupScale * 0.1), 37 * (0.9 + pupScale * 0.1), 0, 0, Math.PI * 2);
    ctx.fill();

    // Rich deep pupil + upper iris crescent shadow
    ctx.fillStyle = "#0e0a09";
    ctx.beginPath();
    ctx.ellipse(ix, iy + 1, 16 * pupScale, 20 * pupScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bright upper catchlight + delicate bottom reflection arc
    ctx.fillStyle = "rgba(255,255,255,0.96)";
    ctx.beginPath();
    ctx.ellipse(ix - 11, iy - 14, 10, 11, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.beginPath();
    ctx.ellipse(ix + 10, iy + 14, 5, 4.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Tapered dark upper eyelash arch + subtle outer lash wing (`zero heavy bottom cartoon ring!`)
    ctx.strokeStyle = "#171110";
    ctx.lineCap = "round";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(ex - side * 42, eyeY - 22 + squint * 14);
    ctx.quadraticCurveTo(ex, eyeY - 58 + squint * 18, ex + side * 46, eyeY - 24 + squint * 14);
    ctx.stroke();

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "rgba(35, 22, 18, 0.45)";
    ctx.beginPath();
    ctx.moveTo(ex - 26, eyeY + 46 - squint * 14);
    ctx.quadraticCurveTo(ex, eyeY + 51 - squint * 18, ex + 26, eyeY + 46 - squint * 14);
    ctx.stroke();
  }

  // Delicate small Reference-scale mouth (`tucked softly at H*0.72!`)
  const mx = W * 0.5;
  const my = H * 0.72;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const ms = cinema?.mouthShape;
  if (ms) {
    const tremY = (ms.tremble ?? 0) > 0.05 ? Math.sin(animTime * 28) * 3.5 * (ms.tremble ?? 0) : 0;
    const wHalf = 34 * THREE.MathUtils.clamp(ms.width, 0.4, 1.45);
    const smileLift = THREE.MathUtils.clamp(ms.smile, -1, 1) * 18;
    if (ms.openness < 0.06) {
      ctx.strokeStyle = "#241412";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(mx - wHalf, my - smileLift * 0.35 + tremY);
      ctx.quadraticCurveTo(mx, my + smileLift + 3 - tremY * 0.6, mx + wHalf, my - smileLift * 0.35 + tremY);
      ctx.stroke();
    } else {
      const rx = THREE.MathUtils.clamp(38 * ms.width * (1 - ms.roundness * 0.32), 18, 56);
      const ry = THREE.MathUtils.clamp(6 + ms.openness * 34 * (0.75 + ms.roundness * 0.35), 7, 40);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(mx, my + tremY * 0.4, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#321016";
      ctx.fill();
      ctx.clip();
      if (ms.teeth && ry > 12) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(mx - rx * 1.1, my - ry * 1.05 + smileLift * 0.15, rx * 2.2, ry * 0.56);
      }
      if (ms.tongue && ry > 14) {
        ctx.fillStyle = "#e36978";
        ctx.beginPath();
        ctx.ellipse(mx, my + ry * 0.78, rx * 0.65, ry * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = "#241412";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(mx, my + tremY * 0.4, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }

  if (!viseme || viseme === "rest") {
    ctx.strokeStyle = "#241412";
    ctx.lineWidth = 7;
    ctx.beginPath();
    if (mood === "sad" || mood === "crying" || mood === "nervous") {
      ctx.moveTo(mx - 32, my + 6);
      ctx.quadraticCurveTo(mx - 16, my - 8, mx, my + 3);
      ctx.quadraticCurveTo(mx + 16, my - 8, mx + 32, my + 6);
    } else if (mood === "angry" || mood === "disbelief") {
      ctx.moveTo(mx - 30, my + 8);
      ctx.quadraticCurveTo(mx, my - 8, mx + 30, my + 6);
    } else if (mood === "shocked" || mood === "surprise") {
      ctx.fillStyle = "#2b0d12";
      ctx.beginPath();
      ctx.ellipse(mx, my, 20, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.stroke();
      return;
    } else {
      ctx.moveTo(mx - 32, my - 4);
      ctx.quadraticCurveTo(mx, my + 16, mx + 32, my - 4);
    }
    ctx.stroke();
  } else if (viseme === "mbp") {
    ctx.strokeStyle = "#241412";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(mx - 38, my);
    ctx.quadraticCurveTo(mx, my + 5, mx + 38, my);
    ctx.stroke();
  } else {
    let rx = 40, ry = 26;
    if (viseme === "oh") { rx = 24; ry = 30; }
    else if (viseme === "ee") { rx = 48; ry = 20; }
    else if (viseme === "gasp") { rx = 30; ry = 34; }
    else if (viseme === "grin") { rx = 50; ry = 28; }
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#321016";
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(mx - rx * 1.1, my - ry * 1.1, rx * 2.2, ry * 0.56);
    ctx.fillStyle = "#e36978";
    ctx.beginPath();
    ctx.ellipse(mx, my + ry * 0.78, rx * 0.65, ry * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "#241412";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawHDFaceWithWordLipSync(
  ctx: CanvasRenderingContext2D,
  faceImg: HTMLImageElement,
  mood: HDFaceMood,
  viseme: Viseme | null,
  blinkAmt: number,
  skinHex: string,
  sweat: boolean,
  tears: boolean,
  tearPhase: number,
  cinema?: FaceCinemaOpts,
) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.clearRect(0, 0, W, H);

  // Center-crop the Roblox 1024x1024 PNG (`0.16..0.84 X, 0.14..0.86 Y`) so eyes, brows & mouth scale harmoniously onto Head!
  const iw = faceImg.naturalWidth || 1024;
  const ih = faceImg.naturalHeight || 1024;
  const sx = iw * 0.16, sy = ih * 0.14, sw = iw * 0.68, sh = ih * 0.72;
  const gazeDx = THREE.MathUtils.clamp(cinema?.lookX ?? 0, -1, 1) * 14;
  const gazeDy = THREE.MathUtils.clamp(cinema?.lookY ?? 0, -1, 1) * 10;

  if (cinema?.eyeStyle && cinema.eyeStyle !== "png") {
    drawCinemaPaintedEyesAndMouth(ctx, W, H, cinema.eyeStyle, mood, viseme, gazeDx, gazeDy, cinema, tearPhase);
  } else if (faceImg.complete && faceImg.naturalWidth > 0) {
    if (!viseme || viseme === "rest") {
      // Shift eye strip delicately with gaze (`lookX/lookY`) while keeping mouth centered
      if (Math.abs(gazeDx) > 0.5 || Math.abs(gazeDy) > 0.5) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W, H * 0.54);
        ctx.clip();
        ctx.drawImage(faceImg, sx, sy, sw, sh, gazeDx, gazeDy, W, H);
        ctx.restore();
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, H * 0.54, W, H * 0.46);
        ctx.clip();
        ctx.drawImage(faceImg, sx, sy, sw, sh, 0, 0, W, H);
        ctx.restore();
      } else {
        ctx.drawImage(faceImg, sx, sy, sw, sh, 0, 0, W, H);
      }
    } else {
      // Speaking word -> draw genuine Roblox HD Eyes & Brows (`top 52% of cropped region`) + live animated phoneme mouth below!
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, H * 0.54);
      ctx.clip();
      ctx.drawImage(faceImg, sx, sy, sw, sh, gazeDx, gazeDy, W, H);
      ctx.restore();

      const mx = W * 0.5;
      const my = H * 0.72;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (viseme === "mbp") {
        ctx.strokeStyle = "#11131a";
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(mx - 62, my);
        ctx.quadraticCurveTo(mx, my + 8, mx + 62, my);
        ctx.stroke();
      } else {
        let rx = 68;
        let ry = 42;
        if (viseme === "oh") { rx = 40; ry = 46; }
        else if (viseme === "ee") { rx = 78; ry = 30; }
        else if (viseme === "gasp") { rx = 48; ry = 54; }
        else if (viseme === "grin") { rx = 82; ry = 48; }

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#260b10";
        ctx.fill();
        ctx.clip();

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(mx - rx * 1.1, my - ry * 1.1, rx * 2.2, ry * 0.58);
        ctx.fillStyle = "#e36978";
        ctx.beginPath();
        ctx.ellipse(mx, my + ry * 0.78, rx * 0.65, ry * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = "#11131a";
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // Subtle warm cheek flush (crying / exertion / embarrassment)
  if ((cinema?.flushLevel ?? 0) > 0.02) {
    const fl = THREE.MathUtils.clamp(cinema?.flushLevel ?? 0, 0, 1);
    for (const sxF of [-1, 1] as const) {
      const fx = W * 0.5 + sxF * W * 0.24;
      const fy = H * 0.54;
      const fg = ctx.createRadialGradient(fx, fy, 4, fx, fy, 48);
      fg.addColorStop(0, `rgba(225, 92, 92, ${0.42 * fl})`);
      fg.addColorStop(1, "rgba(225, 92, 92, 0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(fx, fy, 48, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Realistic purple-crimson under-eye bruise & cheek scuffing (`Part 1 & 2 fight drama!`)
  if ((cinema?.bruiseLevel ?? 0) > 0.02) {
    const br = THREE.MathUtils.clamp(cinema?.bruiseLevel ?? 0, 0, 1);
    const bg = ctx.createRadialGradient(W * 0.67, H * 0.43, 6, W * 0.67, H * 0.43, 52);
    bg.addColorStop(0, `rgba(92, 34, 72, ${0.72 * br})`);
    bg.addColorStop(0.6, `rgba(135, 58, 72, ${0.44 * br})`);
    bg.addColorStop(1, "rgba(135, 58, 72, 0)");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(W * 0.67, H * 0.43, 52, 32, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(148, 36, 44, ${0.75 * br})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(W * 0.26, H * 0.52);
    ctx.lineTo(W * 0.34, H * 0.56);
    ctx.stroke();
  }

  // Expressive cinematic eyebrows overlay (`auto-draws crisp brows when eyeStyle != "png", or when browMode != "auto"`)
  const autoBrowMode: BrowMode | null =
    cinema?.browMode && cinema.browMode !== "auto"
      ? cinema.browMode
      : cinema?.eyeStyle && cinema.eyeStyle !== "png"
      ? mood === "sad" || mood === "crying" || mood === "nervous"
        ? "worried"
        : mood === "angry" || mood === "disbelief"
        ? "angry"
        : mood === "shocked" || mood === "surprise"
        ? "shocked"
        : "hopeful"
      : null;

  if (cinema?.browRaise !== undefined || cinema?.browTilt !== undefined) {
    const raisePx = -THREE.MathUtils.clamp(cinema?.browRaise ?? 0, -1, 1) * 18;
    const tiltPx = THREE.MathUtils.clamp(cinema?.browTilt ?? 0, -1, 1) * 15;
    ctx.strokeStyle = "#3a1e12";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    for (const side of [-1, 1] as const) {
      const cx = W * 0.5 + side * W * 0.175 + gazeDx * 0.4;
      const by = H * 0.145 + gazeDy * 0.3 + raisePx;
      const arch = -8 - THREE.MathUtils.clamp(cinema?.browRaise ?? 0, -0.5, 1) * 10;
      ctx.beginPath();
      ctx.moveTo(cx - side * 38, by + tiltPx);
      ctx.quadraticCurveTo(cx, by + arch, cx + side * 38, by - tiltPx * 0.65);
      ctx.stroke();
    }
  } else if (autoBrowMode) {
    ctx.strokeStyle = "#3a1e12";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    for (const side of [-1, 1] as const) {
      const cx = W * 0.5 + side * W * 0.175 + gazeDx * 0.4;
      const by = H * 0.145 + gazeDy * 0.3;
      ctx.beginPath();
      if (autoBrowMode === "worried") {
        ctx.moveTo(cx - side * 38, by - 10);
        ctx.quadraticCurveTo(cx, by - 2, cx + side * 38, by + 8);
      } else if (autoBrowMode === "angry") {
        ctx.moveTo(cx - side * 38, by + 12);
        ctx.quadraticCurveTo(cx, by - 2, cx + side * 38, by - 12);
      } else if (autoBrowMode === "shocked") {
        ctx.moveTo(cx - 38, by - 10);
        ctx.quadraticCurveTo(cx, by - 26, cx + 38, by - 10);
      } else {
        ctx.moveTo(cx - 36, by - 4);
        ctx.quadraticCurveTo(cx, by - 14, cx + 36, by - 4);
      }
      ctx.stroke();
    }
  }

  // Animated blue streaming cheek tears during sad / crying beats (`matches ref 01:13-01:43!`)
  if (tears) {
    for (const sx of [-1, 1] as const) {
      const tx = W * 0.5 + sx * W * 0.165;
      const g = ctx.createLinearGradient(tx, H * 0.44, tx, H * 0.84);
      g.addColorStop(0, "rgba(130, 212, 255, 0.92)");
      g.addColorStop(1, "rgba(92, 185, 248, 0.72)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(tx - 15, H * 0.45, 30, H * 0.34, 14);
      ctx.fill();
      // Traveling shiny highlight beads down tear stream
      const beadY = H * (0.48 + ((tearPhase * 0.45 + (sx > 0 ? 0.5 : 0)) % 1) * 0.28);
      ctx.fillStyle = "rgba(235, 250, 255, 0.95)";
      ctx.beginPath();
      ctx.ellipse(tx - 4, beadY, 6, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Smooth seamless blink: erase tall open-eye region down to transparent 3D lit head skin & draw closed eyelid arcs!
  if (blinkAmt > 0.15) {
    const coverH = H * 0.36 * blinkAmt;
    ctx.clearRect(W * 0.22, H * 0.08, W * 0.56, coverH);
    if (blinkAmt > 0.72) {
      ctx.strokeStyle = "#181414";
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      for (const sx of [-1, 1] as const) {
        const cx = W * 0.5 + sx * W * 0.16;
        ctx.beginPath();
        ctx.moveTo(cx - 46, H * 0.32);
        ctx.quadraticCurveTo(cx, H * 0.35, cx + 46, H * 0.32);
        ctx.stroke();
      }
    }
  }

  // Optional comic sweat drop on temple during shock/panic
  if (sweat) {
    const sx = W * 0.80;
    const sy = H * 0.27;
    ctx.fillStyle = "#98dcff";
    ctx.strokeStyle = "#141820";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 26);
    ctx.quadraticCurveTo(sx + 24, sy + 10, sx, sy + 24);
    ctx.quadraticCurveTo(sx - 24, sy + 10, sx, sy - 26);
    ctx.fill();
    ctx.stroke();
  }
}

export function attachBlenderHDFaceRig(
  root: THREE.Object3D,
  faces: Record<HDFaceMood, HTMLImageElement>,
  skinHex = "#efbe9f",
): BlenderHDFaceRig | null {
  let headJ: THREE.Object3D | undefined;
  let headMesh: THREE.Mesh | undefined;
  root.traverse((o) => {
    if (o.name.endsWith("_HeadJ")) headJ = o;
    if ((o as THREE.Mesh).isMesh && (o.name.endsWith("_Head") || o.name === "Head")) {
      headMesh = o as THREE.Mesh;
    }
    // Also clean any residual face bits just in case
    if ((o as THREE.Mesh).isMesh && /OpenMouth|_Mouth|LidCap|Tongue|Teeth/i.test(o.name)) {
      o.visible = false;
    }
  });
  if (!headJ) return null;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  drawHDFaceWithWordLipSync(ctx, faces.friendly, "friendly", null, 0, skinHex, false, false, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  // Auto-measure exact head radius (`0.326` for Starter_Blocky_Rig Heads, `0.358` for legacy V2 Heads!) so face hugs cheeks w/ zero gap!
  let faceRadius = 0.358;
  let faceH = 0.39;
  let faceY = 0.268;
  if (headMesh) {
    headMesh.geometry.computeBoundingBox();
    const bb = headMesh.geometry.boundingBox;
    if (bb) {
      const sx = bb.max.x - bb.min.x;
      if (sx > 0.45 && sx < 0.72) {
        faceRadius = sx * 0.5 + 0.004;
        faceH = (bb.max.y - bb.min.y) * 0.60;
        faceY = 0.31;
      }
    }
  }
  const faceGeo = new THREE.CylinderGeometry(faceRadius, faceRadius, faceH, 28, 1, true, -0.56, 1.12);
  // Lit MeshStandardMaterial so hair bangs cast REAL shadows onto brow/eyes & ambient mood shades cheeks!
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: 0.62,
    metalness: 0.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.receiveShadow = true;
  faceMesh.position.set(0, faceY, 0.002);
  headJ.add(faceMesh);

  return { headJ, canvas, ctx, tex, faces, skinHex, lastKey: "" };
}

export function updateBlenderHDFace(
  rig: BlenderHDFaceRig | null,
  t: number,
  mood: HDFaceMood,
  activeWord: WordCue | null,
  seed = 0,
  sweat = false,
  forceTears = false,
  forceEyesClosed = false,
  cinema?: FaceCinemaOpts,
) {
  if (!rig) return;
  const cyc = (t + seed) % 2.8;
  const autoBlinkAmt = forceEyesClosed ? 1 : cyc < 0.14 ? Math.sin((cyc / 0.14) * Math.PI) : 0;
  const blinkAmt =
    cinema?.blinkOverride !== undefined
      ? THREE.MathUtils.clamp(forceEyesClosed ? 1 : cinema.blinkOverride, 0, 1)
      : autoBlinkAmt;
  // Draw animated cheek tears for non-PNG cinema eye styles even when mood === "crying"
  const usingPaintedEyes = Boolean(cinema?.eyeStyle && cinema.eyeStyle !== "png");
  const showTears = forceTears && (mood !== "crying" || usingPaintedEyes);
  const tearStep = showTears ? Math.floor(t * 10) : 0;

  let viseme: Viseme | null = null;
  if (activeWord) {
    const dur = Math.max(0.08, activeWord.end - activeWord.start);
    const p = THREE.MathUtils.clamp((t - activeWord.start) / dur, 0, 1);
    viseme = pickViseme(activeWord.word, p);
  }

  const ms = cinema?.mouthShape;
  const msKey = ms
    ? `${Math.round(ms.openness * 16)}_${Math.round(ms.width * 10)}_${Math.round(ms.roundness * 10)}_${Math.round(ms.smile * 10)}_${ms.teeth ? 1 : 0}_${ms.tongue ? 1 : 0}_${Math.round((ms.tremble ?? 0) * 8)}`
    : "0";
  const cKey = cinema
    ? `${cinema.eyeStyle ?? "png"}_${Math.round((cinema.lookX ?? 0) * 8)}_${Math.round((cinema.lookY ?? 0) * 8)}_${cinema.browMode ?? "a"}_${Math.round((cinema.browRaise ?? 0) * 8)}_${Math.round((cinema.browTilt ?? 0) * 8)}_${Math.round((cinema.squintLevel ?? 0) * 8)}_${Math.round((cinema.pupilScale ?? 1) * 8)}_${Math.round((cinema.bruiseLevel ?? 0) * 5)}_${Math.round((cinema.flushLevel ?? 0) * 5)}_${msKey}`
    : "0";
  const key = `${mood}_${viseme ?? "static"}_${Math.round(blinkAmt * 5)}_${sweat ? 1 : 0}_${tearStep}_${cKey}`;
  if (key !== rig.lastKey) {
    const img = rig.faces[mood] ?? rig.faces.friendly;
    drawHDFaceWithWordLipSync(rig.ctx, img, mood, viseme, blinkAmt, rig.skinHex, sweat, showTears, t, cinema);
    rig.tex.needsUpdate = true;
    rig.lastKey = key;
  }
}

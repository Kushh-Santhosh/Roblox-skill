import * as THREE from "three";

/**
 * 1) High-Res 2048px Animated Macro Eye (`00:00-00:02.7` opening freeze + `01:55.6-01:59` tear drop finale).
 * Matches Milo's emerald eye, curved animated eyelid blink, orange hair tips, freckles & glistening tear drop.
 */
export type MacroEyeRig = {
  group: THREE.Group;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  lastStep: number;
};

function drawMacroEyeFrame(ctx: CanvasRenderingContext2D, blink: number, tearProg: number, isFinale: boolean) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;

  // Warm peach skin base
  const skinGrad = ctx.createLinearGradient(0, 0, 0, H);
  skinGrad.addColorStop(0, "#eec0a2");
  skinGrad.addColorStop(1, "#e5b08f");
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, W, H);

  const cx = W * 0.52;
  const cy = H * 0.44;
  const rIris = W * 0.155;
  const eyeRx = W * 0.215;
  const eyeRy = W * 0.235; // Keep circular proportions regardless of tall portrait 1024x1792 canvas!

  // Crisp Eye Whites & Soft Shadow rim
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, eyeRx, eyeRy, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#fcfdfd";
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#d49a7c";
  ctx.stroke();
  ctx.clip();

  // Emerald-teal Iris outer ring + radial iris glow
  const irisGrad = ctx.createRadialGradient(cx, cy, rIris * 0.2, cx, cy, rIris);
  irisGrad.addColorStop(0, "#1c4a35");
  irisGrad.addColorStop(0.55, "#42a874");
  irisGrad.addColorStop(0.92, "#2f8c60");
  irisGrad.addColorStop(1, "#163828");
  ctx.beginPath();
  ctx.arc(cx, cy, rIris, 0, Math.PI * 2);
  ctx.fillStyle = irisGrad;
  ctx.fill();

  // Deep Pupil
  ctx.beginPath();
  ctx.arc(cx, cy, rIris * 0.48, 0, Math.PI * 2);
  ctx.fillStyle = "#101418";
  ctx.fill();

  // Glossy Dual Specular Catchlights
  ctx.beginPath();
  ctx.arc(cx - rIris * 0.34, cy - rIris * 0.34, rIris * 0.26, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.96)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + rIris * 0.30, cy + rIris * 0.28, rIris * 0.11, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.fill();

  // Eyelid Blink Curtain
  if (blink > 0.02) {
    const lidBottom = (cy - eyeRy) + eyeRy * 1.95 * blink;
    ctx.fillStyle = "#e8b494";
    ctx.fillRect(0, 0, W, lidBottom);
    ctx.strokeStyle = "#221614";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(cx - eyeRx * 1.05, lidBottom);
    ctx.quadraticCurveTo(cx, lidBottom + 36, cx + eyeRx * 1.05, lidBottom);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle curved dark-lash outline & Milo orange eyebrow
  ctx.strokeStyle = "#181414";
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.ellipse(cx, cy, eyeRx, eyeRy, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();

  ctx.strokeStyle = "#d97a2c";
  ctx.lineWidth = 28;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(W * 0.62, H * 0.20);
  ctx.quadraticCurveTo(W * 0.78, H * 0.16, W * 0.92, H * 0.20);
  ctx.stroke();

  // Cute Milo Freckles across lower cheek bridge
  ctx.fillStyle = "#cf8456";
  for (const [fx, fy] of [[0.24, 0.65], [0.33, 0.67], [0.42, 0.65], [0.56, 0.67], [0.68, 0.65], [0.77, 0.64]]) {
    ctx.beginPath();
    ctx.arc(W * fx, H * fy, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flat nose/mouth edge cue far-left (`matching ref framing 01:56!`)
  ctx.strokeStyle = "#3a251c";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(W * 0.0, H * 0.72);
  ctx.lineTo(W * 0.18, H * 0.72);
  ctx.stroke();

  // Glistening Teardrop swelling on lower lid & rolling down in finale (cleanly ABOVE bottom caption area!)
  const lidY = cy + eyeRy * 0.82;
  const dropY = isFinale ? lidY + tearProg * W * 0.14 : lidY;
  ctx.fillStyle = "rgba(182, 232, 255, 0.86)";
  ctx.beginPath();
  ctx.ellipse(cx + W * 0.01, lidY, W * 0.092, W * 0.032, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isFinale || tearProg > 0.25) {
    ctx.fillStyle = "rgba(198, 240, 255, 0.90)";
    ctx.beginPath();
    ctx.ellipse(cx + W * 0.015, dropY, W * 0.038, W * 0.062 * (0.65 + tearProg * 0.55), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath();
    ctx.arc(cx + W * 0.004, dropY - 12, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Overhanging Sculpted Ginger Bang Tips along top edge!
  const bangs = [
    [0.08, 0.0, 0.16, 0.26, 0.28, 0.0],
    [0.24, 0.0, 0.42, 0.28, 0.56, 0.0],
    [0.52, 0.0, 0.72, 0.24, 0.88, 0.0],
  ];
  for (const [x0, y0, x1, y1, x2, y2] of bangs) {
    const bg = ctx.createLinearGradient(x0 * W, 0, x1 * W, y1 * H);
    bg.addColorStop(0, "#eb9846");
    bg.addColorStop(1, "#c86822");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(x0 * W, y0 * H);
    ctx.quadraticCurveTo(x1 * W - 30, y1 * H, x1 * W, y1 * H);
    ctx.quadraticCurveTo(x1 * W + 30, y1 * H * 0.65, x2 * W, y2 * H);
    ctx.closePath();
    ctx.fill();
  }
}

export function createMacroEyeRig(): MacroEyeRig {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1792;
  const ctx = canvas.getContext("2d")!;
  drawMacroEyeFrame(ctx, 0, 0.15, false);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.08, 1.90),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
  );
  const group = new THREE.Group();
  group.add(mesh);
  return { group, canvas, ctx, tex, lastStep: -1 };
}

export function updateMacroEye(rig: MacroEyeRig, t: number, isFinale: boolean) {
  let blink = 0;
  let tearProg = 0;
  if (!isFinale) {
    // Open -> crisp slow blink around t=1.35..1.65 -> tear catchlight!
    if (t >= 1.25 && t <= 1.72) {
      blink = Math.sin(((t - 1.25) / 0.47) * Math.PI);
    }
    tearProg = THREE.MathUtils.clamp((t - 1.5) / 1.1, 0, 0.4);
  } else {
    // Tear drops cleanly over cheek across last 3 seconds!
    const u = THREE.MathUtils.clamp((t - 115.6) / 3.2, 0, 1);
    tearProg = u * u;
    if (u > 0.72) blink = THREE.MathUtils.clamp((u - 0.72) / 0.28, 0, 1) * 0.85;
  }
  const key = Math.round(blink * 30) * 100 + Math.round(tearProg * 30) + (isFinale ? 10000 : 0);
  if (key !== rig.lastStep) {
    drawMacroEyeFrame(rig.ctx, blink, tearProg, isFinale);
    rig.tex.needsUpdate = true;
    rig.lastStep = key;
  }
}

/**
 * 2) Suspended Refractive Water Droplet w/ Inverted Town Sky/Street Image Inside (`00:04.4 - 00:10.6`).
 */
export function createHeroWaterDroplet(): THREE.Group {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 28, 24),
    new THREE.MeshPhysicalMaterial({
      color: "#e2f7ff",
      roughness: 0.02,
      transmission: 0.94,
      transparent: true,
      opacity: 0.92,
      ior: 1.333,
      clearcoat: 1.0,
    }),
  );
  outer.scale.set(0.86, 1.24, 0.86);

  // Inverted miniature street scene texture core (`matches ref 00:09 refractive drop POV!`)
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const ctx = c.getContext("2d")!;
  // Upside-down street: road & silhouettes on TOP, overcast sky at BOTTOM!
  ctx.fillStyle = "#5c6c82";
  ctx.fillRect(0, 0, 256, 132);
  ctx.fillStyle = "#8aa2be";
  ctx.fillRect(0, 132, 256, 124);
  ctx.fillStyle = "#222630";
  ctx.fillRect(46, 75, 36, 75);
  ctx.fillRect(166, 68, 42, 82);
  ctx.fillStyle = "#c94238";
  ctx.beginPath(); ctx.arc(187, 152, 34, 0, Math.PI, true); ctx.fill();
  const coreTex = new THREE.CanvasTexture(c);
  coreTex.colorSpace = THREE.SRGBColorSpace;
  const inner = new THREE.Mesh(
    new THREE.SphereGeometry(0.088, 20, 16),
    new THREE.MeshBasicMaterial({ map: coreTex, transparent: true, opacity: 0.58 }),
  );
  inner.scale.set(0.84, 1.20, 0.84);
  g.add(outer, inner);
  return g;
}

/**
 * 3) Colorful Triangular Street Party Bunting Strings across Master Town (`00:34 - 01:55`).
 */
export function createPartyBunting(): THREE.Group {
  const g = new THREE.Group();
  const ropeMat = new THREE.MeshStandardMaterial({ color: "#2d3038", roughness: 0.8 });
  const colors = ["#ef4848", "#3b8ee8", "#f4ca36", "#50c46c", "#e87e34", "#a864e8"];
  const mats = colors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, side: THREE.DoubleSide }));
  const triGeo = new THREE.ConeGeometry(0.18, 0.34, 3);

  const spans = [-26, -16, -6, 4, 14, 24];
  for (let s = 0; s < spans.length; s++) {
    const xA = spans[s];
    const xB = xA + 9.0;
    const zA = s % 2 === 0 ? 7.8 : -7.8;
    const zB = -zA;
    const nFlags = 14;
    for (let i = 0; i <= nFlags; i++) {
      const u = i / nFlags;
      const x = THREE.MathUtils.lerp(xA, xB, u);
      const z = THREE.MathUtils.lerp(zA, zB, u);
      const sag = Math.sin(u * Math.PI) * 0.65;
      const y = 6.35 - sag;
      if (i < nFlags) {
        const flag = new THREE.Mesh(triGeo, mats[(i + s) % mats.length]);
        flag.position.set(x, y - 0.18, z);
        flag.rotation.z = Math.PI;
        flag.rotation.y = Math.atan2(zB - zA, xB - xA);
        flag.castShadow = true;
        g.add(flag);
      }
      if (i === Math.floor(nFlags / 2)) {
        const len = Math.hypot(xB - xA, zB - zA);
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 6), ropeMat);
        rope.position.set((xA + xB) * 0.5, 6.0, 0);
        rope.rotation.z = Math.PI / 2;
        rope.rotation.y = -Math.atan2(zB - zA, xB - xA);
        g.add(rope);
      }
    }
  }
  return g;
}

/**
 * 4) Falling & Swirling Multi-Message Paper Notes (`01:42.8 single hero note -> 01:45.6..01:51.5 180-note storm!`).
 */
export type FallingPaperItem = {
  mesh: THREE.Mesh;
  x0: number;
  y0: number;
  z0: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  delay: number;
};

export type PaperStormRig = {
  group: THREE.Group;
  heroNote: THREE.Mesh;
  notes: FallingPaperItem[];
};

function makeNoteCardTexture(l1: string, l2 = "", arrow = false, heart = false): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 320;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#faf8f4";
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = "#d8d4cb";
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 308);
  ctx.fillStyle = "#16181e";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const sz = Math.max(l1.length, l2.length) > 13 ? 40 : 48;
  ctx.font = `900 ${sz}px "Arial Black", sans-serif`;
  if (l2) {
    ctx.fillText(l1, arrow ? 232 : 256, 118);
    ctx.fillText(l2, arrow ? 232 : 256, 198);
  } else {
    ctx.fillText(l1, arrow ? 232 : 256, 158);
  }
  if (arrow) {
    ctx.strokeStyle = "#e02828"; ctx.fillStyle = "#e02828"; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(432, 224); ctx.lineTo(432, 92); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(432, 68); ctx.lineTo(408, 112); ctx.lineTo(456, 112); ctx.closePath(); ctx.fill();
  }
  if (heart) {
    ctx.fillStyle = "#e02828";
    const hx = 442, hy = 80;
    ctx.beginPath();
    ctx.moveTo(hx, hy + 20);
    ctx.bezierCurveTo(hx - 28, hy - 6, hx - 18, hy - 28, hx, hy - 12);
    ctx.bezierCurveTo(hx + 18, hy - 28, hx + 28, hy - 6, hx, hy + 20);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createPaperStormRig(): PaperStormRig {
  const group = new THREE.Group();
  const labels: Array<[string, string, boolean, boolean]> = [
    ["UP HERE,", "LOUD BOY!", true, false],
    ["LOOK UP!!!", "", true, false],
    ["I LIKE SOUP", "TOO!", false, true],
    ["HI MILO!", "I'M LUCY", false, true],
    ["I'M RIGHT", "HERE", false, true],
    ["SEE YOU", "TOMORROW?", false, true],
    ["DON'T", "GIVE UP!", false, true],
    ["I'M WAVING!", "LOOK!", false, false],
    ["WRONG WAY,", "SILLY!", false, false],
  ];
  const mats = labels.map(([a, b, ar, ht]) => new THREE.MeshStandardMaterial({
    map: makeNoteCardTexture(a, b, ar, ht),
    roughness: 0.65,
    side: THREE.DoubleSide,
  }));
  const noteGeo = new THREE.PlaneGeometry(0.95, 0.58, 6, 4);
  // Subtle paper page curl on vertices!
  const pos = noteGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    pos.setZ(i, Math.sin((px / 0.48) * 1.4) * 0.045);
  }
  noteGeo.computeVertexNormals();

  const heroNote = new THREE.Mesh(noteGeo, mats[0]);
  heroNote.castShadow = true;
  heroNote.receiveShadow = true;
  group.add(heroNote);

  const notes: FallingPaperItem[] = [];
  for (let i = 0; i < 165; i++) {
    const s1 = Math.sin(i * 17.31) * 43758.54;
    const s2 = Math.sin(i * 63.17) * 19341.12;
    const s3 = Math.sin(i * 39.73) * 84321.98;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);
    const m = new THREE.Mesh(noteGeo, mats[i % mats.length]);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    notes.push({
      mesh: m,
      x0: (r1 - 0.5) * 4.5,
      y0: 7.5 + (r2 * 1.2),
      z0: 6.8 + r3 * 1.2,
      vx: (r1 - 0.5) * 2.2,
      vy: 1.65 + r2 * 1.15,
      vz: -1.1 - r3 * 1.6,
      rx: r1 * Math.PI * 2,
      ry: r2 * Math.PI * 2,
      rz: r3 * Math.PI * 2,
      delay: (i / 165) * 3.2,
    });
  }
  return { group, heroNote, notes };
}

export function updatePaperStormRig(
  rig: PaperStormRig,
  t: number,
  heroStart = 102.8,
  burstStart = 105.6,
  miloX = 0.0,
  miloZ = 5.4,
) {
  // Single hero "UP HERE, LOUD BOY!" card flutters down from 3rd floor to rest right beside Milo's sneakers at t=103.85!
  const heroVisible = t >= heroStart && t <= 112.5;
  rig.heroNote.visible = heroVisible;
  if (heroVisible) {
    const dt = t - heroStart;
    if (dt < 1.15) {
      const u = dt / 1.15;
      rig.heroNote.position.set(
        miloX + Math.sin(u * 7.0) * 0.45 * (1 - u),
        THREE.MathUtils.lerp(5.2, 0.14, u * u),
        THREE.MathUtils.lerp(6.8, miloZ - 0.72, u),
      );
      rig.heroNote.rotation.set(
        THREE.MathUtils.lerp(0.20, -Math.PI / 2, u),
        Math.PI + Math.sin(u * 6.0) * 0.35 * (1 - u),
        Math.cos(u * 5.0) * 0.30 * (1 - u),
      );
    } else {
      rig.heroNote.position.set(miloX, 0.135, miloZ - 0.72);
      rig.heroNote.rotation.set(-Math.PI / 2, 0, Math.PI);
    }
  }

  // Huge 165-note cascade pouring out of Lucy's open 3rd-floor window across Master Town!
  const showBurst = t >= burstStart && t <= 115.5;
  const settleCutoff = t >= 109.0; // Settle remaining falling notes onto sidewalk before `"SORRY I COULDN'T COME DOWN."` CU!
  for (const n of rig.notes) {
    if (!showBurst) {
      n.mesh.visible = false;
      continue;
    }
    const elapsed = t - burstStart - n.delay;
    if (elapsed < 0) {
      n.mesh.visible = false;
      continue;
    }
    const fallY = settleCutoff ? 0.12 : n.y0 - elapsed * n.vy;
    n.mesh.visible = true;
    if (fallY <= 0.14) {
      const landT = (n.y0 - 0.14) / n.vy;
      n.mesh.position.set(
        n.x0 + n.vx * landT + Math.sin(n.rx) * 1.4,
        0.13 + (n.delay % 0.04),
        Math.max(-2.8, n.z0 + n.vz * landT),
      );
      n.mesh.rotation.set(-Math.PI / 2, 0, n.rz);
    } else {
      const nz = n.z0 + n.vz * elapsed + Math.cos(t * 2.2 + n.ry) * 0.45;
      // Keep falling notes cleanly behind foreground camera corridor (`Z > 2.4`) so none blocks lens!
      n.mesh.position.set(
        n.x0 + n.vx * elapsed + Math.sin(t * 2.8 + n.rx) * 0.65,
        fallY,
        Math.max(2.4, nz),
      );
      n.mesh.rotation.set(
        n.rx + Math.sin(t * 3.0 + n.ry) * 1.2,
        n.ry + elapsed * 1.1,
        n.rz + Math.cos(t * 2.5 + n.rx) * 0.9,
      );
    }
  }
}

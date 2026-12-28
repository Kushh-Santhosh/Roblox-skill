// Rich custom 3D horror/mystery sets & textures for 'pointing-bodies':
//   - townStreetPointing: suburban street, houses, 'KILLER' spray-painted garage, CCTV night overlay, and articulated pointing corpses.
//   - funeralChapel: red-carpeted church parlor, mahogany pews, altar candles, grandpa portrait & satin open coffin with rising/twisting body.
//   - policePrecinct: station room with 'K-L', 'BIRTHS', 'DEEDS' filing cabinets, red-string corkboard & interrogation desk.
//   - homeInteriors: living room scar check, turning deadbolt bedroom lock, dining table doctor reveal & swinging basement stairs door.
//   - horrorBasement: damp concrete basement lined with 17 seated corpses all pointing at Silas + hanging bare bulb + glowing 02:13 clock.
//   - evidenceMacro: sharp upper-58% macro inserts ('cctvScreen', 'weddingPhoto', 'newspaper', 'clock213').
import * as THREE from "three";
import type { Vfx } from "../vfx";

const cache = new Map<string, THREE.CanvasTexture>();
const ctex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  let t = cache.get(key);
  if (!t) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d")!);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    cache.set(key, t);
  }
  return t;
};

const std = (color: string, roughness = 0.78, metalness = 0.05) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const box = (w: number, h: number, d: number, mat: THREE.Material, p: [number, number, number], rot: [number, number, number] = [0, 0, 0], cast = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(...p); m.rotation.set(...rot);
  m.castShadow = cast; m.receiveShadow = true;
  return m;
};

const woodTex = (a = "#8c5b34", b = "#5e3a1d") => {
  const t = ctex(`pbWood:${a}:${b}`, 512, 512, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 === 0 ? a : b;
      g.globalAlpha = i % 2 === 0 ? 1 : 0.18;
      g.fillRect(0, i * 64, 512, 62);
      g.globalAlpha = 1;
      g.fillStyle = b; g.fillRect(0, i * 64 + 62, 512, 2);
      g.fillRect(((i * 139 + 40) % 420) + 40, i * 64, 2, 64);
    }
  });
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4);
  return t;
};

const killerGarageTex = () =>
  ctex("pb:killerGarage", 512, 320, (g) => {
    g.fillStyle = "#e8eaed"; g.fillRect(0, 0, 512, 320);
    g.strokeStyle = "#bcc3cc"; g.lineWidth = 4;
    for (let y = 64; y < 320; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    g.save();
    g.translate(256, 175); g.rotate(-0.04);
    g.fillStyle = "#c9141e"; g.font = "bold 96px sans-serif"; g.textAlign = "center";
    g.fillText("KILLER", 0, 0);
    // Blood-red paint drips
    for (const [dx, len] of [[-128, 38], [-54, 54], [22, 42], [96, 62], [140, 28]]) {
      g.fillRect(dx, 2, 7, len);
    }
    g.restore();
  });

const filingCabTex = (labels: [string, string, string]) =>
  ctex(`pb:cab:${labels.join(",")}`, 256, 512, (g) => {
    g.fillStyle = "#626d78"; g.fillRect(0, 0, 256, 512);
    labels.forEach((lbl, i) => {
      const y = 24 + i * 160;
      g.fillStyle = "#7a8591"; g.fillRect(18, y, 220, 142);
      g.strokeStyle = "#3c434a"; g.lineWidth = 4; g.strokeRect(18, y, 220, 142);
      g.fillStyle = "#f2efe8"; g.fillRect(72, y + 26, 112, 44);
      g.fillStyle = "#1a1d22"; g.font = "bold 24px sans-serif"; g.textAlign = "center";
      g.fillText(lbl, 128, y + 56);
      g.fillStyle = "#cdd4dc"; g.fillRect(98, y + 96, 60, 14);
    });
  });

export const weddingPhotoTex = () =>
  ctex("pb:weddingPhoto", 512, 600, (g) => {
    // Aged cream sepia wedding Polaroid
    g.fillStyle = "#f0eadc"; g.fillRect(0, 0, 512, 600);
    g.fillStyle = "#b9b09c"; g.fillRect(36, 36, 440, 440);
    g.strokeStyle = "#6e6453"; g.lineWidth = 5; g.strokeRect(36, 36, 440, 440);

    // Painted church archway backdrop
    g.fillStyle = "#dcd3be"; g.fillRect(58, 56, 396, 400);
    g.fillStyle = "#8a7a62"; g.beginPath(); g.arc(256, 190, 110, Math.PI, 0); g.fill();
    g.fillRect(146, 190, 220, 266);

    // Left figure: Serial Killer Groom (spiky dark hair, suit, scarry hollow eyes + grin)
    g.fillStyle = "#22252d"; g.fillRect(126, 255, 112, 201); // dark suit
    g.fillStyle = "#f4efe4"; g.beginPath(); g.moveTo(168, 255); g.lineTo(182, 315); g.lineTo(196, 255); g.fill();
    g.fillStyle = "#e0b589"; g.fillRect(144, 168, 76, 84); // face
    g.fillStyle = "#181a1f"; g.fillRect(140, 148, 84, 34); // dark hair
    g.fillStyle = "#0e0e12";
    g.beginPath(); g.arc(166, 206, 9, 0, Math.PI * 2); g.arc(198, 206, 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#0e0e12"; g.lineWidth = 4;
    g.beginPath(); g.arc(182, 226, 18, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();

    // Right figure: Mom as young Bride (white veil, long black hair, bouquet)
    g.fillStyle = "#fbf8f2"; g.fillRect(268, 255, 118, 201); // bridal gown
    g.fillStyle = "#16181e"; g.fillRect(284, 154, 86, 112); // long black hair
    g.fillStyle = "#f2c8a2"; g.fillRect(292, 172, 70, 82);
    g.fillStyle = "rgba(255,255,255,0.65)"; g.fillRect(272, 134, 110, 42); // veil
    g.fillStyle = "#0e0e12";
    g.beginPath(); g.arc(312, 208, 7, 0, Math.PI * 2); g.arc(342, 208, 7, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#0e0e12"; g.lineWidth = 4;
    g.beginPath(); g.arc(327, 226, 15, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();

    g.fillStyle = "#3f382d"; g.font = "italic 34px Georgia, serif"; g.textAlign = "center";
    g.fillText("our wedding day", 256, 548);
  });

export const newspaperTex = () =>
  ctex("pb:newspaper", 512, 620, (g) => {
    g.fillStyle = "#e6e0d2"; g.fillRect(0, 0, 512, 620);
    g.fillStyle = "#222"; g.fillRect(24, 24, 464, 62);
    g.fillStyle = "#f4efe4"; g.font = "bold 30px Georgia, serif"; g.textAlign = "center";
    g.fillText("OAKWOOD DAILY NEWS", 256, 65);
    g.fillStyle = "#8a141d"; g.font = "bold 34px sans-serif";
    g.fillText("DOZENS MURDERED:", 256, 134);
    g.fillText("SERIAL KILLER CAUGHT", 256, 176);

    // Mugshot frame matching wedding photo husband!
    g.fillStyle = "#c5bfb2"; g.fillRect(42, 204, 210, 250);
    g.strokeStyle = "#222"; g.lineWidth = 4; g.strokeRect(42, 204, 210, 250);
    g.fillStyle = "#262a33"; g.fillRect(86, 344, 122, 110);
    g.fillStyle = "#e0b589"; g.fillRect(102, 260, 90, 88);
    g.fillStyle = "#181a1f"; g.fillRect(96, 236, 102, 36);
    g.fillStyle = "#0e0e12";
    g.beginPath(); g.arc(128, 300, 11, 0, Math.PI * 2); g.arc(166, 300, 11, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; g.fillRect(86, 412, 122, 32);
    g.fillStyle = "#111"; g.font = "bold 18px monospace"; g.fillText("#04917-K", 147, 434);

    // Newspaper columns next to mugshot
    g.textAlign = "left"; g.fillStyle = "#333"; g.font = "bold 20px Georgia, serif";
    g.fillText("HEART", 274, 235);
    g.fillText("DONOR LINK?", 274, 262);
    g.fillStyle = "#555";
    for (let y = 290; y < 560; y += 22) g.fillRect(y > 460 ? 44 : 274, y, y > 460 ? 424 : 196, 9);
  });

const cctvFeedTex = () =>
  ctex("pb:cctvFeed", 512, 384, (g) => {
    g.fillStyle = "#17202b"; g.fillRect(0, 0, 512, 384);
    // Security night driveway scene + barefoot Silas figure
    g.fillStyle = "#263344"; g.fillRect(0, 210, 512, 174); // driveway
    g.fillStyle = "#1e2938"; g.fillRect(24, 52, 170, 160); // house
    // Ghostly monochrome sleepwalking Silas with eyes shut
    g.fillStyle = "#5a6b80"; g.fillRect(228, 170, 56, 95); // striped torso
    g.fillStyle = "#cfd6e0";
    for (let s = 178; s < 260; s += 16) g.fillRect(228, s, 56, 7);
    g.fillStyle = "#d9d4be"; g.fillRect(236, 124, 40, 44); // head
    g.fillStyle = "#111"; g.fillRect(234, 114, 44, 14); // spiky hair
    g.strokeStyle = "#111"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(242, 144); g.lineTo(251, 144); g.moveTo(260, 144); g.lineTo(269, 144); g.stroke();
    g.fillStyle = "#d9d4be"; g.fillRect(232, 265, 16, 46); g.fillRect(264, 265, 16, 46); // barefoot legs!

    // CCTV scanlines + red REC timestamp `02:13:04 AM`
    g.fillStyle = "rgba(255,255,255,0.06)";
    for (let y = 0; y < 384; y += 6) g.fillRect(0, y, 512, 2);
    g.fillStyle = "#ff3b4e"; g.beginPath(); g.arc(38, 34, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#e6f0ff"; g.font = "bold 22px monospace"; g.textAlign = "left";
    g.fillText("CAM-02  REC", 56, 42);
    g.textAlign = "right";
    g.fillText("02:13:04 AM", 488, 356);
    g.strokeStyle = "#a3c0e6"; g.lineWidth = 3;
    g.strokeRect(18, 18, 476, 348);
  });

const clock213Tex = () =>
  ctex("pb:clock213", 512, 256, (g) => {
    g.fillStyle = "#0e1015"; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = "#2c3442"; g.lineWidth = 10; g.strokeRect(8, 8, 496, 240);
    g.textAlign = "center";
    g.fillStyle = "#ff3040"; g.font = "bold 126px monospace";
    g.fillText("02:13", 256, 168);
    g.fillStyle = "#ff8590"; g.font = "bold 24px sans-serif";
    g.fillText("A.M.", 256, 218);
  });

const corpseFaceTex = (kind: "shut" | "grandpa") =>
  ctex(`pb:face:${kind}`, 256, 256, (g) => {
    g.fillStyle = kind === "grandpa" ? "#edd2b0" : "#e6c6a4";
    g.fillRect(0, 0, 256, 256);

    if (kind === "grandpa") {
      // Forehead worry lines
      g.strokeStyle = "#c9a882"; g.lineWidth = 4;
      g.beginPath(); g.moveTo(68, 52); g.lineTo(188, 52); g.moveTo(78, 66); g.lineTo(178, 66); g.stroke();
      // Thick bushy white/silver eyebrows
      g.fillStyle = "#e8ecf0";
      g.fillRect(46, 78, 64, 18); g.fillRect(146, 78, 64, 18);
      g.strokeStyle = "#9aa2ab"; g.lineWidth = 2;
      g.strokeRect(46, 78, 64, 18); g.strokeRect(146, 78, 64, 18);
      // Peaceful dark shut eyes with lash/crease lines
      g.strokeStyle = "#18181c"; g.lineWidth = 8; g.lineCap = "round";
      g.beginPath(); g.arc(78, 114, 22, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      g.beginPath(); g.arc(178, 114, 22, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      // Nose shading
      g.fillStyle = "#cfa982"; g.fillRect(118, 118, 20, 32);
      // Full silver-white grandfather mustache
      g.fillStyle = "#eef2f6";
      g.beginPath();
      g.moveTo(62, 182); g.quadraticCurveTo(128, 146, 194, 182);
      g.quadraticCurveTo(155, 196, 128, 178);
      g.quadraticCurveTo(100, 196, 62, 182);
      g.fill();
      g.strokeStyle = "#a2aab3"; g.lineWidth = 3; g.stroke();
      // Calm mouth below mustache
      g.strokeStyle = "#5e4032"; g.lineWidth = 6;
      g.beginPath(); g.moveTo(102, 206); g.lineTo(154, 206); g.stroke();
    } else {
      // Pale lifeless victim face with bold brows + shut eyes + grim mouth
      g.fillStyle = "#2b2520";
      g.fillRect(50, 82, 56, 12); g.fillRect(150, 82, 56, 12);
      g.strokeStyle = "#141418"; g.lineWidth = 8; g.lineCap = "round";
      g.beginPath(); g.moveTo(54, 118); g.lineTo(104, 118); g.moveTo(152, 118); g.lineTo(202, 118); g.stroke();
      g.strokeStyle = "#3a2520"; g.lineWidth = 7;
      g.beginPath(); g.moveTo(96, 188); g.lineTo(160, 188); g.stroke();
    }
  });

/** Aim a corpse's right arm (resting along local -Y) directly toward a world target position with optional blend `u` [0..1]. */
const aimCorpseArm = (
  arm: THREE.Group,
  bodyPivot: THREE.Group,
  targetWorld: THREE.Vector3,
  u = 1,
  restEulerX = -0.15,
) => {
  bodyPivot.updateMatrixWorld(true);
  const shoulderW = new THREE.Vector3();
  arm.getWorldPosition(shoulderW);
  const dirW = targetWorld.clone().sub(shoulderW).normalize();
  const invQuat = new THREE.Quaternion();
  bodyPivot.getWorldQuaternion(invQuat);
  invQuat.invert();
  const dirLocal = dirW.applyQuaternion(invQuat).normalize();
  const targetQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dirLocal);
  const restQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(restEulerX, 0, 0));
  arm.quaternion.copy(restQuat).slerp(targetQuat, u);
};

/** Build an articulated blocky seated or prone figure whose right arm points at a target direction! */
const buildCorpseFigure = (
  skinColor: string, coatColor: string, hairColor: string, pantsColor = "#1f242c",
  mode: "prone" | "seated",
  faceKind: "shut" | "grandpa" = "shut",
  pointSide: "R" | "L" = "R",
): { group: THREE.Group; bodyPivot: THREE.Group; arm: THREE.Group } => {
  const g = new THREE.Group();
  const sk = std(skinColor), ct = std(coatColor), hr = std(hairColor), pt = std(pantsColor);
  const bodyPivot = new THREE.Group();

  // Torso (height ~1.5) + subtle white shirt/tie V for suits
  bodyPivot.add(box(1.25, 1.50, 0.72, ct, [0, 0.75, 0]));
  if (faceKind === "grandpa") {
    bodyPivot.add(box(0.38, 0.56, 0.04, std("#f4f0e8"), [0, 1.20, 0.36], [0, 0, 0], false));
    bodyPivot.add(box(0.14, 0.48, 0.05, std("#691922"), [0, 1.15, 0.37], [0, 0, 0], false));
  }
  const restX = pointSide === "L" ? 0.88 : -0.88;
  const pointX = pointSide === "L" ? -0.88 : 0.88;
  // Resting arm along torso
  bodyPivot.add(box(0.42, 1.35, 0.56, ct, [restX, 0.75, 0]));
  bodyPivot.add(box(0.36, 0.36, 0.44, sk, [restX, -0.02, 0]));
  // Pointing arm (pivoted at shoulder `y = 1.40` -> points along local `-Y` into `aimCorpseArm`!)
  const arm = new THREE.Group();
  arm.position.set(pointX, 1.40, 0);
  arm.add(box(0.44, 1.28, 0.56, ct, [0, -0.60, 0]));
  if (faceKind === "grandpa") {
    arm.add(box(0.42, 0.16, 0.48, std("#f4f0e8"), [0, -1.28, 0])); // crisp white shirt cuff!
  }
  arm.add(box(0.40, 0.40, 0.46, sk, [0, -1.52, 0])); // hand palm/fist
  // Crisp prominent pointing index finger tip along `-Y`!
  arm.add(box(0.17, 0.56, 0.17, sk, [0, -1.94, 0.06]));
  bodyPivot.add(arm);

  // Head + crisp CanvasTexture face decal + hair (+ sideburns for grandpa!)
  bodyPivot.add(box(0.96, 0.94, 0.92, sk, [0, 1.98, 0]));
  const facePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.90),
    new THREE.MeshBasicMaterial({ map: corpseFaceTex(faceKind), fog: false }),
  );
  facePlane.position.set(0, 1.98, 0.466);
  bodyPivot.add(facePlane);
  bodyPivot.add(box(1.04, 0.30, 1.00, hr, [0, 2.48, -0.02]));
  if (faceKind === "grandpa") {
    bodyPivot.add(box(0.16, 0.48, 0.72, hr, [-0.48, 2.18, -0.06]));
    bodyPivot.add(box(0.16, 0.48, 0.72, hr, [0.48, 2.18, -0.06]));
  }

  if (mode === "prone") {
    // Lying flat on back along floor (+Z toward legs, face toward +Y!)
    bodyPivot.rotation.x = faceKind === "grandpa" ? -Math.PI / 2 + 0.16 : -Math.PI / 2 + 0.06;
    bodyPivot.position.y = 0.42;
    g.add(bodyPivot);
    g.add(box(0.55, 0.56, 1.35, pt, [-0.32, 0.32, 0.72]));
    g.add(box(0.55, 0.56, 1.35, pt, [0.32, 0.32, 0.72]));
  } else {
    // Sitting propped against basement wall (legs stretched straight out along +Z!)
    bodyPivot.position.y = 0.25;
    g.add(bodyPivot);
    g.add(box(0.52, 0.50, 1.45, pt, [-0.32, 0.25, 0.85]));
    g.add(box(0.52, 0.50, 1.45, pt, [0.32, 0.25, 0.85]));
  }
  return { group: g, bodyPivot, arm };
};

export type TownStreetPointingParams = {
  victim?: "woman" | "teacher" | "worker" | "none";
  killerGarage?: boolean;
  cctvMode?: boolean;
  aimTarget?: [number, number, number];
};

/** 1. Town Street with Prone Pointing Victims, 'KILLER' Spray-Painted Garage & 2:13 AM CCTV Overlay */
export const buildTownStreetPointing = (scene: THREE.Scene, p: TownStreetPointingParams): Vfx[] => {
  // Ground grass + wide suburban road + sidewalk
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), std(p.cctvMode ? "#26332c" : "#446e3c", 0.95));
  grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
  scene.add(box(70, 0.04, 12.0, std(p.cctvMode ? "#282e38" : "#3a404a", 0.85), [0, 0.02, 4.0], [0, 0, 0], false));
  scene.add(box(70, 0.14, 3.8, std(p.cctvMode ? "#4e5663" : "#b8b4ac", 0.85), [0, 0.07, -3.5]));
  // Driveway leading up to right white garage (`x = +3.6`)
  scene.add(box(6.4, 0.06, 8.5, std(p.cctvMode ? "#3e4652" : "#a8a49c", 0.85), [3.6, 0.04, -5.0]));

  // Left Blue Clapboard House & Right Silas House with Garage
  scene.add(box(8.5, 7.2, 7.0, std(p.cctvMode ? "#2c3d52" : "#4a6fa5"), [-7.5, 3.6, -10.5]));
  scene.add(box(9.4, 2.2, 7.8, std("#2b323d"), [-7.5, 8.2, -10.5]));
  scene.add(box(1.8, 2.2, 0.2, std(p.cctvMode ? "#2b394d" : "#f5ebd6"), [-8.8, 4.6, -6.9], [0, 0, 0], false));
  scene.add(box(1.8, 2.2, 0.2, std(p.cctvMode ? "#2b394d" : "#f5ebd6"), [-5.8, 4.6, -6.9], [0, 0, 0], false));

  scene.add(box(10.5, 7.0, 7.5, std(p.cctvMode ? "#515a66" : "#d8d1c5"), [3.6, 3.5, -10.6]));
  scene.add(box(11.4, 2.4, 8.2, std("#353942"), [3.6, 8.2, -10.6]));
  // Garage Door (`[3.6, 2.6, -6.78]`): either clean white or scrawled in dripping red `KILLER`
  const garMat = p.killerGarage
    ? new THREE.MeshBasicMaterial({ map: killerGarageTex(), fog: false })
    : std(p.cctvMode ? "#757e8a" : "#e9ecef", 0.7);
  scene.add(box(5.6, 3.6, 0.2, garMat, [3.6, 2.2, -6.78], [0, 0, 0], false));

  // Decorative neighborhood streetlamp & trees
  for (const tx of [-14.5, 12.2]) {
    scene.add(box(0.8, 3.8, 0.8, std("#5e4028"), [tx, 1.9, -6.0]));
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 0), std(p.cctvMode ? "#1f3022" : "#2e5e2e"));
    crown.position.set(tx, 5.2, -6.0); scene.add(crown);
  }
  scene.add(box(0.28, 8.5, 0.28, std("#22262e"), [-2.2, 4.25, -4.6]));
  scene.add(box(0.9, 0.35, 0.9, new THREE.MeshBasicMaterial({ color: p.cctvMode ? "#cfe2ff" : "#ffe7a8", fog: false }), [-2.2, 8.5, -4.6], [0, 0, 0], false));

  // Articulated Prone Murder Victim pointing geometrically toward target Silas!
  let victimFig: { group: THREE.Group; bodyPivot: THREE.Group; arm: THREE.Group } | null = null;
  if (p.victim && p.victim !== "none") {
    const specs: Record<string, [string, string, string]> = {
      woman:   ["#ecd1b8", "#1a1d24", "#15171c"],
      teacher: ["#e3b893", "#4c6b53", "#42342a"],
      worker:  ["#ecc8a4", "#f0cb24", "#23201c"],
    };
    const [sk, ct, hr] = specs[p.victim];
    victimFig = buildCorpseFigure(sk, ct, hr, "#1f242c", "prone", "shut");
    victimFig.group.position.set(-0.9, 0.14, 1.6);
    victimFig.group.rotation.y = 0.45;
    scene.add(victimFig.group);
  }
  const targetVec = new THREE.Vector3(...(p.aimTarget ?? [1.7, 2.5, -1.2]));

  return [{
    object: new THREE.Group(),
    update: (f) => {
      if (victimFig) {
        const u = Math.min(1, f / 14);
        aimCorpseArm(victimFig.arm, victimFig.bodyPivot, targetVec, u, -0.15);
      }
    },
  }];
};

export type FuneralChapelParams = {
  armPhase?: "low" | "raise" | "track" | "twist";
  targetFromX?: number;
  targetToX?: number;
  targetZ?: number;
};

/** 2. Mahogany & Crimson Funeral Chapel with Open Satin Coffin, Visible Grandpa Face & Vector-Locked Pointing Arm */
export const buildFuneralChapel = (scene: THREE.Scene, p: FuneralChapelParams): Vfx[] => {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(32, 32), new THREE.MeshStandardMaterial({ map: woodTex("#6b4024", "#3d2010"), roughness: 0.65 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // Crimson center carpet aisle
  scene.add(box(4.8, 0.04, 24, std("#8a1822", 0.92), [0, 0.02, 0], [0, 0, 0], false));

  const wall = std("#542126", 0.85), trim = std("#472915", 0.7);
  scene.add(box(28, 15, 0.8, wall, [0, 7.5, -8.5]));
  scene.add(box(28, 4.2, 0.9, trim, [0, 2.1, -8.4]));
  scene.add(box(0.8, 15, 28, wall, [-10.5, 7.5, 0]));
  scene.add(box(0.8, 15, 28, wall, [10.5, 7.5, 0]));

  // Oak pews flanking both sides of crimson aisle
  for (const pz of [-0.5, 2.6, 5.7]) {
    for (const px of [-5.4, 5.4]) {
      scene.add(box(4.4, 0.9, 1.5, trim, [px, 0.45, pz]));
      scene.add(box(4.4, 1.5, 0.25, trim, [px, 1.35, pz + 0.68]));
    }
  }

  // Altar stage + warm wall sconce candles
  scene.add(box(12.0, 0.55, 5.2, std("#61361c"), [0, 0.28, -5.2]));
  for (const cx of [-4.5, 4.5]) {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.2, 8), std("#d4b468", 0.3, 0.8));
    ped.position.set(cx, 2.1, -4.6); scene.add(ped);
    scene.add(box(0.24, 0.55, 0.24, std("#faf3e0"), [cx, 3.9, -4.6]));
    scene.add(box(0.14, 0.28, 0.14, new THREE.MeshBasicMaterial({ color: "#ffbe48", fog: false }), [cx, 4.35, -4.6], [0, 0, 0], false));
  }

  // Spacious Open Satin-Lined Mahogany Coffin (`[0, 1.0, -4.2]`, width 6.2 so Grandpa fits completely inside!)
  const woodM = std("#522c14", 0.55), satinM = std("#f7f1e3", 0.85);
  scene.add(box(6.2, 0.85, 2.8, woodM, [0, 0.85, -4.2])); // base
  scene.add(box(6.2, 0.65, 0.22, woodM, [0, 1.55, -5.49])); // back rim
  scene.add(box(6.2, 0.28, 0.22, woodM, [0, 1.36, -2.91])); // super-low front rim so Grandpa's face & suit are 100% visible!
  scene.add(box(0.24, 0.65, 2.8, woodM, [-2.98, 1.55, -4.2])); // left rim
  scene.add(box(0.24, 0.65, 2.8, woodM, [2.98, 1.55, -4.2])); // right rim
  scene.add(box(5.7, 0.14, 2.35, satinM, [0, 1.34, -4.2], [0, 0, 0], false)); // cream white satin floor
  scene.add(box(1.15, 0.26, 1.7, satinM, [-1.75, 1.50, -4.2], [0, 0, -0.14], false)); // soft satin pillow!
  // Open coffin lid tilted back (`[0, 2.8, -5.6]`)
  scene.add(box(6.1, 2.1, 0.22, std("#47240f", 0.6), [0, 2.80, -5.58], [-0.25, 0, 0]));
  scene.add(box(0.95, 1.15, 0.08, std("#ebe2cf"), [0, 2.88, -5.43], [-0.25, 0, 0], false));

  // Grandpa Corpse positioned squarely inside coffin with camera-facing `"L"` arm so pointing hand & cuff are 100% unobstructed!
  const grandpa = buildCorpseFigure("#edd2b0", "#5b4633", "#e2e6eb", "#2b241e", "prone", "grandpa", "L");
  grandpa.group.position.set(0.55, 1.50, -4.2);
  grandpa.group.rotation.y = Math.PI / 2;
  scene.add(grandpa.group);

  const fromX = p.targetFromX ?? 2.35;
  const toX = p.targetToX ?? fromX;
  const tz = p.targetZ ?? -2.2;

  return [{
    object: new THREE.Group(),
    update: (f) => {
      const u = Math.min(1, f / 14);
      if (p.armPhase === "low") {
        grandpa.arm.rotation.set(-0.12, 0, 0);
      } else if (p.armPhase === "raise") {
        aimCorpseArm(grandpa.arm, grandpa.bodyPivot, new THREE.Vector3(fromX, 2.75, tz), u, -0.12);
      } else if (p.armPhase === "track") {
        const tu = Math.min(1, f / 34);
        const curX = fromX + (toX - fromX) * tu;
        aimCorpseArm(grandpa.arm, grandpa.bodyPivot, new THREE.Vector3(curX, 2.75, tz), 1, -0.12);
      } else if (p.armPhase === "twist") {
        const tw = Math.min(1, f / 18);
        // Arch torso upward + twist whole body inside coffin toward Silas while keeping head cleanly in front of lid!
        grandpa.bodyPivot.rotation.x = (-Math.PI / 2 + 0.16) + tw * 0.68;
        grandpa.group.rotation.y = Math.PI / 2 - tw * 0.68;
        grandpa.group.position.set(0.55 - tw * 0.30, 1.50, -4.2 + tw * 0.25);
        aimCorpseArm(grandpa.arm, grandpa.bodyPivot, new THREE.Vector3(toX, 2.75, tz), 1, -0.12);
      }
    },
  }];
};

/** 3. Police Precinct Interrogation Room ('K-L', 'BIRTHS', 'DEEDS' Filing Cabinets & Red-String Corkboard) */
export const buildPolicePrecinct = (scene: THREE.Scene): Vfx[] => {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), std("#464d57", 0.7));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wall = std("#8c96a3", 0.85);
  scene.add(box(26, 14, 0.8, wall, [0, 7, -6.5]));
  scene.add(box(0.8, 14, 24, wall, [-9.5, 7, 0]));
  scene.add(box(0.8, 14, 24, wall, [9.5, 7, 0]));

  // Labeled Steel Filing Cabinets (`K-L / BIRTHS / DEEDS`) & Red-String Corkboard packed cleanly for 9:16 framing!
  const cab1 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 5.0, 1.6), [std("#5c6773"), std("#5c6773"), std("#5c6773"), std("#5c6773"), new THREE.MeshBasicMaterial({ map: filingCabTex(["K-L", "BIRTHS", "DEEDS"]), fog: false }), std("#5c6773")]);
  cab1.position.set(-2.3, 2.5, -5.2); scene.add(cab1);
  const cab2 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 5.0, 1.6), [std("#5c6773"), std("#5c6773"), std("#5c6773"), std("#5c6773"), new THREE.MeshBasicMaterial({ map: filingCabTex(["CASES", "DEATHS", "AUTOPSY"]), fog: false }), std("#5c6773")]);
  cab2.position.set(-0.4, 2.5, -5.2); scene.add(cab2);

  // Murder Investigation Corkboard (`[2.1, 4.9, -5.8]`)
  scene.add(box(3.4, 3.2, 0.25, std("#b38754"), [2.1, 4.9, -5.8]));
  for (const [px, py] of [[1.1, 5.4], [2.1, 4.6], [3.1, 5.3]]) {
    scene.add(box(0.75, 0.95, 0.08, std("#f2efe6"), [px, py, -5.65], [0, 0, (px - 2.1) * 0.08], false));
  }
  scene.add(box(2.4, 0.05, 0.05, std("#c9141e"), [2.1, 5.0, -5.6], [0, 0, -0.22], false));

  // Steel Police Interrogation Table (`[0, 1.62, -2.0]`) + manila folder
  scene.add(box(6.4, 0.2, 3.4, std("#636c78", 0.5, 0.4), [0, 1.62, -2.0]));
  for (const lx of [-2.8, 2.8]) for (const lz of [-3.4, -0.6]) scene.add(box(0.25, 1.55, 0.25, std("#3b414a"), [lx, 0.78, lz]));
  scene.add(box(1.1, 0.05, 1.4, std("#d6b57c"), [0, 1.75, -1.9], [0, 0.2, 0], false));
  return [];
};

export type HomeInteriorsParams = {
  room: "livingScar" | "bedroomLock" | "diningDoctor" | "basementDoor";
  lockAnim?: boolean;
  doorOpening?: boolean;
};

/** 4. House Interiors: Living Room Scar Check, Bedroom Door Deadbolt Lock, Dining Room Doctor Reveal, Opening Basement Door */
export const buildHomeInteriors = (scene: THREE.Scene, p: HomeInteriorsParams): Vfx[] => {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.MeshStandardMaterial({ map: woodTex("#b88252", "#7a4c25"), roughness: 0.65 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wall = std("#eee7da", 0.9), oak = std("#704724", 0.7);
  scene.add(box(28, 14, 0.8, wall, [0, 7, -6.5]));
  scene.add(box(0.8, 14, 24, wall, [-9.5, 7, 0]));
  scene.add(box(0.8, 14, 24, wall, [9.5, 7, 0]));
  // Night multi-pane windows
  scene.add(box(4.8, 5.2, 0.2, new THREE.MeshBasicMaterial({ color: "#142038", fog: false }), [0, 6.2, -6.0], [0, 0, 0], false));
  scene.add(box(0.18, 5.2, 0.25, std("#f7f4ec"), [0, 6.2, -5.9], [0, 0, 0], false));
  scene.add(box(4.8, 0.18, 0.25, std("#f7f4ec"), [0, 6.2, -5.9], [0, 0, 0], false));

  let boltObj: THREE.Mesh | null = null;
  let doorPivot: THREE.Group | null = null;

  if (p.room === "bedroomLock") {
    // Crisp closed dark-oak bedroom door with brass handle + sliding steel deadbolt latch!
    scene.add(box(4.8, 8.6, 0.35, oak, [0, 4.3, -5.6]));
    scene.add(box(0.45, 0.45, 0.35, std("#d4af37", 0.3, 0.85), [1.6, 3.6, -5.3]));
    scene.add(box(1.1, 0.5, 0.15, std("#b88d32", 0.3, 0.8), [1.4, 4.6, -5.38]));
    boltObj = box(1.2, 0.22, 0.24, std("#c8cfd9", 0.2, 0.9), [0.8, 4.6, -5.3]);
    scene.add(boltObj);
  } else if (p.room === "diningDoctor") {
    // Wooden dining table & chairs for motionless Doctor slowly raising arm at Mom!
    scene.add(box(7.2, 0.22, 4.0, oak, [0, 1.62, -2.2]));
    for (const lx of [-3.1, 3.1]) for (const lz of [-3.8, -0.6]) scene.add(box(0.32, 1.55, 0.32, oak, [lx, 0.78, lz]));
    for (const cx of [-2.0, 2.0]) {
      scene.add(box(1.4, 0.2, 1.4, oak, [cx, 1.15, -2.2]));
      scene.add(box(0.22, 2.3, 1.4, oak, [cx < 0 ? cx - 0.65 : cx + 0.65, 2.25, -2.2]));
    }
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.48, 10), std("#f5ead4"));
    candle.position.set(0, 1.96, -3.2); scene.add(candle);
    scene.add(box(0.12, 0.22, 0.12, new THREE.MeshBasicMaterial({ color: "#ffbf48", fog: false }), [0, 2.32, -3.2], [0, 0, 0], false));
  } else if (p.room === "basementDoor") {
    // Hallway door frame opening onto dark concrete stairs!
    scene.add(box(10, 14, 0.8, wall, [-6.6, 7, -6.2]));
    scene.add(box(10, 14, 0.8, wall, [6.6, 7, -6.2]));
    scene.add(box(4.8, 5.4, 0.8, wall, [0, 11.3, -6.2]));
    scene.add(box(4.2, 8.6, 12.0, std("#1b1f26"), [0, 4.3, -12.6], [0, 0, 0], false)); // pitch-dark cellar void!
    doorPivot = new THREE.Group();
    doorPivot.position.set(-1.9, 0, -6.0);
    doorPivot.add(box(3.8, 8.5, 0.3, std("#52331b"), [1.9, 4.25, 0]));
    doorPivot.add(box(0.32, 0.32, 0.35, std("#d4af37", 0.2, 0.85), [3.3, 3.8, 0.25]));
    doorPivot.rotation.y = p.doorOpening ? 0.15 : 1.15;
    scene.add(doorPivot);
  } else {
    // Cozy Living Room sofa & coffee table for chest scar check
    scene.add(box(6.4, 1.2, 2.4, std("#6e444a"), [0, 0.6, -4.0]));
    scene.add(box(6.4, 2.0, 0.55, std("#5e383e"), [0, 1.6, -4.95]));
    scene.add(box(3.8, 0.2, 2.0, oak, [0, 1.0, -1.0]));
  }

  return [{
    object: new THREE.Group(),
    update: (f) => {
      if (boltObj && p.lockAnim) {
        const u = Math.min(1, f / 16);
        boltObj.position.x = 0.8 + u * 0.95; // steel bolt slams locked!
      }
      if (doorPivot && p.doorOpening) {
        const u = Math.min(1, f / 22);
        doorPivot.rotation.y = 0.15 + u * 1.15; // creaks wide open into dark basement!
      }
    },
  }];
};

export type HorrorBasementParams = {
  allPointing?: boolean;
  clockVisible?: boolean;
};

/** 5. Damp Concrete Basement with 17 Seated Bodies Pointing Straight at Silas + Glowing 02:13 AM Wall Clock */
export const buildHorrorBasement = (scene: THREE.Scene, p: HorrorBasementParams): Vfx[] => {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), std("#464d57", 0.9));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const conc = std("#58616e", 0.92), beam = std("#38281c", 0.85);
  scene.add(box(36, 14, 0.8, conc, [0, 7, -8.5]));
  scene.add(box(0.8, 14, 34, conc, [-12, 7, 0]));
  scene.add(box(0.8, 14, 34, conc, [12, 7, 0]));
  // Timber basement ceiling beams & support posts + hanging bare cellar bulb
  for (const bx of [-8, 0, 8]) scene.add(box(0.7, 14, 0.7, beam, [bx, 7, -7.8]));
  scene.add(box(0.10, 3.0, 0.10, std("#1a1c20"), [0, 11.5, -2.5], [0, 0, 0], false));
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), new THREE.MeshBasicMaterial({ color: "#ffe7a3", fog: false }));
  bulb.position.set(0, 9.9, -2.5); scene.add(bulb);

  // ALL 17 SEATED BODIES compactly stepped in 3 staggered rows (6 + 6 + 5 = 17, width 7.25 studs) so ALL 17 fit cleanly in 9:16!
  const skins = ["#ecd1b8", "#e3b893", "#d4a373", "#f0caa4", "#c68b59"];
  const coats = ["#f0cb24", "#4c6b53", "#1e222a", "#6e553e", "#5b3b4e", "#2d4c6e", "#636b73"];
  const hairs = ["#181a20", "#4a3222", "#d9dde3", "#2b241c", "#6e4c36"];
  const bodies: { group: THREE.Group; bodyPivot: THREE.Group; arm: THREE.Group }[] = [];
  const basementTarget = new THREE.Vector3(0.0, 2.6, -0.5);

  const rowSpecs: [number, number, number][] = [
    [6, -7.8, 1.75], // elevated concrete tier 1 (back row, 6 bodies)
    [6, -5.8, 0.85], // stepped tier 2 (mid row, 6 bodies)
    [5, -3.9, 0.02], // floor tier 3 (front row, 5 bodies)
  ];
  // Concrete step risers under back & mid rows so every head + pointing arm is clearly visible!
  scene.add(box(14.0, 1.75, 2.2, conc, [0, 0.87, -7.6]));
  scene.add(box(14.0, 0.85, 2.0, conc, [0, 0.42, -5.6]));

  let idx = 0;
  for (const [count, bz, by] of rowSpecs) {
    for (let col = 0; col < count; col++) {
      const bx = (col - (count - 1) / 2) * 1.45;
      const c = buildCorpseFigure(
        skins[idx % skins.length],
        idx === 3 ? "#f0cb24" : coats[idx % coats.length],
        hairs[idx % hairs.length],
        "#1f242c",
        "seated",
        "shut",
      );
      c.group.position.set(bx, by, bz);
      c.group.rotation.y = Math.atan2(basementTarget.x - bx, basementTarget.z - bz);
      scene.add(c.group);
      aimCorpseArm(c.arm, c.bodyPivot, basementTarget, p.allPointing ? 1 : 0, -0.20);
      bodies.push(c);
      idx++;
    }
  }

  // Hanging Digital 02:13 AM Night Clock mounted on dark wall (`[-4.2, 6.2, -7.9]`)
  if (p.clockVisible) {
    const clk = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.6, 0.3),
      [std("#181b22"), std("#181b22"), std("#181b22"), std("#181b22"), new THREE.MeshBasicMaterial({ map: clock213Tex(), fog: false }), std("#181b22")],
    );
    clk.position.set(-4.2, 6.2, -7.9);
    scene.add(clk);
  }

  return [{
    object: new THREE.Group(),
    update: (f) => {
      if (!p.allPointing) {
        const u = Math.min(1, f / 16);
        bodies.forEach((b) => aimCorpseArm(b.arm, b.bodyPivot, basementTarget, u, -0.20));
      }
    },
  }];
};

export type EvidenceMacroParams = {
  item: "cctvScreen" | "weddingPhoto" | "newspaper" | "clock213";
};

/** 6. Crisp Upper-58% Macro Inserts ('cctvScreen', 'weddingPhoto', 'newspaper', 'clock213') */
export const buildEvidenceMacro = (scene: THREE.Scene, p: EvidenceMacroParams): Vfx[] => {
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), new THREE.MeshStandardMaterial({ map: woodTex("#754d2b", "#4a2c14"), roughness: 0.65 }));
  desk.rotation.x = -Math.PI / 2; desk.receiveShadow = true; scene.add(desk);

  if (p.item === "cctvScreen") {
    scene.add(box(4.4, 0.25, 3.3, std("#181c24", 0.4, 0.5), [0, 0.14, -0.35]));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(4.05, 3.0), new THREE.MeshBasicMaterial({ map: cctvFeedTex(), fog: false }));
    scr.rotation.x = -Math.PI / 2; scr.position.set(0, 0.28, -0.35);
    scene.add(scr);
  } else if (p.item === "weddingPhoto") {
    scene.add(box(3.15, 0.06, 3.7, new THREE.MeshBasicMaterial({ map: weddingPhotoTex(), fog: false }), [0, 0.12, -0.35], [0, 0, 0], false));
  } else if (p.item === "newspaper") {
    scene.add(box(3.15, 0.06, 3.8, new THREE.MeshBasicMaterial({ map: newspaperTex(), fog: false }), [0, 0.12, -0.35], [0, 0, 0], false));
  } else {
    scene.add(box(3.9, 0.24, 2.0, std("#181c24", 0.4, 0.5), [0, 0.16, -0.35]));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), new THREE.MeshBasicMaterial({ map: clock213Tex(), fog: false }));
    scr.rotation.x = -Math.PI / 2; scr.position.set(0, 0.30, -0.35);
    scene.add(scr);
  }
  return [];
};

// The reel program: renders a list of shots (shots.json) back to back. Each shot gets its own stage (scene, camera,
// post chain), built the first time one of its frames is requested. Everything is a pure function of the frame.
import * as THREE from "three";
import cast from "../../../data/cast.json";
import { castFile } from "../../schema/cast";
import { shotsFile, type ShotSpec } from "../../schema/shots";
import { evalClip, clips, type Pose } from "../anim/clips";
import { letterPaperTex } from "../sets/coupleApartment";
import { buildBouquetMesh, envelopeTex, inviteCardTex, oliviaCardTex } from "../sets/flowerWorld";
import { audiologyReportTex } from "../sets/threeSecondsWorld";
import { buildBurntPie } from "../sets/blueMugWorld";
import { newspaperTex, weddingPhotoTex } from "../sets/pointingBodiesWorld";
import { buildAngelKit, buildBabyBundleMesh, buildGoldenBookMesh, buildGoldenSwordMesh, buildHourglassMesh, buildReaperCloakAddon, buildReaperScytheProp } from "../sets/grimReaperWorld";
import { buildFriesCartonProp, buildLucySignMesh, buildUmbrellaProp, buildWinterScarfProp } from "../sets/soulmateWorld";
import { Avatar } from "../avatar/build";
import { EXPRESSIONS } from "../avatar/faces";
import { cameraSpeed, evalCamera } from "../camera/eval";
import { evalStep } from "../core/ease";
import { programs, type Engine, type Stage } from "../Engine";
import { applyLook, contactShadow, looks } from "../looks";
import { sets } from "../sets";
import { buildCrowd } from "../avatar/crowd";
import { vfx } from "../vfx";
import { hash01 } from "../core/rng";
import type { Mouth } from "../avatar/faces";

const STRIDE: Record<string, number> = { walk: 4.6, runLeaning: 6.5 }; // studs covered by one loop of the clip
const TALK: Mouth[] = ["bigD", "smallD", "o", "smallD"];                 // mouth shapes cycled while a word is spoken, 3 frames each

const SAMPLES = 8; // the reference smears into about 8 discrete ghost copies
const BLUR_DEG = 0.45, BLUR_MOVE = 0.35; // per-frame camera turn (deg) / travel (studs) above which a frame is blurred

type Built = { stage: Stage; spec: ShotSpec; start: number; update: (local: number) => void; seed: number };

const buildShot = (e: Engine, spec: ShotSpec, start: number, index: number, CAST: ReturnType<typeof castFile.parse>): Built => {
  const scene = new THREE.Scene();
  const camera = e.makeCamera(spec.camera.fov ?? 47);
  const look = { ...looks.get(spec.look), ...(spec.lookOverrides as object | undefined) } as ReturnType<typeof looks.get>;
  const focus = spec.actors[0] ? new THREE.Vector3(spec.actors[0].pos[0], 2, spec.actors[0].pos[1]) : new THREE.Vector3(0, 2, 0);
  applyLook(scene, look, spec.shadow ? new THREE.Vector3(...spec.shadow.focus) : focus, spec.shadow?.extent ?? 14);
  const setFx = sets.get(spec.set)(scene, spec.setParams ?? {}, index * 7919 + 13) ?? [];
  const propFx: ((f: number) => void)[] = [];
  const actors = spec.actors.map((a) => {
    const def = CAST[a.character];
    if (!def) throw new Error(`shot ${spec.id}: unknown character "${a.character}". Known: ${Object.keys(CAST).join(", ")}`);
    for (const c of a.clips ?? []) clips.get(c.clip); // fail early on unknown clips
    for (const f of a.faces ?? []) if (!EXPRESSIONS[f.v]) throw new Error(`shot ${spec.id}: unknown expression "${f.v}"`);
    const av = new Avatar(def, a.faces?.[0]?.v ?? "neutralTalk");
    const baseY = a.y ?? 0;
    av.root.position.set(a.pos[0], baseY, a.pos[1]);
    av.root.rotation.y = THREE.MathUtils.degToRad(a.yaw ?? 0);
    scene.add(av.root);
    if (a.prop === "spear") {
      // a pole standing on the ground beside the hand, with a small square flag (the arm stays down in the reference)
      const hand = av.handAnchor("R"), g = new THREE.Group();
      const wood = new THREE.MeshStandardMaterial({ color: "#6a4a32", roughness: 0.8 });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 9, 8), wood);
      pole.position.y = 2.5;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 6), new THREE.MeshStandardMaterial({ color: "#2a2422", roughness: 0.5 }));
      tip.position.y = 7.45;
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.2, 0.05), new THREE.MeshStandardMaterial({ color: a.propColor ?? "#c8201c", roughness: 0.8 }));
      flag.position.set(-0.38, 5.4, 0); // small narrow flag below the tip, as on f01779
      g.add(pole, tip, flag);
      g.position.set(-0.05, 0, 0.66); // measured on f01779: the pole stands 1.55 studs from the body centre, in front of the arm
      g.traverse((o) => { o.castShadow = true; });
      hand.add(g);
    } else if (a.prop === "phone") {
      const hand = av.handAnchor("R"), g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.96), new THREE.MeshStandardMaterial({ color: "#151820", roughness: 0.4 }));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.82), new THREE.MeshBasicMaterial({ color: a.propColor ?? "#6fd4ff", fog: false }));
      scr.rotation.x = -Math.PI / 2; scr.position.y = 0.055;
      g.add(body, scr);
      g.position.set(0, -0.05, 0.48);
      hand.add(g);
    } else if (a.prop === "photo") {
      const hand = av.handAnchor("R"), g = new THREE.Group();
      const border = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.04, 0.65), new THREE.MeshStandardMaterial({ color: "#ece8df", roughness: 0.8 }));
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.52), new THREE.MeshBasicMaterial({ color: a.propColor ?? "#506480", fog: false }));
      pic.rotation.x = -Math.PI / 2; pic.position.y = 0.025;
      g.add(border, pic);
      g.position.set(0, -0.04, 0.42);
      hand.add(g);
    } else if (a.prop === "battery") {
      const hand = av.handAnchor("R"), g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.85, 10), new THREE.MeshStandardMaterial({ color: "#2d3844", metalness: 0.4, roughness: 0.5 }));
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.14, 10), new THREE.MeshStandardMaterial({ color: "#d89c2b", metalness: 0.3, roughness: 0.5 }));
      cap.position.y = 0.42;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.32, 10), new THREE.MeshBasicMaterial({ color: a.propColor ?? "#38e8ff", fog: false }));
      core.position.y = 0.06;
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.1), new THREE.MeshStandardMaterial({ color: "#1c2229", roughness: 0.6 }));
      handle.position.y = 0.54;
      g.add(body, cap, core, handle);
      g.position.set(0, -0.45, 0.12);
      g.traverse((o) => { o.castShadow = true; });
      hand.add(g);
    } else if (a.prop === "wrench") {
      const hand = av.handAnchor("R"), g = new THREE.Group();
      const metal = new THREE.MeshStandardMaterial({ color: a.propColor ?? "#a8b2bd", metalness: 0.7, roughness: 0.35 });
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 1.35), metal);
      shaft.position.z = 0.45;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.38), metal);
      head.position.z = 1.1;
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.22), new THREE.MeshStandardMaterial({ color: "#20242a", roughness: 0.8 }));
      jaw.position.z = 1.24;
      g.add(shaft, head, jaw);
      g.traverse((o) => { o.castShadow = true; });
      hand.add(g);
    } else if (a.prop === "radio") {
      const hand = av.handAnchor("R"), g = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.68, 0.24), new THREE.MeshStandardMaterial({ color: "#232830", roughness: 0.6 }));
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.72, 6), new THREE.MeshStandardMaterial({ color: "#111", roughness: 0.4 }));
      ant.position.set(-0.1, 0.65, 0);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.05), new THREE.MeshBasicMaterial({ color: a.propColor ?? "#ff4433", fog: false }));
      led.position.set(0, 0.18, 0.12);
      g.add(box, ant, led);
      g.position.set(0, 0.15, 0.34);
      g.rotation.x = -0.3;
      hand.add(g);
    } else if (a.prop === "letter" || a.prop === "letterReply") {
      const hand = av.handAnchor("R"), g = new THREE.Group();
      const paper = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.04, 1.38),
        [
          new THREE.MeshStandardMaterial({ color: "#ebe3d2" }), new THREE.MeshStandardMaterial({ color: "#ebe3d2" }),
          new THREE.MeshBasicMaterial({ map: letterPaperTex(a.prop === "letterReply" ? "reply" : "breakup"), fog: false }),
          new THREE.MeshStandardMaterial({ color: "#ebe3d2" }), new THREE.MeshStandardMaterial({ color: "#ebe3d2" }), new THREE.MeshStandardMaterial({ color: "#ebe3d2" }),
        ],
      );
      g.add(paper);
      g.position.set(0, -0.05, 0.55);
      g.rotation.x = -0.42;
      hand.add(g);
    } else if (a.prop === "pen") {
      const hand = av.handAnchor("R"), g = new THREE.Group();
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.95, 8), new THREE.MeshStandardMaterial({ color: a.propColor ?? "#1f4d9e", metalness: 0.4, roughness: 0.35 }));
      barrel.rotation.x = Math.PI * 0.42;
      g.add(barrel);
      g.position.set(0, -0.06, 0.38);
      hand.add(g);
    } else if (a.prop === "bouquet") {
      const hand = av.handAnchor("R"), bq = buildBouquetMesh(0.78, true);
      bq.position.set(0, -0.08, 0.55);
      bq.rotation.x = 0.25;
      hand.add(bq);
    } else if (a.prop === "flowerCard" || a.prop === "envelope" || a.prop === "invite" || a.prop === "audiologyReport" || a.prop === "weddingPhoto" || a.prop === "newspaper") {
      const hand = av.handAnchor("R"), g = new THREE.Group();
      const tex = a.prop === "flowerCard" ? oliviaCardTex() : a.prop === "envelope" ? envelopeTex() : a.prop === "audiologyReport" ? audiologyReportTex() : a.prop === "weddingPhoto" ? weddingPhotoTex() : a.prop === "newspaper" ? newspaperTex() : inviteCardTex(false);
      const dims: [number, number, number] = (a.prop === "invite" || a.prop === "audiologyReport" || a.prop === "weddingPhoto" || a.prop === "newspaper") ? [1.05, 0.04, 1.38] : [1.18, 0.04, 0.82];
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(...dims),
        [
          new THREE.MeshStandardMaterial({ color: "#faf4e6" }), new THREE.MeshStandardMaterial({ color: "#faf4e6" }),
          new THREE.MeshBasicMaterial({ map: tex, fog: false }),
          new THREE.MeshStandardMaterial({ color: "#faf4e6" }), new THREE.MeshStandardMaterial({ color: "#faf4e6" }), new THREE.MeshStandardMaterial({ color: "#faf4e6" }),
        ],
      );
      g.add(m);
      g.position.set(0, -0.04, 0.52);
      g.rotation.x = -0.38;
      hand.add(g);
    } else if (a.prop === "burntPie") {
      const hand = av.handAnchor("R"), built = buildBurntPie(0.72);
      built.group.position.set(-0.35, 0.04, 0.62);
      built.group.rotation.x = -0.25;
      hand.add(built.group);
      propFx.push((f) => {
        built.puffs.forEach((pf, idx) => {
          const cyc = ((f * 0.04 + idx * 0.18) % 1);
          pf.position.y = 0.45 + cyc * 1.6;
          pf.position.x = Math.sin(cyc * 5 + idx) * 0.20;
          pf.scale.setScalar(0.70 + cyc * 0.85);
          (pf.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - cyc);
        });
      });
    } else if (a.prop === "chestScar") {
      // Bare skin chest exposure panel + crimson vertical stitched heart-transplant scar on center chest
      const scarG = new THREE.Group();
      const bareM = new THREE.MeshStandardMaterial({ color: "#f6c724", roughness: 0.55 });
      const redM = new THREE.MeshBasicMaterial({ color: "#c9121a", fog: false });
      const patch = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.38, 0.04), bareM);
      patch.position.set(0, 0, -0.02);
      scarG.add(patch);
      scarG.add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.24, 0.06), redM));
      for (const sy of [-0.46, -0.23, 0.0, 0.23, 0.46]) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.07), redM);
        st.position.set(0, sy, 0.01);
        scarG.add(st);
      }
      scarG.position.set(0, 2.24, 0.54);
      av.root.add(scarG);
    } else if (a.prop === "pointingHand") {
      // Exposed skin hand + protruding pointing index finger at the end of a raised arm (av.handAnchor("R"))
      const hand = av.handAnchor("R"), g = new THREE.Group();
      const skinM = new THREE.MeshStandardMaterial({ color: av.def.skin, roughness: 0.72 });
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.92), new THREE.MeshStandardMaterial({ color: "#f4f0e8", roughness: 0.7 }));
      cuff.position.set(0, 0.04, 0);
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.62), skinM);
      palm.position.set(0, -0.22, 0);
      const finger = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.62, 0.20), skinM);
      finger.position.set(0, -0.68, 0.10);
      g.add(cuff, palm, finger);
      hand.add(g);
    } else if (a.prop === "reaperCloak" || a.prop === "reaperScythe" || a.prop === "reaperHourglass") {
      const cloak = buildReaperCloakAddon();
      av.root.add(cloak.group);
      propFx.push((f) => cloak.update(f));
      if (a.prop === "reaperScythe") {
        const sc = buildReaperScytheProp();
        // When arm reaches forward (castForward, pitch=90), grip staff mid-shaft so huge curved blade impacts truck center-frame;
        // when standing idle, hold scythe upright cleanly beside Death's right shoulder!
        const hasCast = (a.clips ?? []).some((c) => c.clip === "castForward");
        sc.position.set(0, hasCast ? 0.8 : 0.35, hasCast ? -1.4 : 0.15);
        sc.rotation.x = hasCast ? Math.PI * 0.48 : 0.06;
        av.handAnchor("R").add(sc);
      } else if (a.prop === "reaperHourglass") {
        const hg = buildHourglassMesh(0.38);
        hg.group.position.set(0, -0.45, 0.42);
        hg.group.rotation.x = Math.PI * 0.42;
        av.handAnchor("R").add(hg.group);
        propFx.push((f) => hg.update(f));
      }
    } else if (a.prop === "guardianAngel") {
      av.root.add(buildAngelKit(false));
    } else if (a.prop === "archangel" || a.prop === "archangelBook" || a.prop === "archangelOpenBook" || a.prop === "archangelSword") {
      av.root.add(buildAngelKit(true));
      if (a.prop === "archangelBook") {
        const bk = buildGoldenBookMesh(false);
        const hasSlam = (a.clips ?? []).some((c) => c.clip === "bookSlamTwoHand");
        if (hasSlam) {
          // Center golden book directly between both closing palms at chest level (y=3.08, z=1.78, zero face clipping!)
          bk.position.set(0, 3.08, 1.78);
          bk.rotation.set(Math.PI / 2 - 0.25, 0, 0);
          av.lean.add(bk);
        } else {
          bk.position.set(0, -0.05, 0.45);
          bk.rotation.set(Math.PI / 2, 0, 0);
          av.handAnchor("R").add(bk);
        }
      } else if (a.prop === "archangelOpenBook") {
        const bk = buildGoldenBookMesh(true);
        const hasPoint = (a.clips ?? []).some((c) => c.clip === "pointAtName");
        bk.position.set(hasPoint ? 0.35 : 0, -0.05, 0.65);
        bk.rotation.set(Math.PI / 2.2, 0, 0);
        av.handAnchor(hasPoint ? "L" : "R").add(bk);
      } else if (a.prop === "archangelSword") {
        const sw = buildGoldenSwordMesh();
        sw.position.set(0, 0.05, 0.25);
        sw.rotation.set(Math.PI * 0.55, 0, -Math.PI * 0.25);
        av.handAnchor("R").add(sw);
        const bk = buildGoldenBookMesh(false);
        bk.position.set(0, -0.05, 0.45);
        bk.rotation.set(Math.PI / 2, 0, 0);
        av.handAnchor("L").add(bk);
      }
    } else if (a.prop === "babyBlue") {
      // Cradled cleanly below Mom's chin so her face + baby's sleeping head both read clearly!
      const bb = buildBabyBundleMesh();
      bb.position.set(0.08, 2.30, 1.05);
      bb.rotation.set(0.18, Math.PI / 2 - 0.15, 0);
      av.root.add(bb);
    } else if (a.prop === "umbrella") {
      const um = buildUmbrellaProp(a.propColor ?? "#e04038");
      um.position.set(0, -0.05, 0.08);
      um.rotation.x = Math.PI * 0.48;
      av.handAnchor("R").add(um);
    } else if (a.prop === "winterScarf") {
      av.lean.add(buildWinterScarfProp(a.propColor ?? "#d93a28", false));
    } else if (a.prop === "scarfAndHat") {
      av.lean.add(buildWinterScarfProp(a.propColor ?? "#66a8e8", true));
    } else if (a.prop === "friesCarton") {
      const fc = buildFriesCartonProp();
      fc.position.set(0, -0.1, 0.25);
      fc.rotation.x = Math.PI * 0.45;
      av.handAnchor("R").add(fc);
    } else if (a.prop === "lucySign") {
      av.lean.add(buildWinterScarfProp("#66a8e8", true));
      const sg = buildLucySignMesh(a.propColor ?? "UP_HERE", 0.86);
      sg.position.set(0, 2.95, 1.62);
      av.lean.add(sg);
    } else if (a.prop === "chalkStick") {
      const ck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 8), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
      ck.position.set(0, -0.1, 0.2);
      av.handAnchor("R").add(ck);
    }
    const blob = contactShadow(3.4, a.contactShadow ?? 0.7);
    blob.position.set(a.pos[0], baseY + 0.02, a.pos[1]);
    scene.add(blob);
    // where the actor is at local frame f, and how far they have travelled by then
    const path = a.path && a.path.length > 1 ? a.path : null;
    const at = (f: number): [number, number, number, number, number] => {   // x, y, z, distance so far, heading (radians)
      if (!path) return [a.pos[0], baseY, a.pos[1], 0, THREE.MathUtils.degToRad(a.yaw ?? 0)];
      let dist = 0, x = path[0].pos[0], y = path[0].y ?? baseY, z = path[0].pos[1], head = THREE.MathUtils.degToRad(a.yaw ?? 0);
      for (let i = 1; i < path.length; i++) {
        const p = path[i - 1], q = path[i], dx = q.pos[0] - p.pos[0], dz = q.pos[1] - p.pos[1], py = p.y ?? baseY, qy = q.y ?? baseY, dy = qy - py, len = Math.hypot(dx, dy, dz);
        const u = q.f === p.f ? 1 : Math.min(1, Math.max(0, (f - p.f) / (q.f - p.f)));
        if (Math.hypot(dx, dz) > 0.001 && (u > 0 || i === 1)) head = Math.atan2(dx, dz);
        x = p.pos[0] + dx * u; y = py + dy * u; z = p.pos[1] + dz * u; dist += len * u;
        if (u < 1) break;
      }
      return [x, y, z, dist, a.yaw !== undefined ? THREE.MathUtils.degToRad(a.yaw) : head];
    };
    return { av, a, at, blob, path };
  });
  const seed = index * 7919 + 13;
  const fx = (spec.vfx ?? []).map((v, k) => {
    const built = vfx.get(v.type)(v as Record<string, any>, seed + k * 101);
    scene.add(built.object);
    const q = v as Record<string, any>;   // "follow": index of the actor this effect travels with, "lag": frames it trails behind
    return { ...built, follow: typeof q.follow === "number" ? (q.follow as number) : -1, lag: (q.lag as number) ?? 0 };
  });
  const crowds = (spec.crowds ?? []).map((c, k) => {
    const built = buildCrowd({ ...c, seed: c.seed ?? seed + k });
    scene.add(built.object);
    return built;
  });
  const update = (local: number) => {
    actors.forEach(({ av, a, at, blob, path }, ai) => {
      const [x, y, z, dist, heading] = at(local);
      av.root.position.set(x, y, z); av.root.rotation.y = heading; blob.position.set(x, y + 0.02, z);
      const pose: Pose = {};
      const clipLocal = Math.max(0, local);
      for (const c of [...(a.clips ?? [])].sort((p, q) => p.at - q.at)) if (clipLocal >= c.at) {
        // a walker's steps follow the ground: the loop advances with the distance covered, not with time
        const t = path && STRIDE[c.clip] ? (dist / STRIDE[c.clip]) * (clips.get(c.clip).period ?? 20) : clipLocal - c.at;
        Object.assign(pose, evalClip(c.clip, t));
      }
      const k = Math.ceil(local);                                   // faces change on whole frames
      const word = (a.talk ?? []).find(([f0, f1]) => k >= f0 && k < f1);
      const mouth = word ? TALK[(Math.floor((k - word[0]) / 3) + (word[1] - word[0] > 9 ? 0 : 1)) % TALK.length] : undefined;
      if (word && k - word[0] < 3) pose.headPitch = (pose.headPitch ?? 0) + 4;   // a small nod on each word
      const period = 78 + Math.floor(hash01(ai * 17 + 3, seed) * 44), off = Math.floor(hash01(ai * 29 + 11, seed) * period);
      const blink = a.blink !== false && ((k + off) % period) < 3;
      av.setPose(pose);
      av.setExpression(a.faces?.length ? evalStep(a.faces, k) : "neutralTalk", mouth || blink || a.look ? { mouth, blink, look: a.look } : undefined);
    });
    evalCamera(camera, spec.camera, local, seed);
    for (const c of crowds) c.update(local);
    for (const v of fx) {
      if (v.follow >= 0 && actors[v.follow]) {
        const who = actors[v.follow], [x, y, z] = who.at(local - v.lag);
        v.object.position.set(x - who.a.pos[0], y - (who.a.y ?? 0), z - who.a.pos[1]);
      }
      v.update(local, camera);
    }
    for (const v of setFx) v.update(local, camera);
    for (const u of propFx) u(local);
  };
  return { stage: { scene, camera, post: look.post }, spec, start, update, seed };
};

programs.add("reel", (e, props) => {
  const file = shotsFile.parse(props);
  const CAST = castFile.parse(file.cast ?? cast); // a video brings its own characters; data/cast.json is only the fallback
  const starts: number[] = [];
  let total = 0;
  for (const s of file.shots) { starts.push(total); total += s.frames; }
  const built = new Map<number, Built>();
  // a time t in (n-1, n] belongs to whole frame n, so sub-frame samples never cross a cut
  const at = (t: number) => {
    const n = Math.min(total - 1, Math.max(0, Math.ceil(t)));
    let i = starts.length - 1;
    while (i > 0 && starts[i] > n) i--;
    let b = built.get(i);
    if (!b) {
      // keep at most two shots alive (the one being drawn and its neighbour); a 100-shot video would otherwise exhaust the GPU
      for (const [k, old] of built) if (built.size >= 2 && k !== i) { e.release(old.stage); built.delete(k); }
      built.set(i, (b = buildShot(e, file.shots[i], starts[i], i, CAST)));
    }
    return b;
  };
  return {
    update: (t) => {
      const b = at(t);
      b.update(t - b.start + (b.spec.startAt ?? 0));
      e.setStage(b.stage);
    },
    samples: (frame) => {
      const b = at(frame), mb = b.spec.motionBlur ?? "auto", local = frame - b.start + (b.spec.startAt ?? 0);
      if (mb === "off") return 1;
      if (Array.isArray(mb)) return mb.some(([a, z]) => local >= a && local <= z) ? SAMPLES : 1;
      const sp = cameraSpeed(b.stage.camera, b.spec.camera, local, b.seed);
      return sp.deg > BLUR_DEG || sp.move > BLUR_MOVE ? SAMPLES : 1;
    },
  };
});

// Animation clips as keyframe data (degrees, frames at 30 fps) and a seekable evaluator.
// Conventions: shoulderPitch 0 = arm down, 90 = forward, 180 = up; shoulderRoll 0 = against body, 90 = straight out;
// hipPitch + = leg forward; headYaw + = to the left of the character; headPitch + = down; torsoPitch + = lean forward.
// Timings measured on the reference (reconstruction report D, section 8); rig-space angles are estimates.
import { evalTrack, Key } from "../core/ease";
import { Registry } from "../core/registry";

export type Pose = Record<string, number>;
export type Clip = { loop?: boolean; period?: number; tracks: Record<string, Key[]> };

export const clips = new Registry<Clip>("clip");
const both = (name: string, keys: Key[]) => ({ ["L." + name]: keys, ["R." + name]: keys });

clips.add("rest", { tracks: {} });
clips.add("sit", {
  tracks: {
    ...both("hipPitch", [{ f: 0, v: 88 }]),
    ...both("shoulderPitch", [{ f: 0, v: 22 }]),
    rootY: [{ f: 0, v: -1.35 }],
  },
});
clips.add("shrugOut", { tracks: both("shoulderRoll", [{ f: 0, v: 0 }, { f: 2, v: 40, ease: "backOut" }, { f: 3, v: 42 }, { f: 15, v: 35, ease: "settle" }]) });
clips.add("wave", {
  tracks: {
    "R.shoulderPitch": [{ f: 0, v: 0 }, { f: 3, v: 165, ease: "snap" }, { f: 26, v: 165 }, { f: 28, v: 0, ease: "snap" }],
    "R.shoulderRoll": [{ f: 0, v: 0 }, { f: 3, v: 72, ease: "snap" }, { f: 8.75, v: 24, ease: "sine" }, { f: 14.5, v: 72, ease: "sine" }, { f: 20.25, v: 24, ease: "sine" }, { f: 26, v: 72, ease: "sine" }, { f: 28, v: 0, ease: "snap" }],
  },
});
clips.add("handUpQuick", { tracks: { "R.shoulderPitch": [{ f: 0, v: 0 }, { f: 2, v: 120, ease: "snap" }], "R.shoulderRoll": [{ f: 0, v: 0 }, { f: 2, v: 15, ease: "snap" }] } });
clips.add("pointUp", {
  tracks: {
    "R.shoulderPitch": [{ f: 0, v: 0 }, { f: 2, v: 135, ease: "snap" }, { f: 3, v: 145, ease: "backOut" }, { f: 5, v: 140 }, { f: 18, v: 140 }, { f: 20, v: 0, ease: "snap" }],
    "R.shoulderRoll": [{ f: 0, v: 0 }, { f: 3, v: 20, ease: "snap" }, { f: 18, v: 20 }, { f: 20, v: 0, ease: "snap" }],
  },
});
clips.add("armsUp", { tracks: { ...both("shoulderPitch", [{ f: 0, v: 0 }, { f: 2, v: 160, ease: "backOut" }]), ...both("shoulderRoll", [{ f: 0, v: 0 }, { f: 2, v: 20, ease: "snap" }]) } });
clips.add("castForward", { tracks: { "R.shoulderPitch": [{ f: 0, v: 0 }, { f: 7, v: 95, ease: "snap" }, { f: 9, v: 90 }], torsoPitch: [{ f: 0, v: 0 }, { f: 9, v: 0 }, { f: 11, v: -10, ease: "snap" }] } });
clips.add("castUpBoth", { tracks: { ...both("shoulderPitch", [{ f: 0, v: 0 }, { f: 4, v: 150, ease: "snap" }]), ...both("shoulderRoll", [{ f: 0, v: 0 }, { f: 4, v: 25, ease: "snap" }]) } });
clips.add("reachForward", { tracks: { "R.shoulderPitch": [{ f: 0, v: 0 }, { f: 3, v: 62, ease: "snap" }] } }); // arm held forward and down, as in S24
clips.add("presentPlate", { tracks: { "R.shoulderPitch": [{ f: 0, v: 0 }, { f: 14, v: 80, ease: "smooth" }] } });
clips.add("cheerLoop", {
  loop: true, period: 12,
  tracks: {
    "L.shoulderPitch": [{ f: 0, v: 150 }, { f: 6, v: 175, ease: "sine" }, { f: 12, v: 150, ease: "sine" }],
    "R.shoulderPitch": [{ f: 0, v: 175 }, { f: 6, v: 150, ease: "sine" }, { f: 12, v: 175, ease: "sine" }],
    ...both("shoulderRoll", [{ f: 0, v: 20 }]),
    rootY: [{ f: 0, v: 0 }, { f: 3, v: 0.15, ease: "sine" }, { f: 6, v: 0, ease: "sine" }, { f: 9, v: 0.15, ease: "sine" }, { f: 12, v: 0, ease: "sine" }],
  },
});
clips.add("walk", {
  loop: true, period: 20,
  tracks: {
    "L.shoulderPitch": [{ f: 0, v: -30 }, { f: 10, v: 30, ease: "sine" }, { f: 20, v: -30, ease: "sine" }],
    "R.shoulderPitch": [{ f: 0, v: 30 }, { f: 10, v: -30, ease: "sine" }, { f: 20, v: 30, ease: "sine" }],
    "L.hipPitch": [{ f: 0, v: 35 }, { f: 10, v: -35, ease: "sine" }, { f: 20, v: 35, ease: "sine" }],
    "R.hipPitch": [{ f: 0, v: -35 }, { f: 10, v: 35, ease: "sine" }, { f: 20, v: -35, ease: "sine" }],
  },
});
clips.add("runLeaning", {
  loop: true, period: 14,
  tracks: {
    torsoPitch: [{ f: 0, v: 26 }],
    "L.shoulderPitch": [{ f: 0, v: -52 }, { f: 7, v: 48, ease: "sine" }, { f: 14, v: -52, ease: "sine" }],
    "R.shoulderPitch": [{ f: 0, v: 48 }, { f: 7, v: -52, ease: "sine" }, { f: 14, v: 48, ease: "sine" }],
    headPitch: [{ f: 0, v: -20 }],
    "L.hipPitch": [{ f: 0, v: 55 }, { f: 7, v: -55, ease: "sine" }, { f: 14, v: 55, ease: "sine" }],
    "R.hipPitch": [{ f: 0, v: -55 }, { f: 7, v: 55, ease: "sine" }, { f: 14, v: -55, ease: "sine" }],
  },
});
clips.add("kneel", {
  tracks: {
    rootY: [{ f: 0, v: -0.95 }],
    torsoPitch: [{ f: 0, v: 22 }],
    headPitch: [{ f: 0, v: 12 }],
    "L.hipPitch": [{ f: 0, v: -72 }],
    "R.hipPitch": [{ f: 0, v: -55 }],
    "L.shoulderPitch": [{ f: 0, v: -42 }],
    "R.shoulderPitch": [{ f: 0, v: -56 }],
  },
});
clips.add("underBed", {
  tracks: {
    rootY: [{ f: 0, v: 0.50 }],
    torsoPitch: [{ f: 0, v: 88 }],
    headPitch: [{ f: 0, v: -66 }],
    "L.shoulderPitch": [{ f: 0, v: 74 }],
    "R.shoulderPitch": [{ f: 0, v: 74 }],
  },
});
clips.add("crawlOut", {
  tracks: {
    rootY: [{ f: 0, v: 0.50 }, { f: 14, v: -0.65, ease: "smooth" }, { f: 24, v: 0, ease: "snap" }],
    torsoPitch: [{ f: 0, v: 88 }, { f: 14, v: 36, ease: "smooth" }, { f: 24, v: 8, ease: "snap" }],
    headPitch: [{ f: 0, v: -66 }, { f: 14, v: -12, ease: "smooth" }, { f: 24, v: 4, ease: "snap" }],
    "L.shoulderPitch": [{ f: 0, v: 74 }, { f: 8, v: 40, ease: "sine" }, { f: 16, v: 80, ease: "sine" }, { f: 24, v: 12, ease: "snap" }],
    "R.shoulderPitch": [{ f: 0, v: 74 }, { f: 8, v: 82, ease: "sine" }, { f: 16, v: 35, ease: "sine" }, { f: 24, v: 12, ease: "snap" }],
  },
});
clips.add("dance", {
  loop: true, period: 16,
  tracks: {
    rootY: [{ f: 0, v: 0 }, { f: 4, v: 0.28, ease: "sine" }, { f: 8, v: 0, ease: "sine" }, { f: 12, v: 0.28, ease: "sine" }, { f: 16, v: 0, ease: "sine" }],
    "L.shoulderPitch": [{ f: 0, v: 110 }, { f: 4, v: 155, ease: "sine" }, { f: 8, v: 95, ease: "sine" }, { f: 12, v: 155, ease: "sine" }, { f: 16, v: 110, ease: "sine" }],
    "R.shoulderPitch": [{ f: 0, v: 155 }, { f: 4, v: 95, ease: "sine" }, { f: 8, v: 155, ease: "sine" }, { f: 12, v: 105, ease: "sine" }, { f: 16, v: 155, ease: "sine" }],
    ...both("shoulderRoll", [{ f: 0, v: 35 }, { f: 8, v: 65, ease: "sine" }, { f: 16, v: 35, ease: "sine" }]),
    "L.hipPitch": [{ f: 0, v: -15 }, { f: 8, v: 22, ease: "sine" }, { f: 16, v: -15, ease: "sine" }],
    "R.hipPitch": [{ f: 0, v: 22 }, { f: 8, v: -15, ease: "sine" }, { f: 16, v: 22, ease: "sine" }],
    headRoll: [{ f: 0, v: -10 }, { f: 8, v: 10, ease: "sine" }, { f: 16, v: -10, ease: "sine" }],
  },
});
clips.add("writeNote", {
  tracks: {
    torsoPitch: [{ f: 0, v: 10 }],
    headPitch: [{ f: 0, v: 12 }],
    "R.shoulderPitch": [{ f: 0, v: 62 }, { f: 6, v: 72, ease: "sine" }, { f: 12, v: 64, ease: "sine" }, { f: 18, v: 74, ease: "sine" }, { f: 24, v: 66, ease: "sine" }],
    "L.shoulderPitch": [{ f: 0, v: 36 }],
  },
});
clips.add("holdPhone", {
  tracks: {
    "R.shoulderPitch": [{ f: 0, v: 88 }],
    "R.shoulderRoll": [{ f: 0, v: -36 }],
    headPitch: [{ f: 0, v: -2 }],
  },
});
clips.add("readLetter", {
  tracks: {
    "R.shoulderPitch": [{ f: 0, v: 38 }],
    "R.shoulderRoll": [{ f: 0, v: -16 }],
    "L.shoulderPitch": [{ f: 0, v: 26 }],
    headPitch: [{ f: 0, v: 14 }],
  },
});
clips.add("confessSit", {
  tracks: {
    ...both("hipPitch", [{ f: 0, v: 86 }]),
    ...both("shoulderPitch", [{ f: 0, v: 24 }]),
    rootY: [{ f: 0, v: -1.1 }],
    torsoPitch: [{ f: 0, v: 6 }],
  },
});
clips.add("confessLean", {
  tracks: {
    ...both("hipPitch", [{ f: 0, v: -36 }]),
    ...both("shoulderPitch", [{ f: 0, v: 24 }]),
    rootY: [{ f: 0, v: -0.95 }],
    torsoPitch: [{ f: 0, v: 10 }],
  },
});
clips.add("slumpTable", {
  tracks: {
    ...both("hipPitch", [{ f: 0, v: 88 }]),
    ...both("shoulderPitch", [{ f: 0, v: 28 }]),
    rootY: [{ f: 0, v: -1.35 }],
    torsoPitch: [{ f: 0, v: 18 }],
    headPitch: [{ f: 0, v: 28 }],
  },
});
clips.add("pointSlow", {
  tracks: {
    "R.shoulderPitch": [{ f: 0, v: 26 }, { f: 14, v: 76, ease: "smooth" }],
    "R.shoulderRoll": [{ f: 0, v: 4 }],
  },
});
clips.add("chestTouch", {
  tracks: {
    "R.shoulderPitch": [{ f: 0, v: 10 }, { f: 14, v: 58, ease: "smooth" }],
    "R.shoulderRoll": [{ f: 0, v: 0 }, { f: 14, v: -14, ease: "smooth" }],
  },
});
clips.add("catchOneHand", {
  tracks: {
    "R.shoulderPitch": [{ f: 0, v: 85 }, { f: 10, v: 108, ease: "snap" }],
    "R.shoulderRoll": [{ f: 0, v: 18 }],
  },
});
clips.add("fallFlail", {
  tracks: {
    torsoPitch: [{ f: 0, v: 42 }, { f: 16, v: 74, ease: "smooth" }],
    headPitch: [{ f: 0, v: 18 }],
    "L.shoulderPitch": [{ f: 0, v: 130 }, { f: 8, v: 165, ease: "sine" }, { f: 16, v: 120, ease: "sine" }],
    "R.shoulderPitch": [{ f: 0, v: 160 }, { f: 8, v: 115, ease: "sine" }, { f: 16, v: 155, ease: "sine" }],
    "L.shoulderRoll": [{ f: 0, v: 36 }],
    "R.shoulderRoll": [{ f: 0, v: 36 }],
  },
});
clips.add("swordRaise", {
  tracks: {
    "R.shoulderPitch": [{ f: 0, v: 60 }, { f: 12, v: 118, ease: "backOut" }],
    "R.shoulderRoll": [{ f: 0, v: 22 }],
    "L.shoulderPitch": [{ f: 0, v: 52 }],
  },
});
clips.add("slamBook", {
  tracks: {
    "R.shoulderPitch": [{ f: 0, v: 95 }, { f: 8, v: 56, ease: "snap" }],
    "L.shoulderPitch": [{ f: 0, v: 72 }, { f: 8, v: 52, ease: "snap" }],
  },
});
clips.add("highKick", {
  tracks: {
    "R.hipPitch": [{ f: 0, v: 12 }, { f: 7, v: 96, ease: "snap" }, { f: 14, v: 82 }],
    "R.shoulderPitch": [{ f: 0, v: 40 }, { f: 9, v: 86, ease: "snap" }],
    torsoPitch: [{ f: 0, v: -6 }, { f: 7, v: -14 }],
  },
});
clips.add("holdCoffinSide", {
  tracks: {
    "L.shoulderPitch": [{ f: 0, v: 68 }],
    "R.shoulderPitch": [{ f: 0, v: 68 }],
    ...both("shoulderRoll", [{ f: 0, v: 22 }]),
  },
});
clips.add("pointAtName", {
  tracks: {
    "L.shoulderPitch": [{ f: 0, v: 62 }],
    "L.shoulderRoll": [{ f: 0, v: -16 }],
    "R.shoulderPitch": [{ f: 0, v: 44 }, { f: 12, v: 78, ease: "smooth" }],
    "R.shoulderRoll": [{ f: 0, v: 18 }, { f: 12, v: -10, ease: "smooth" }],
    headPitch: [{ f: 0, v: 10 }],
  },
});
clips.add("bookSlamTwoHand", {
  tracks: {
    "R.shoulderPitch": [{ f: 0, v: 64 }, { f: 8, v: 68, ease: "snap" }],
    "L.shoulderPitch": [{ f: 0, v: 64 }, { f: 8, v: 68, ease: "snap" }],
    "R.shoulderRoll": [{ f: 0, v: 18 }, { f: 8, v: -28, ease: "snap" }],
    "L.shoulderRoll": [{ f: 0, v: 18 }, { f: 8, v: -28, ease: "snap" }],
    torsoPitch: [{ f: 0, v: 0 }, { f: 8, v: 4, ease: "snap" }],
  },
});
clips.add("swordDrawUp", {
  tracks: {
    "R.shoulderPitch": [{ f: 0, v: 22 }, { f: 14, v: 118, ease: "backOut" }],
    "R.shoulderRoll": [{ f: 0, v: -10 }, { f: 14, v: 22, ease: "smooth" }],
    "L.shoulderPitch": [{ f: 0, v: 46 }],
    torsoPitch: [{ f: 0, v: 4 }, { f: 14, v: -6, ease: "smooth" }],
  },
});
clips.add("lookUpShock", {
  tracks: {
    headPitch: [{ f: 0, v: -8 }, { f: 12, v: -36, ease: "smooth" }],
    torsoPitch: [{ f: 0, v: 0 }, { f: 12, v: -8, ease: "smooth" }],
    ...both("shoulderPitch", [{ f: 0, v: 20 }, { f: 14, v: 64, ease: "smooth" }]),
    ...both("shoulderRoll", [{ f: 0, v: 10 }, { f: 14, v: 24, ease: "smooth" }]),
  },
});
clips.add("reaperPointIn", {
  tracks: {
    "R.shoulderPitch": [{ f: 0, v: 36 }, { f: 10, v: 70, ease: "snap" }],
    "R.shoulderRoll": [{ f: 0, v: 10 }, { f: 10, v: -6, ease: "smooth" }],
    headYaw: [{ f: 0, v: 14 }],
  },
});
clips.add("holdUmbrella", {
  tracks: {
    "R.shoulderPitch": [{ f: 0, v: 88 }],
    "R.shoulderRoll": [{ f: 0, v: -10 }],
  },
});
clips.add("holdSign", {
  tracks: {
    "R.shoulderPitch": [{ f: 0, v: 46 }],
    "L.shoulderPitch": [{ f: 0, v: 46 }],
    "R.shoulderRoll": [{ f: 0, v: 10 }],
    "L.shoulderRoll": [{ f: 0, v: 10 }],
  },
});
clips.add("midStrideFreeze", {
  tracks: {
    "L.hipPitch": [{ f: 0, v: 24 }],
    "R.hipPitch": [{ f: 0, v: -22 }],
    "L.shoulderPitch": [{ f: 0, v: 42 }],
    "R.shoulderPitch": [{ f: 0, v: -20 }],
    torsoPitch: [{ f: 0, v: 8 }],
  },
});
clips.add("dropKneesCry", {
  tracks: {
    ...both("hipPitch", [{ f: 0, v: 22 }, { f: 14, v: 68, ease: "snap" }]),
    rootY: [{ f: 0, v: -0.15 }, { f: 14, v: -0.72, ease: "snap" }],
    torsoPitch: [{ f: 0, v: 8 }, { f: 14, v: 14, ease: "smooth" }],
    headPitch: [{ f: 0, v: 10 }, { f: 14, v: 14, ease: "smooth" }],
    ...both("shoulderPitch", [{ f: 0, v: 26 }, { f: 14, v: 68, ease: "smooth" }]),
    ...both("shoulderRoll", [{ f: 0, v: -12 }]),
  },
});
clips.add("classroomRaise", {
  tracks: {
    ...both("hipPitch", [{ f: 0, v: 86 }]),
    rootY: [{ f: 0, v: -1.1 }],
    "R.shoulderPitch": [{ f: 0, v: 145 }],
    "L.shoulderPitch": [{ f: 0, v: 25 }],
  },
});
clips.add("spinLook", {
  tracks: {
    headYaw: [{ f: 0, v: -34 }, { f: 22, v: 36, ease: "smooth" }, { f: 42, v: 0, ease: "smooth" }],
    "R.shoulderPitch": [{ f: 0, v: 25 }, { f: 22, v: 45 }],
    "L.shoulderPitch": [{ f: 0, v: 15 }],
  },
});
clips.add("reachBothHands", {
  tracks: {
    ...both("shoulderPitch", [{ f: 0, v: 78 }, { f: 14, v: 92, ease: "smooth" }]),
    ...both("shoulderRoll", [{ f: 0, v: -12 }]),
    torsoPitch: [{ f: 0, v: 10 }, { f: 14, v: 16, ease: "smooth" }],
  },
});
clips.add("fistClench", {
  tracks: {
    ...both("shoulderPitch", [{ f: 0, v: 64 }, { f: 16, v: 88, ease: "snap" }]),
    ...both("shoulderRoll", [{ f: 0, v: -20 }]),
    headPitch: [{ f: 0, v: 4 }, { f: 16, v: 14, ease: "smooth" }],
  },
});
clips.add("tPoseCurtain", {
  tracks: {
    ...both("shoulderPitch", [{ f: 0, v: 78 }]),
    ...both("shoulderRoll", [{ f: 0, v: 24 }, { f: 18, v: -10, ease: "smooth" }]),
    torsoPitch: [{ f: 0, v: 4 }],
  },
});
clips.add("grabPaperRise", {
  tracks: {
    ...both("hipPitch", [{ f: 0, v: 86 }]),
    rootY: [{ f: 0, v: -1.15 }],
    torsoPitch: [{ f: 0, v: 40 }, { f: 14, v: 20, ease: "smooth" }],
    ...both("shoulderPitch", [{ f: 0, v: 42 }, { f: 14, v: 86, ease: "smooth" }]),
    ...both("shoulderRoll", [{ f: 0, v: -14 }]),
  },
});

/** pose of a clip at local frame f (frames since the clip started). Pure and seekable. */
export const evalClip = (id: string, f: number): Pose => {
  const c = clips.get(id);
  const lf = c.loop && c.period ? ((f % c.period) + c.period) % c.period : f;
  const pose: Pose = {};
  for (const [name, keys] of Object.entries(c.tracks)) pose[name] = evalTrack(keys, lf);
  return pose;
};

export type PrestigeShotKind =
  | "ground_level_insert"
  | "sideways_face_floor"
  | "eyes_only_ecu"
  | "ots_prestige"
  | "hand_insert"
  | "logo_push_fade"
  | "establishing_wide";

export type PrestigeShotSpec = {
  kind: PrestigeShotKind;
  fov: number;
  pos: [number, number, number];
  target: [number, number, number];
  focusDistanceM: number;
  bokehScale: number;
};

export const PRESTIGE_SHOT_PRESETS: Record<PrestigeShotKind, PrestigeShotSpec> = {
  ground_level_insert: {
    kind: "ground_level_insert",
    fov: 38,
    pos: [-0.95, 0.28, 1.35],
    target: [-0.15, 0.18, 0.0],
    focusDistanceM: 1.55,
    bokehScale: 5.0,
  },
  sideways_face_floor: {
    kind: "sideways_face_floor",
    fov: 36,
    pos: [0.0, 0.42, 1.65],
    target: [0.0, 0.32, 0.0],
    focusDistanceM: 1.65,
    bokehScale: 4.8,
  },
  eyes_only_ecu: {
    kind: "eyes_only_ecu",
    fov: 30,
    pos: [0.0, 1.72, 1.15],
    target: [0.0, 1.72, 0.0],
    focusDistanceM: 1.15,
    bokehScale: 5.4,
  },
  ots_prestige: {
    kind: "ots_prestige",
    fov: 42,
    pos: [-1.1, 1.75, 2.2],
    target: [0.25, 1.6, -1.5],
    focusDistanceM: 3.4,
    bokehScale: 3.6,
  },
  hand_insert: {
    kind: "hand_insert",
    fov: 35,
    pos: [0.45, 1.12, 1.05],
    target: [0.0, 1.0, 0.0],
    focusDistanceM: 1.05,
    bokehScale: 4.6,
  },
  logo_push_fade: {
    kind: "logo_push_fade",
    fov: 44,
    pos: [0.0, 2.2, 4.2],
    target: [0.0, 0.1, 0.0],
    focusDistanceM: 4.4,
    bokehScale: 2.2,
  },
  establishing_wide: {
    kind: "establishing_wide",
    fov: 52,
    pos: [0.0, 3.6, 8.8],
    target: [0.0, 1.4, -1.5],
    focusDistanceM: 10.0,
    bokehScale: 0.0,
  },
};

import * as THREE from "three";
import {
  BloomEffect,
  BrightnessContrastEffect,
  DepthOfFieldEffect,
  EffectComposer,
  EffectPass,
  HueSaturationEffect,
  NoiseEffect,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
  BlendFunction,
} from "postprocessing";
import { N8AOPostPass } from "n8ao";

export type ColorWorldId =
  | "warm_gold_arena"
  | "cold_blue_night"
  | "grey_blue_rain"
  | "pink_neon_diner"
  | "purple_orange_dusk"
  | "red_neon_cage";

export type ColorWorldSpec = {
  background: string;
  fogColor: string;
  fogDensity: number;
  exposure: number;
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;
  bloomIntensity: number;
  bloomThreshold: number;
  vignetteDarkness: number;
  grainOpacity: number;
  keyColor: string;
  rimColor: string;
};

export const COLOR_WORLDS: Record<ColorWorldId, ColorWorldSpec> = {
  warm_gold_arena: {
    background: "#2d2014",
    fogColor: "#382818",
    fogDensity: 0.028,
    exposure: 1.24,
    brightness: 0.02,
    contrast: 0.12,
    saturation: 0.18,
    hue: 0.0,
    bloomIntensity: 0.56,
    bloomThreshold: 0.95,
    vignetteDarkness: 0.42,
    grainOpacity: 0.04,
    keyColor: "#ffe4ad",
    rimColor: "#ffbe68",
  },
  cold_blue_night: {
    background: "#0b1426",
    fogColor: "#101e36",
    fogDensity: 0.035,
    exposure: 0.96,
    brightness: -0.04,
    contrast: 0.16,
    saturation: 0.08,
    hue: 0.0,
    bloomIntensity: 0.55,
    bloomThreshold: 1.0,
    vignetteDarkness: 0.56,
    grainOpacity: 0.055,
    keyColor: "#ffdca8",
    rimColor: "#6da8ff",
  },
  grey_blue_rain: {
    background: "#202b36",
    fogColor: "#2c3845",
    fogDensity: 0.04,
    exposure: 0.95,
    brightness: -0.03,
    contrast: 0.12,
    saturation: -0.14,
    hue: 0.0,
    bloomIntensity: 0.38,
    bloomThreshold: 1.15,
    vignetteDarkness: 0.44,
    grainOpacity: 0.05,
    keyColor: "#a8c4df",
    rimColor: "#ffd4a3",
  },
  pink_neon_diner: {
    background: "#1a0d1b",
    fogColor: "#28132a",
    fogDensity: 0.028,
    exposure: 1.0,
    brightness: -0.02,
    contrast: 0.16,
    saturation: 0.22,
    hue: 0.0,
    bloomIntensity: 0.62,
    bloomThreshold: 0.96,
    vignetteDarkness: 0.46,
    grainOpacity: 0.045,
    keyColor: "#ff86c8",
    rimColor: "#6cf0ff",
  },
  purple_orange_dusk: {
    background: "#261830",
    fogColor: "#38223d",
    fogDensity: 0.026,
    exposure: 1.0,
    brightness: -0.02,
    contrast: 0.15,
    saturation: 0.18,
    hue: 0.0,
    bloomIntensity: 0.52,
    bloomThreshold: 1.05,
    vignetteDarkness: 0.46,
    grainOpacity: 0.04,
    keyColor: "#ff9b54",
    rimColor: "#a87dff",
  },
  red_neon_cage: {
    background: "#1a080a",
    fogColor: "#2b0c10",
    fogDensity: 0.036,
    exposure: 0.98,
    brightness: -0.03,
    contrast: 0.2,
    saturation: 0.22,
    hue: 0.0,
    bloomIntensity: 0.66,
    bloomThreshold: 0.95,
    vignetteDarkness: 0.6,
    grainOpacity: 0.06,
    keyColor: "#ff4848",
    rimColor: "#2ce6e6",
  },
};

export type PrestigeLookHandle = {
  composer: EffectComposer;
  dof: DepthOfFieldEffect;
  bloom: BloomEffect;
  setFocusDistance: (distanceM: number) => void;
  rackFocus: (t: number, tStart: number, tEnd: number, distA: number, distB: number) => void;
  render: () => void;
  dispose: () => void;
};

export function createPrestigeLookPass(opts: {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  width: number;
  height: number;
  world: ColorWorldId;
  enableAO?: boolean;
  enableLens?: boolean;
  enableGrade?: boolean;
  focusDistanceM?: number;
  bokehScale?: number;
}): PrestigeLookHandle {
  const spec = COLOR_WORLDS[opts.world];
  opts.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  opts.renderer.toneMappingExposure = spec.exposure;

  const composer = new EffectComposer(opts.renderer, {
    frameBufferType: THREE.HalfFloatType,
  });
  composer.setSize(opts.width, opts.height, false);

  const renderPass = new RenderPass(opts.scene, opts.camera);
  composer.addPass(renderPass);

  if (opts.enableAO !== false) {
    const n8ao = new N8AOPostPass(opts.scene, opts.camera, opts.width, opts.height);
    n8ao.configuration.aoRadius = 1.15;
    n8ao.configuration.distanceFalloff = 0.85;
    n8ao.configuration.intensity = 1.9;
    n8ao.configuration.gammaCorrection = false;
    composer.addPass(n8ao);
  }

  const dof = new DepthOfFieldEffect(opts.camera, {
    worldFocusDistance: opts.focusDistanceM ?? 2.6,
    worldFocusRange: 0.9,
    bokehScale: opts.enableLens ? (opts.bokehScale ?? 4.2) : 0.0,
    resolutionScale: 0.5,
  });

  const bloom = new BloomEffect({
    mipmapBlur: true,
    luminanceThreshold: spec.bloomThreshold,
    intensity: opts.enableGrade ? spec.bloomIntensity : 0.0,
  });

  const bc = new BrightnessContrastEffect({
    brightness: opts.enableGrade ? spec.brightness : 0.0,
    contrast: opts.enableGrade ? spec.contrast : 0.0,
  });

  const vignette = new VignetteEffect({
    offset: 0.34,
    darkness: opts.enableGrade ? spec.vignetteDarkness : 0.0,
  });

  void BlendFunction; void HueSaturationEffect; void NoiseEffect;
  const tone = new ToneMappingEffect({
    mode: ToneMappingMode.ACES_FILMIC,
  });

  // Order matters in postprocessing v6: ToneMapping before BrightnessContrast/Vignette
  // prevents negative/NaN channel clamping on bright crimson PBR reds.
  // Random NoiseEffect omitted to preserve bit-for-bit SHA-256 determinism.
  const effects = opts.enableLens
    ? [dof, bloom, tone, bc, vignette]
    : [bloom, tone, bc, vignette];
  composer.addPass(new EffectPass(opts.camera, ...effects));

  const setFocusDistance = (distanceM: number) => {
    const coc = dof.circleOfConfusionMaterial as unknown as { worldFocusDistance?: number };
    if (coc && "worldFocusDistance" in coc) {
      coc.worldFocusDistance = Math.max(0.2, distanceM);
    }
  };

  const rackFocus = (t: number, tStart: number, tEnd: number, distA: number, distB: number) => {
    const u = THREE.MathUtils.clamp((t - tStart) / Math.max(0.001, tEnd - tStart), 0, 1);
    const s = u * u * (3 - 2 * u);
    setFocusDistance(THREE.MathUtils.lerp(distA, distB, s));
  };

  return {
    composer,
    dof,
    bloom,
    setFocusDistance,
    rackFocus,
    render: () => composer.render(),
    dispose: () => composer.dispose(),
  };
}

import * as THREE from "three";

export type PathtraceConfig = {
  enabled: boolean;
  frameBudgetMs: number;
  minHoldSeconds: number;
  samples: number;
};

export const DEFAULT_PATHTRACE_CONFIG: PathtraceConfig = {
  enabled: false,
  frameBudgetMs: 8000,
  minHoldSeconds: 2.0,
  samples: 24,
};

/**
 * Opt-in wrapper for hero-shot path tracing using three-gpu-pathtracer.
 * Automatically falls back to the raster look pass when disabled, when the
 * shot hold is shorter than minHoldSeconds, or when frame time exceeds frameBudgetMs.
 */
export async function tryRenderPathtracedHeroFrame(opts: {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  holdSeconds: number;
  config?: Partial<PathtraceConfig>;
  fallbackRender: () => void;
}): Promise<{ usedPathtracer: boolean; elapsedMs: number; reason: string }> {
  const cfg = { ...DEFAULT_PATHTRACE_CONFIG, ...opts.config };
  if (!cfg.enabled) {
    opts.fallbackRender();
    return { usedPathtracer: false, elapsedMs: 0, reason: "disabled_in_config" };
  }
  if (opts.holdSeconds < cfg.minHoldSeconds) {
    opts.fallbackRender();
    return { usedPathtracer: false, elapsedMs: 0, reason: "hold_shorter_than_threshold" };
  }

  const t0 = performance.now();
  try {
    const mod = await import("three-gpu-pathtracer");
    const pt = new mod.WebGLPathTracer(opts.renderer);
    pt.setScene(opts.scene, opts.camera);
    pt.renderSample();
    for (let i = 1; i < cfg.samples; i++) {
      if (performance.now() - t0 > cfg.frameBudgetMs) {
        opts.fallbackRender();
        return { usedPathtracer: false, elapsedMs: performance.now() - t0, reason: "exceeded_frame_budget_fallback" };
      }
      pt.renderSample();
    }
    return { usedPathtracer: true, elapsedMs: performance.now() - t0, reason: "ok" };
  } catch (err) {
    opts.fallbackRender();
    return {
      usedPathtracer: false,
      elapsedMs: performance.now() - t0,
      reason: `pathtracer_unavailable: ${String(err)}`,
    };
  }
}

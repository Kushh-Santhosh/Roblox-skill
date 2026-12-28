declare module "n8ao" {
  import type * as THREE from "three";
  import { Pass } from "postprocessing";
  export class N8AOPostPass extends Pass {
    configuration: {
      aoRadius: number;
      distanceFalloff: number;
      intensity: number;
      gammaCorrection: boolean;
    };
    constructor(scene: THREE.Scene, camera: THREE.Camera, width: number, height: number);
  }
}

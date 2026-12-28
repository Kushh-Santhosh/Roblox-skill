import React from "react";
import { Series } from "remotion";
import { Phase6DSceneAssemblyVisualQADemo } from "./Phase6DSceneAssemblyVisualQADemo";

/**
 * Multi-scene 9:16 Showcase Reel demonstrating the upgraded Storoblox AI Engine
 * (Phases 1–6D): Phase 6B story interpretation -> Phase 6C procedural/PBR asset
 * manifests -> Phase 6D deterministic scene assembly -> Phase 5 cinematic camera
 * directing & 180-degree continuity -> Phase 4 R15 acting, facial animation & Phase 6A playback.
 */
export const EngineUpgradeShowcaseDemo: React.FC = () => {
  return (
    <Series>
      <Series.Sequence durationInFrames={186}>
        <Phase6DSceneAssemblyVisualQADemo
          scenario="abandoned_classroom"
          showcaseOverlay={{
            chapterBadge: "01 · MIDNIGHT ABANDONED SCHOOL",
            techSubtitle: "Phase 6C Blender/PBR Assets · Volumetrics · Head Tracking",
            captions: [
              { start: 0.0, end: 2.8, text: "At midnight, Milo crept into the classroom." },
              { start: 2.8, end: 4.4, text: "A mysterious leather notebook waited on the desk." },
              { start: 4.4, end: 6.2, text: "Who left this notebook here?" },
            ],
          }}
        />
      </Series.Sequence>
      <Series.Sequence durationInFrames={91}>
        <Phase6DSceneAssemblyVisualQADemo
          scenario="clubhouse_multi"
          showcaseOverlay={{
            chapterBadge: "02 · CLUBHOUSE ENSEMBLE",
            techSubtitle: "3-Actor Spatial Staging · OTS/Two-Shot Directing · Bench Prop",
            captions: [
              { start: 0.0, end: 1.4, text: "Look under the clubhouse bench!" },
              { start: 1.4, end: 3.1, text: "The journal has his name on it." },
            ],
          }}
        />
      </Series.Sequence>
      <Series.Sequence durationInFrames={159}>
        <Phase6DSceneAssemblyVisualQADemo
          scenario="outdoor_courtyard"
          showcaseOverlay={{
            chapterBadge: "03 · SUNSET COURTYARD REUNION",
            techSubtitle: "Sunset Clouds HDR · Outdoor Set · Approach & Emotion",
            captions: [
              { start: 0.0, end: 2.2, text: "Golden sunset spilled across the courtyard." },
              { start: 2.2, end: 4.3, text: "I brought the notebook outside for you." },
              { start: 4.3, end: 5.5, text: "Now we know the truth." },
            ],
          }}
        />
      </Series.Sequence>
    </Series>
  );
};

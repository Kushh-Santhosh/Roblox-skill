import * as THREE from "three";
import { createEmotionController } from "../src/animation/emotions";
import {
  FACIAL_EXPRESSION_PROFILES,
  createEyeController,
  createFacialController,
  createLipSyncTimeline,
  wordToVisemeSequence,
  type FacialExpressionName,
} from "../src/animation/facial";

async function runTests() {
  // 1. Word-to-Viseme Phoneme Breakdown check
  const mamaSeq = wordToVisemeSequence("mama");
  const fiveSeq = wordToVisemeSequence("five");
  const thinkSeq = wordToVisemeSequence("think");
  const whoaSeq = wordToVisemeSequence("whoa");
  if (
    !mamaSeq.includes("mbp") ||
    !mamaSeq.includes("aa") ||
    !fiveSeq.includes("fv") ||
    !thinkSeq.includes("th") ||
    !whoaSeq.includes("oh")
  ) {
    throw new Error(`Phoneme breakdown mismatch: ${JSON.stringify({ mamaSeq, fiveSeq, thinkSeq, whoaSeq })}`);
  }
  console.log("[1. Phoneme Visemes]", { mamaSeq, fiveSeq, thinkSeq, whoaSeq });

  // 2. Co-articulated Lip-Sync Timeline & Silent Rest check
  const lip = createLipSyncTimeline().addSentence("Mama open free door!", 0.5, 2.5);
  const sSilent = lip.evaluate(0.1);
  const sSpeak = lip.evaluate(1.0);
  const sEnd = lip.evaluate(2.8);
  if (sSilent.speaking || sSilent.mouthShape.openness > 0.01 || !sSpeak.speaking || sSpeak.speechActivity <= 0 || sEnd.speaking) {
    throw new Error("Lip-sync envelope failed");
  }
  console.log("[2. LipSync Co-articulation]", {
    silentOpen: sSilent.mouthShape.openness,
    midWord: sSpeak.activeWord?.word,
    midViseme: sSpeak.viseme,
    midOpen: +sSpeak.mouthShape.openness.toFixed(3),
  });

  // 3. Eye Target Tracking (+X vs -X, +Y vs -Y) & Natural Double Blink
  const eyes = createEyeController()
    .setAutoBlink({ enabled: false })
    .setSaccadeAmplitude(0)
    .lookAtWorld([2.0, 1.95, 2.0], 0.0, 1.0) // actor left (+X)
    .lookAtWorld([-2.0, 1.95, 2.0], 1.0, 2.0) // actor right (-X)
    .scheduleBlink({ at: 0.50, duration: 0.32, double: true });

  const eLeft = eyes.evaluate(0.25, { actorPos: [0, 0, 0], actorYaw: 0 });
  const eRight = eyes.evaluate(1.25, { actorPos: [0, 0, 0], actorYaw: 0 });
  const bPeak1 = eyes.evaluateBlink(0.50 + 0.32 * 0.14);
  const bMidGap = eyes.evaluateBlink(0.50 + 0.32 * 0.47);
  const bPeak2 = eyes.evaluateBlink(0.50 + 0.32 * 0.66);
  const bDone = eyes.evaluateBlink(1.20);

  if (eLeft.lookX <= 0.4 || eRight.lookX >= -0.4 || bPeak1 < 0.7 || bMidGap > 0.1 || bPeak2 < 0.7 || bDone > 0.01) {
    throw new Error(
      `Eye tracking / double blink failed: ${JSON.stringify({ eLeft, eRight, bPeak1, bMidGap, bPeak2, bDone })}`,
    );
  }
  console.log("[3. Eye Tracking & Double Blink]", {
    lookLeftX: +eLeft.lookX.toFixed(3),
    lookRightX: +eRight.lookX.toFixed(3),
    doubleBlink: [+bPeak1.toFixed(2), +bMidGap.toFixed(2), +bPeak2.toFixed(2)],
  });

  // 4. Unified FacialController + EmotionController Sync + Timestamp Order Determinism
  const emoCtl = createEmotionController()
    .addEmotion({ emotion: "happy", intensity: 0.9, start: 0.0, fadeDuration: 0.2 })
    .addEmotion({ emotion: "sad", intensity: 0.95, start: 3.0, fadeDuration: 0.3 });

  const facial = createFacialController({ speakerId: "noah", eyeStyle: "cinema_brown", blinkSeed: 0.4 })
    .syncWithEmotionController(emoCtl)
    .addExpression({ expression: "smiling", intensity: 0.9, start: 0.0, fadeDuration: 0.2 })
    .addExpression({ expression: "laughing", intensity: 1.0, start: 1.5, fadeDuration: 0.2 })
    .addExpression({ expression: "crying", intensity: 1.0, start: 3.0, fadeDuration: 0.25 })
    .addExpression({ expression: "surprise", intensity: 1.0, start: 4.5, fadeDuration: 0.18 })
    .addExpression({ expression: "fear", intensity: 1.0, start: 6.0, fadeDuration: 0.22 });

  facial.lipSync.addSentence("Hello! I am so surprised!", 0.2, 5.2);
  facial.eyes.lookAtWorld([1.5, 1.5, 2.0], 0.0, 7.0);

  const times: number[] = [];
  for (let t = 0; t <= 7.0; t += 0.05) times.push(+t.toFixed(2));
  const fwd = new Map<number, ReturnType<typeof facial.evaluate>>();
  for (const t of times) fwd.set(t, facial.evaluate(t));

  let maxDiff = 0;
  const checkMatch = (t: number) => {
    const a = fwd.get(t)!;
    const b = facial.evaluate(t);
    maxDiff = Math.max(
      maxDiff,
      Math.abs(a.mouthShape.openness - b.mouthShape.openness),
      Math.abs((a.cinema.lookX ?? 0) - (b.cinema.lookX ?? 0)),
      Math.abs((a.cinema.squintLevel ?? 0) - (b.cinema.squintLevel ?? 0)),
      Math.abs(a.blinkAmount - b.blinkAmount),
    );
  };
  for (let i = times.length - 1; i >= 0; i--) checkMatch(times[i]);
  for (const t of [...times].sort((a, b) => Math.sin(a * 73.1) - Math.sin(b * 73.1))) checkMatch(t);
  if (maxDiff > 1e-6) throw new Error(`Facial determinism failed: ${maxDiff}`);

  // Verify key signature expressions: laughing squint, crying tears, fear sweat + shrunk pupil
  const evLaugh = facial.evaluate(2.1);
  const evCry = facial.evaluate(3.6);
  const evFear = facial.evaluate(6.5);
  const requiredExps: FacialExpressionName[] = ["smiling", "laughing", "crying", "surprise", "fear"];
  for (const r of requiredExps) {
    if (!FACIAL_EXPRESSION_PROFILES[r]) throw new Error(`Missing facial profile ${r}`);
  }
  if ((evLaugh.cinema.squintLevel ?? 0) < 0.6 || !evCry.forceTears || !evFear.sweat || (evFear.cinema.pupilScale ?? 1) > 0.8) {
    throw new Error("Signature facial features failed check");
  }

  console.log("[4. Determinism & Expression Signatures]", {
    maxDiff,
    laughSquint: evLaugh.cinema.squintLevel,
    cryingTears: evCry.forceTears,
    fearSweat: evFear.sweat,
    fearPupilScale: evFear.cinema.pupilScale,
  });
  console.log("ALL_PHASE4E_FACIAL_TESTS_OK");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});

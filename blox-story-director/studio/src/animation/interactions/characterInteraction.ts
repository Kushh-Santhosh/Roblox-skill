import * as THREE from "three";
import {
  createArmsCrossedAction,
  createBeckonAction,
  createFlinchAction,
  createHandsOnHipsAction,
  createHandshakeAction,
  createHugAction,
  createNodAction,
  createPointAction,
  createPushAction,
  createReachAction,
  createStartleAction,
  createTalkHandsAction,
  createWaveAction,
} from "../actions";
import type { WorldVec3 } from "../actions/actionTypes";
import { MASK_UPPER_BODY } from "../core/poseTypes";
import { createDynamicLookAtAction, resolveActorHeadWorldPos } from "./lookAtTarget";
import type {
  ApproachAndReactInstruction,
  ArgueAndFlinchInstruction,
  ComfortHugInstruction,
  FallAndConcernInstruction,
  HandshakeInstruction,
  InteractionParticipant,
  PointAndLookInstruction,
  TalkAndListenInstruction,
} from "./interactionTimeline";

/**
 * Deterministic Phase 4F Multi-Character Interaction Coordinator:
 * Compiles high-level storytelling beats (`talkAndListen`, `pointAndLook`, `approachAndReact`,
 * `comfortHug`, `argueAndFlinch`, `fallAndConcern`, `handshake`) into synchronized Phase 4A–4E timelines
 * across all participating actors while keeping animation & physics evaluation completely stateless.
 */
export class CharacterInteractionCoordinator {
  private readonly actors = new Map<string, InteractionParticipant>();
  private clipSeq = 0;

  registerActor(actor: InteractionParticipant): this {
    this.actors.set(actor.id, actor);
    return this;
  }

  getActor(id: string): InteractionParticipant {
    const found = this.actors.get(id);
    if (!found) {
      throw new Error(`InteractionCoordinator: unknown actor "${id}"`);
    }
    return found;
  }

  private nextId(prefix: string): string {
    return `${prefix}_${this.clipSeq++}`;
  }

  private headResolver(targetId: string): (t: number) => WorldVec3 | null {
    return (t: number) => {
      const target = this.actors.get(targetId);
      if (!target) return null;
      const sample = target.getSample ? target.getSample(t) : null;
      return resolveActorHeadWorldPos(sample, target.rig);
    };
  }

  /** Evaluates & applies body + facial animations deterministically for every registered actor at `t`. */
  updateAllFaces(t: number) {
    for (const actor of this.actors.values()) {
      if (!actor.facialCtl) continue;
      const sample = actor.getSample ? actor.getSample(t) : undefined;
      actor.facialCtl.applyToFaceRig(
        null, // note: scenes with `BlenderHDFaceRig` pass it via helper below or call `applyActorFace(id, faceRig, t)`
        t,
        { rig: actor.rig, physicsSample: sample ?? undefined },
      );
      void actor;
    }
  }

  /**
   * 1. One character talks animatedly while maintaining eye/head focus; partner listens attentively
   * with optional posture (`neutral | arms_crossed | hands_on_hips`), eye tracking, and periodic nods.
   */
  scheduleTalkAndListen(spec: TalkAndListenInstruction): this {
    const speaker = this.getActor(spec.speakerId);
    const listener = this.getActor(spec.listenerId);
    const baseId = spec.id ?? this.nextId("talkListen");
    const { start, duration } = spec;
    const end = start + duration;

    speaker.animCtl.addAction(
      createTalkHandsAction({
        id: `${baseId}_speak`,
        start,
        duration,
        fadeIn: 0.22,
        fadeOut: 0.22,
        style: spec.talkStyle ?? "explaining",
        layer: 2,
        priority: 2,
      }),
    );
    speaker.animCtl.addAction(
      createDynamicLookAtAction({
        id: `${baseId}_speak_look`,
        start,
        duration,
        layer: 3,
        priority: 2,
        blendMode: "override",
        torsoFollow: 0.16,
        getTargetWorld: this.headResolver(listener.id),
      }),
    );
    if (spec.speakerEmotion && speaker.emotionCtl) {
      speaker.emotionCtl.addEmotion({ emotion: spec.speakerEmotion, intensity: 0.85, start, fadeDuration: 0.28 });
    }
    if (speaker.facialCtl) {
      speaker.facialCtl.addExpression({
        expression: spec.speakerFace ?? "smiling",
        intensity: 0.82,
        start,
        fadeDuration: 0.22,
      });
      if (spec.dialogue) {
        speaker.facialCtl.lipSync.addSentence(spec.dialogue, start + 0.08, end - 0.12);
      }
      speaker.facialCtl.eyes.lookAtDynamic(this.headResolver(listener.id), start, end, 0.92);
    }

    // Listener posture & attentive eye/head focus + nod mid-beat
    if (spec.listenerPosture === "arms_crossed") {
      listener.animCtl.addAction(
        createArmsCrossedAction({ id: `${baseId}_listen_posture`, start, duration, layer: 2, priority: 1 }),
      );
    } else if (spec.listenerPosture === "hands_on_hips") {
      listener.animCtl.addAction(
        createHandsOnHipsAction({ id: `${baseId}_listen_posture`, start, duration, layer: 2, priority: 1 }),
      );
    }
    listener.animCtl.addAction(
      createDynamicLookAtAction({
        id: `${baseId}_listen_look`,
        start,
        duration,
        layer: 2,
        priority: 2,
        blendMode: "override",
        torsoFollow: 0.22,
        getTargetWorld: this.headResolver(speaker.id),
      }),
    );
    if (spec.listenerNods ?? true) {
      const nodStart = start + Math.min(duration * 0.48, 0.65);
      const nodDur = Math.min(0.85, Math.max(0.45, duration * 0.36));
      listener.animCtl.addAction(
        createNodAction({
          id: `${baseId}_listen_nod`,
          start: nodStart,
          duration: nodDur,
          nods: 2,
          layer: 3,
          priority: 3,
        }),
      );
    }
    if (spec.listenerEmotion && listener.emotionCtl) {
      listener.emotionCtl.addEmotion({ emotion: spec.listenerEmotion, intensity: 0.78, start, fadeDuration: 0.30 });
    }
    if (listener.facialCtl) {
      listener.facialCtl.addExpression({
        expression: spec.listenerFace ?? "neutral",
        intensity: 0.80,
        start,
        fadeDuration: 0.22,
      });
      listener.facialCtl.eyes.lookAtDynamic(this.headResolver(speaker.id), start, end, 0.92);
    }

    return this;
  }

  /**
   * 2. Pointer directs arm, head & eye gaze toward `targetWorld` (or direction);
   * observer glances briefly at pointer then turns head, torso & eyes straight onto the pointed location!
   */
  schedulePointAndLook(spec: PointAndLookInstruction): this {
    const pointer = this.getActor(spec.pointerId);
    const observer = this.getActor(spec.observerId);
    const baseId = spec.id ?? this.nextId("pointLook");
    const { start, duration } = spec;
    const end = start + duration;
    const delay = THREE.MathUtils.clamp(spec.observerReactionDelay ?? 0.26, 0.05, duration * 0.5);

    pointer.animCtl.addAction(
      createPointAction({
        id: `${baseId}_point`,
        start,
        duration,
        fadeIn: 0.20,
        fadeOut: 0.22,
        direction: spec.direction,
        targetWorld: spec.targetWorld,
        layer: 2,
        priority: 3,
      }),
    );

    const resolveTarget = (): WorldVec3 => {
      if (spec.targetWorld) return spec.targetWorld;
      const sample = pointer.getSample ? pointer.getSample(start) : null;
      const px = sample ? sample.pos[0] : pointer.rig.root.position.x;
      const py = (sample ? sample.pos[1] : pointer.rig.root.position.y) + 1.4;
      const pz = sample ? sample.pos[2] : pointer.rig.root.position.z;
      const yaw = sample ? sample.yaw : pointer.rig.root.rotation.y;
      const dx = spec.direction === "left" ? 2.4 : spec.direction === "right" ? -2.4 : 0;
      const dz = spec.direction === "left" || spec.direction === "right" ? 0.8 : 2.6;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      return [px + dx * c + dz * s, py + (spec.direction === "up" ? 1.5 : 0), pz - dx * s + dz * c];
    };

    const resolvedPt = resolveTarget();

    if (pointer.facialCtl) {
      if (spec.dialogue) {
        pointer.facialCtl.lipSync.addSentence(spec.dialogue, start + 0.05, end - 0.10);
      }
      pointer.facialCtl.eyes.lookAtWorld(resolvedPt, start, end, 0.95);
    }

    // Observer turns head + eyes cleanly onto the pointed world spot after reaction delay
    const lookStart = start + delay;
    const lookDur = Math.max(0.3, duration - delay);
    observer.animCtl.addAction(
      createDynamicLookAtAction({
        id: `${baseId}_obs_look`,
        start: lookStart,
        duration: lookDur,
        fadeIn: 0.22,
        fadeOut: 0.22,
        torsoFollow: 0.34,
        layer: 2,
        priority: 3,
        getTargetWorld: () => resolvedPt,
      }),
    );
    if (spec.observerEmotion && observer.emotionCtl) {
      observer.emotionCtl.addEmotion({ emotion: spec.observerEmotion, intensity: 0.85, start: lookStart, fadeDuration: 0.24 });
    }
    if (observer.facialCtl) {
      observer.facialCtl.addExpression({
        expression: spec.observerFace ?? "surprise",
        intensity: 0.85,
        start: lookStart,
        fadeDuration: 0.20,
      });
      observer.facialCtl.eyes.lookAtWorld(resolvedPt, lookStart, end, 0.98);
    }

    return this;
  }

  /**
   * 3. Coordinates one actor approaching while the recipient tracks their live path
   * and triggers a proximity- or time-based greeting/startle reaction + dialogue.
   */
  scheduleApproachAndReact(spec: ApproachAndReactInstruction): this {
    const approacher = this.getActor(spec.approacherId);
    const reactor = this.getActor(spec.reactorId);
    const baseId = spec.id ?? this.nextId("approachReact");
    const { start, duration } = spec;
    const end = start + duration;

    // Auto-detect proximity entry timestamp from deterministic physics tracks when `reactAt` omitted
    let reactAt = spec.reactAt;
    if (reactAt === undefined && approacher.getSample && reactor.getSample) {
      const thresh = spec.triggerDistanceM ?? 2.35;
      for (let t = start; t <= end; t += 1 / 30) {
        const sa = approacher.getSample(t);
        const sr = reactor.getSample(t);
        if (sa && sr) {
          const d = Math.hypot(sa.pos[0] - sr.pos[0], sa.pos[2] - sr.pos[2]);
          if (d <= thresh) {
            reactAt = t;
            break;
          }
        }
      }
    }
    reactAt = reactAt ?? start + duration * 0.45;
    const reactDur = Math.max(0.55, end - reactAt);

    // Approacher looks cleanly at reactor & greets if wave
    approacher.animCtl.addAction(
      createDynamicLookAtAction({
        id: `${baseId}_app_look`,
        start,
        duration,
        torsoFollow: 0.14,
        layer: 3,
        priority: 2,
        getTargetWorld: this.headResolver(reactor.id),
      }),
    );
    if (approacher.facialCtl) {
      approacher.facialCtl.eyes.lookAtDynamic(this.headResolver(reactor.id), start, end, 0.90);
      if (spec.approacherDialogue) {
        approacher.facialCtl.lipSync.addSentence(spec.approacherDialogue, reactAt, end - 0.1);
      }
    }

    // Reactor tracks incoming approacher cleanly with eyes + head
    reactor.animCtl.addAction(
      createDynamicLookAtAction({
        id: `${baseId}_rx_look`,
        start,
        duration,
        torsoFollow: 0.25,
        layer: 2,
        priority: 2,
        getTargetWorld: this.headResolver(approacher.id),
      }),
    );
    if (reactor.facialCtl) {
      reactor.facialCtl.eyes.lookAtDynamic(this.headResolver(approacher.id), start, end, 0.95);
    }

    const rType = spec.reactionType ?? "happy_wave";
    if (rType === "happy_wave") {
      reactor.animCtl.addAction(
        createWaveAction({ id: `${baseId}_rx_wave`, start: reactAt, duration: reactDur, style: "friendly", side: "right", layer: 2, priority: 3 }),
      );
      approacher.animCtl.addAction(
        createWaveAction({ id: `${baseId}_app_wave`, start: reactAt, duration: reactDur, style: "subtle", side: "right", layer: 2, priority: 2 }),
      );
    } else if (rType === "startle") {
      reactor.animCtl.addAction(
        createStartleAction({ id: `${baseId}_rx_startle`, start: reactAt, duration: Math.min(1.0, reactDur), layer: 2, priority: 3 }),
      );
    } else if (rType === "flinch") {
      reactor.animCtl.addAction(
        createFlinchAction({ id: `${baseId}_rx_flinch`, start: reactAt, duration: Math.min(0.95, reactDur), layer: 2, priority: 3 }),
      );
    }

    if (spec.reactorEmotion && reactor.emotionCtl) {
      reactor.emotionCtl.addEmotion({ emotion: spec.reactorEmotion, intensity: 0.88, start: reactAt, fadeDuration: 0.26 });
    }
    if (reactor.facialCtl) {
      reactor.facialCtl.addExpression({
        expression: spec.reactorFace ?? (rType === "happy_wave" ? "smiling" : "surprise"),
        intensity: 0.90,
        start: reactAt,
        fadeDuration: 0.22,
      });
      if (spec.reactorDialogue) {
        reactor.facialCtl.lipSync.addSentence(spec.reactorDialogue, reactAt + 0.1, end - 0.08);
      }
    }

    return this;
  }

  /**
   * 4. Paired Hugging & Comforting beat with asymmetric giver/receiver wraps & synchronized emotion relief.
   */
  scheduleComfortHug(spec: ComfortHugInstruction): this {
    const comforter = this.getActor(spec.comforterId);
    const recipient = this.getActor(spec.recipientId);
    const baseId = spec.id ?? this.nextId("comfortHug");
    const { start, duration } = spec;
    const end = start + duration;

    comforter.animCtl.addAction(
      createHugAction({
        id: `${baseId}_give`,
        start,
        duration,
        fadeIn: 0.28,
        fadeOut: 0.28,
        role: "comfort",
        patSqueeze: true,
        layer: 2,
        priority: 3,
      }),
    );
    recipient.animCtl.addAction(
      createHugAction({
        id: `${baseId}_recv`,
        start,
        duration,
        fadeIn: 0.28,
        fadeOut: 0.28,
        role: "receiver",
        patSqueeze: false,
        layer: 2,
        priority: 3,
      }),
    );

    if (comforter.emotionCtl) {
      comforter.emotionCtl.addEmotion({
        emotion: spec.comforterEmotion ?? "happy",
        intensity: 0.72,
        start,
        fadeDuration: 0.35,
      });
    }
    if (recipient.emotionCtl) {
      if (spec.recipientEmotionBefore) {
        recipient.emotionCtl.addEmotion({
          emotion: spec.recipientEmotionBefore,
          intensity: 0.85,
          start: Math.max(0, start - 0.4),
          fadeDuration: 0.25,
        });
      }
      recipient.emotionCtl.addEmotion({
        emotion: spec.recipientEmotionDuring ?? "happy",
        intensity: 0.65,
        start: start + 0.35,
        fadeDuration: 0.45,
      });
    }

    if (comforter.facialCtl) {
      comforter.facialCtl.addExpression({ expression: "love", intensity: 0.88, start, fadeDuration: 0.30 });
      if (spec.comforterDialogue) {
        comforter.facialCtl.lipSync.addSentence(spec.comforterDialogue, start + 0.25, end - 0.15);
      }
    }
    if (recipient.facialCtl) {
      recipient.facialCtl.addExpression({ expression: "smiling", intensity: 0.85, start: start + 0.35, fadeDuration: 0.35 });
      if (spec.recipientDialogue) {
        recipient.facialCtl.lipSync.addSentence(spec.recipientDialogue, start + 0.55, end - 0.10);
      }
    }

    return this;
  }

  /**
   * 5. Heated Argument / Shouting & Synchronized Opponent Flinching:
   * Emphatic angry gesture & shouting lip-sync peak right as opponent recoils with fear/flinch.
   */
  scheduleArgueAndFlinch(spec: ArgueAndFlinchInstruction): this {
    const agg = this.getActor(spec.aggressorId);
    const tgt = this.getActor(spec.targetId);
    const baseId = spec.id ?? this.nextId("argueFlinch");
    const { start, duration } = spec;
    const end = start + duration;
    const flinchAt = spec.flinchAt ?? start + duration * 0.42;
    const flinchDur = Math.max(0.65, end - flinchAt);

    agg.animCtl.addAction(
      createTalkHandsAction({
        id: `${baseId}_shout`,
        start,
        duration,
        fadeIn: 0.18,
        fadeOut: 0.20,
        style: "emphatic",
        cadence: 1.35,
        layer: 2,
        priority: 2,
      }),
    );
    if (spec.usePush ?? true) {
      agg.animCtl.addAction(
        createPushAction({
          id: `${baseId}_push`,
          start: Math.max(start, flinchAt - 0.22),
          duration: Math.min(0.95, end - Math.max(start, flinchAt - 0.22)),
          intensity: 0.92,
          layer: 2,
          priority: 3,
        }),
      );
    }
    agg.animCtl.addAction(
      createDynamicLookAtAction({
        id: `${baseId}_agg_look`,
        start,
        duration,
        torsoFollow: 0.18,
        layer: 3,
        priority: 2,
        getTargetWorld: this.headResolver(tgt.id),
      }),
    );
    if (agg.emotionCtl) {
      agg.emotionCtl.addEmotion({ emotion: "angry", intensity: 1.0, start, fadeDuration: 0.22 });
    }
    if (agg.facialCtl) {
      agg.facialCtl.addExpression({ expression: "angry", intensity: 1.0, start, fadeDuration: 0.18 });
      agg.facialCtl.eyes.lookAtDynamic(this.headResolver(tgt.id), start, end, 0.96);
      if (spec.aggressorLine) {
        agg.facialCtl.lipSync.addSentence(spec.aggressorLine, start + 0.06, flinchAt + 0.35);
      }
    }

    // Target starts tense/nervous -> snaps into sharp Flinch/Startle when aggress reaches peak
    tgt.animCtl.addAction(
      createDynamicLookAtAction({
        id: `${baseId}_tgt_look`,
        start,
        duration,
        torsoFollow: 0.15,
        layer: 2,
        priority: 1,
        getTargetWorld: this.headResolver(agg.id),
      }),
    );
    tgt.animCtl.addAction(
      createFlinchAction({
        id: `${baseId}_flinch`,
        start: flinchAt,
        duration: flinchDur,
        fadeIn: 0.08,
        fadeOut: 0.26,
        from: "front",
        layer: 2,
        priority: 3,
      }),
    );
    if (tgt.emotionCtl) {
      tgt.emotionCtl.addEmotion({ emotion: "nervous", intensity: 0.85, start, fadeDuration: 0.22 });
      tgt.emotionCtl.addEmotion({ emotion: "scared", intensity: 1.0, start: flinchAt, fadeDuration: 0.16 });
    }
    if (tgt.facialCtl) {
      tgt.facialCtl.addExpression({ expression: "nervous", intensity: 0.85, start, fadeDuration: 0.18 });
      tgt.facialCtl.addExpression({ expression: "fear", intensity: 1.0, start: flinchAt, fadeDuration: 0.14 });
      tgt.facialCtl.eyes.lookAtDynamic(this.headResolver(agg.id), start, end, 0.94);
      if (spec.targetReplyLine) {
        tgt.facialCtl.lipSync.addSentence(spec.targetReplyLine, flinchAt + 0.20, end - 0.06);
      }
    }

    return this;
  }

  /**
   * 6. Coordinated Fall & Witness Concern:
   * Automatically scans physics state (`falling | ragdoll | stumbling`) when `fallAt` is omitted,
   * driving the helper's startled gasp, downward dynamic head & eye tracking onto the fallen actor,
   * concerned facial expression, and reaching/beckoning comfort gestures!
   */
  scheduleFallAndConcern(spec: FallAndConcernInstruction): this {
    const victim = this.getActor(spec.victimId);
    const helper = this.getActor(spec.helperId);
    const baseId = spec.id ?? this.nextId("fallConcern");
    const { start, duration } = spec;
    const end = start + duration;

    let fallAt = spec.fallAt;
    if (fallAt === undefined && victim.getSample) {
      for (let t = start; t <= end; t += 1 / 30) {
        const s = victim.getSample(t);
        if (s && (s.mode === "ragdoll" || s.state === "ragdoll" || s.state === "falling" || s.state === "stumbling")) {
          fallAt = t;
          break;
        }
      }
    }
    fallAt = fallAt ?? start + 0.20;
    const reactDur = Math.max(0.60, end - fallAt);

    // Helper reacts immediately with startled gasp -> tracks fallen victim downward -> reaches helping hand
    helper.animCtl.addAction(
      createStartleAction({
        id: `${baseId}_startle`,
        start: fallAt,
        duration: Math.min(0.85, reactDur * 0.45),
        layer: 2,
        priority: 2,
      }),
    );
    const reachStart = Math.min(end - 0.5, fallAt + 0.55);
    helper.animCtl.addAction(
      createReachAction({
        id: `${baseId}_help_reach`,
        start: reachStart,
        duration: Math.max(0.50, end - reachStart),
        pose: "low",
        side: "right",
        layer: 2,
        priority: 3,
      }),
    );
    helper.animCtl.addAction(
      createDynamicLookAtAction({
        id: `${baseId}_help_look`,
        start: fallAt,
        duration: reactDur,
        torsoFollow: 0.35,
        layer: 3,
        priority: 3,
        getTargetWorld: this.headResolver(victim.id),
      }),
    );

    if (helper.emotionCtl) {
      helper.emotionCtl.addEmotion({ emotion: "surprised", intensity: 0.92, start: fallAt, fadeDuration: 0.16 });
      helper.emotionCtl.addEmotion({ emotion: "scared", intensity: 0.85, start: fallAt + 0.45, fadeDuration: 0.25 });
    }
    if (helper.facialCtl) {
      helper.facialCtl.addExpression({ expression: "surprise", intensity: 0.95, start: fallAt, fadeDuration: 0.15 });
      helper.facialCtl.addExpression({ expression: "fear", intensity: 0.88, start: fallAt + 0.45, fadeDuration: 0.22 });
      helper.facialCtl.eyes.lookAtDynamic(this.headResolver(victim.id), fallAt, end, 0.98);
      if (spec.helperDialogue) {
        helper.facialCtl.lipSync.addSentence(spec.helperDialogue, fallAt + 0.18, end - 0.12);
      }
    }

    if (victim.emotionCtl) {
      victim.emotionCtl.addEmotion({ emotion: "scared", intensity: 0.95, start: fallAt, fadeDuration: 0.15 });
      victim.emotionCtl.addEmotion({ emotion: "sad", intensity: 0.82, start: Math.min(end - 0.4, fallAt + 1.1), fadeDuration: 0.35 });
    }
    if (victim.facialCtl) {
      victim.facialCtl.addExpression({ expression: "fear", intensity: 0.95, start: fallAt, fadeDuration: 0.15 });
      if (spec.victimDialogue) {
        victim.facialCtl.lipSync.addSentence(spec.victimDialogue, Math.min(end - 0.8, fallAt + 0.85), end - 0.08);
      }
    }

    void MASK_UPPER_BODY;
    void createBeckonAction;
    return this;
  }

  /** Bonus coordinated handshake beat between two characters (`synchronized arm clasp & eye contact`). */
  scheduleHandshake(spec: HandshakeInstruction): this {
    const a = this.getActor(spec.actorAId);
    const b = this.getActor(spec.actorBId);
    const baseId = spec.id ?? this.nextId("handshake");
    const { start, duration } = spec;
    const end = start + duration;

    a.animCtl.addAction(createHandshakeAction({ id: `${baseId}_a`, start, duration, layer: 2, priority: 3 }));
    b.animCtl.addAction(createHandshakeAction({ id: `${baseId}_b`, start, duration, layer: 2, priority: 3 }));

    if (a.facialCtl) {
      a.facialCtl.addExpression({ expression: "smiling", intensity: 0.88, start, fadeDuration: 0.22 });
      a.facialCtl.eyes.lookAtDynamic(this.headResolver(b.id), start, end, 0.92);
      if (spec.dialogueA) a.facialCtl.lipSync.addSentence(spec.dialogueA, start + 0.1, end - 0.15);
    }
    if (b.facialCtl) {
      b.facialCtl.addExpression({ expression: "smiling", intensity: 0.88, start, fadeDuration: 0.22 });
      b.facialCtl.eyes.lookAtDynamic(this.headResolver(a.id), start, end, 0.92);
      if (spec.dialogueB) b.facialCtl.lipSync.addSentence(spec.dialogueB, start + duration * 0.45, end - 0.08);
    }
    return this;
  }
}

export function createInteractionCoordinator(): CharacterInteractionCoordinator {
  return new CharacterInteractionCoordinator();
}

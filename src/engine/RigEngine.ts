import { RigLayer, RigProject, Vec2, WarpGrid3x3 } from "../types/rig";
import { createZeroWarp } from "./defaultZheroRig";

export interface LayerRuntimeState {
  layer: RigLayer;
  visible: boolean;
  opacity: number;
  effectiveZ: number;
  /** World-space translation in canvas pixels */
  tx: number;
  ty: number;
  /** Rotation in radians around pivot */
  rotation: number;
  scaleX: number;
  scaleY: number;
  /** Evaluated 3x3 warp grid (in normalized UV offsets) */
  warp: WarpGrid3x3;
  /** Physics lateral sway offset in pixels */
  physicsSwayX: number;
  physicsAngle: number;
  /** Continuous phase for fine hair mesh S-wave strand curvature */
  hairWavePhase: number;
  /** Resolved multiply & screen colors (0..1 RGB) */
  multiplyRgb: [number, number, number];
  screenRgb: [number, number, number];
  screenStrength: number;
  /** Real-time HSL color shift (degrees, 0..2, 0.5..1.5) */
  hueShift: number;
  saturation: number;
  brightness: number;
  /** Soft anime cheek blush rendered on head_base (0..1) */
  blushStrength: number;
  /** Normalized UV center of cheeks [leftU, rightU, cheekV] */
  blushCoords: [number, number, number];
}

interface PendulumState {
  value: number;
  velocity: number;
  lastInput: number;
}

interface SmoothedExpressionState {
  params: Record<string, number>;
  browAngle: number;
  eyeScaleY: number;
  blushStrength: number;
  happyEyes: number;
  mulRgb: [number, number, number];
  scrRgb: [number, number, number];
  scrStrength: number;
}

export function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (clean.length !== 6) return [1, 1, 1];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [Number.isFinite(r) ? r : 1, Number.isFinite(g) ? g : 1, Number.isFinite(b) ? b : 1];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerpGrid(a: WarpGrid3x3, b: WarpGrid3x3, t: number): WarpGrid3x3 {
  return a.map((pt, i) => ({
    x: lerp(pt.x, b[i].x, t),
    y: lerp(pt.y, b[i].y, t),
  })) as WarpGrid3x3;
}

/**
 * Evaluates a 3x3 keyform grid across normalized X (-1..1) and Y (-1..1)
 * using full 9-point bilinear interpolation (Techniques 04, 07, 08).
 */
export function evaluateKeyformWarp(layer: RigLayer, nx: number, ny: number): WarpGrid3x3 {
  const kf = layer.keyforms;
  const cx = Math.max(-1, Math.min(1, nx));
  const cy = Math.max(-1, Math.min(1, ny));

  const interpRow = (left: WarpGrid3x3, mid: WarpGrid3x3, right: WarpGrid3x3, x: number): WarpGrid3x3 => {
    if (x < 0) return lerpGrid(mid, left, -x);
    return lerpGrid(mid, right, x);
  };

  const midRow = interpRow(kf.left, kf.center, kf.right, cx);
  if (cy < 0) {
    const topRow = interpRow(kf.topLeft, kf.up, kf.topRight, cx);
    return lerpGrid(midRow, topRow, -cy);
  }
  const bottomRow = interpRow(kf.bottomLeft, kf.down, kf.bottomRight, cx);
  return lerpGrid(midRow, bottomRow, cy);
}

export class RigEngine {
  private pendulums = new Map<string, PendulumState>();
  private time = 0;
  private nextBlinkAt = 2.2;
  private blinkTimer = -1;
  private doubleBlinkPending = false;
  private manualBlinkTrigger = false;
  private nextEarTwitchAt = 3.2;
  private earTwitchTimer = -1;
  private earTwitchSide: -1 | 1 = 1;

  private exprState: SmoothedExpressionState = {
    params: {},
    browAngle: 0,
    eyeScaleY: 1,
    blushStrength: 0.08,
    happyEyes: 0,
    mulRgb: [1, 1, 1],
    scrRgb: [0, 0, 0],
    scrStrength: 0,
  };

  public autoBlinkEnabled = true;
  public autoBreathEnabled = true;
  public physicsEnabled = true;

  public triggerBlink(): void {
    this.manualBlinkTrigger = true;
  }

  public resetPhysics(): void {
    this.pendulums.clear();
  }

  public evaluate(
    project: RigProject,
    dtSeconds: number,
    externalInput: {
      pointerX?: number; // -1..1
      pointerY?: number; // -1..1
      trackingEnabled?: boolean;
      lipVolume?: number; // 0..1
      lipForm?: number; // -1..1
      lipSyncEnabled?: boolean;
      mouthScale?: number; // 0.4..1.5 user-adjustable mouth size for lip-sync
      modelYawDeg?: number; // -180..+180 future-ready 360 rotation angle
    }
  ): LayerRuntimeState[] {
    const dt = Math.min(0.05, Math.max(0.001, dtSeconds));
    this.time += dt;

    // 1. Smoothly interpolate active expression (Technique 15)
    const targetExpr =
      project.expressions.find((e) => e.id === project.activeExpressionId) || project.expressions[0];
    const easeT = 1 - Math.exp(-dt * 11.5);

    const targetMul = hexToRgb01(targetExpr?.globalMultiply ?? "#ffffff");
    const targetScr = hexToRgb01(targetExpr?.globalScreen ?? "#000000");

    this.exprState.browAngle = lerp(this.exprState.browAngle, targetExpr?.browAngle ?? 0, easeT);
    this.exprState.eyeScaleY = lerp(this.exprState.eyeScaleY, targetExpr?.eyeScaleY ?? 1, easeT);
    this.exprState.blushStrength = lerp(this.exprState.blushStrength, targetExpr?.blushStrength ?? 0, easeT);
    this.exprState.happyEyes = lerp(this.exprState.happyEyes, targetExpr?.happyEyes ?? 0, easeT);
    this.exprState.scrStrength = lerp(this.exprState.scrStrength, targetExpr?.globalScreenStrength ?? 0, easeT);
    for (let i = 0; i < 3; i++) {
      this.exprState.mulRgb[i] = lerp(this.exprState.mulRgb[i], targetMul[i], easeT);
      this.exprState.scrRgb[i] = lerp(this.exprState.scrRgb[i], targetScr[i], easeT);
    }

    // Collect & blend parameters smoothly
    const params: Record<string, number> = {};
    for (const p of project.parameters) {
      const targetOverride =
        targetExpr && p.id in targetExpr.paramOverrides
          ? targetExpr.paramOverrides[p.id] - p.defaultValue
          : 0;
      const prevDelta = this.exprState.params[p.id] ?? 0;
      const nextDelta = lerp(prevDelta, targetOverride, easeT);
      this.exprState.params[p.id] = nextDelta;
      params[p.id] = Math.max(p.min, Math.min(p.max, p.value + nextDelta));
    }

    // Apply model yaw rotation control (future-ready for full 360 turnarounds)
    const yawDeg = externalInput.modelYawDeg ?? 0;
    if (Math.abs(yawDeg) > 0.1) {
      const clampedHeadYaw = Math.max(-30, Math.min(30, yawDeg * 0.85));
      const clampedBodyYaw = Math.max(-15, Math.min(15, yawDeg * 0.45));
      params.ParamAngleX = Math.max(-30, Math.min(30, (params.ParamAngleX ?? 0) + clampedHeadYaw));
      params.ParamBodyAngleX = Math.max(-15, Math.min(15, (params.ParamBodyAngleX ?? 0) + clampedBodyYaw));
    }

    // Apply mouse/face tracking deltas if active
    if (externalInput.trackingEnabled) {
      const px = externalInput.pointerX ?? 0;
      const py = externalInput.pointerY ?? 0;
      params.ParamAngleX = Math.max(-30, Math.min(30, (params.ParamAngleX ?? 0) + px * 26));
      params.ParamAngleY = Math.max(-30, Math.min(30, (params.ParamAngleY ?? 0) + py * 20));
      params.ParamAngleZ = Math.max(-30, Math.min(30, (params.ParamAngleZ ?? 0) + px * 9));
      params.ParamEyeBallX = Math.max(-1, Math.min(1, (params.ParamEyeBallX ?? 0) + px * 0.9));
      params.ParamEyeBallY = Math.max(-1, Math.min(1, (params.ParamEyeBallY ?? 0) + py * 0.7));
      params.ParamBodyAngleX = Math.max(-15, Math.min(15, (params.ParamBodyAngleX ?? 0) + px * 6));
    }

    // Technique 13: Organic Asymmetric Blinking (fast snap close, soft hold, gentle ease-out open + double blink)
    let blinkFactor = 1; // 1 = open, 0 = closed
    if (this.manualBlinkTrigger) {
      this.blinkTimer = 0;
      this.doubleBlinkPending = false;
      this.manualBlinkTrigger = false;
    }
    if (this.autoBlinkEnabled && this.blinkTimer < 0 && this.time >= this.nextBlinkAt) {
      this.blinkTimer = 0;
      if (this.doubleBlinkPending) {
        this.doubleBlinkPending = false;
        this.nextBlinkAt = this.time + 2.8 + Math.random() * 3.6;
      } else if (Math.random() < 0.2) {
        // 20% natural double-blink
        this.doubleBlinkPending = true;
        this.nextBlinkAt = this.time + 0.34;
      } else {
        this.nextBlinkAt = this.time + 2.4 + Math.random() * 3.8;
      }
    }
    if (this.blinkTimer >= 0) {
      this.blinkTimer += dt;
      const closeDur = 0.065;
      const holdDur = 0.045;
      const openDur = 0.12;
      const totalDur = closeDur + holdDur + openDur;

      if (this.blinkTimer >= totalDur) {
        this.blinkTimer = -1;
        blinkFactor = 1;
      } else if (this.blinkTimer < closeDur) {
        const u = this.blinkTimer / closeDur;
        // Fast cubic close
        blinkFactor = 1 - u * u * u;
      } else if (this.blinkTimer < closeDur + holdDur) {
        blinkFactor = 0;
      } else {
        const u = (this.blinkTimer - closeDur - holdDur) / openDur;
        // Smooth ease-out open
        blinkFactor = 1 - Math.pow(1 - u, 3);
      }
    }

    // Cute organic Cat-Ear Twitch timer (triggers every 3..6s when cat ears are equipped!)
    let earTwitchAmt = 0;
    if (this.earTwitchTimer < 0 && this.time >= this.nextEarTwitchAt) {
      this.earTwitchTimer = 0;
      this.earTwitchSide = Math.random() < 0.5 ? -1 : 1;
      this.nextEarTwitchAt = this.time + 2.8 + Math.random() * 3.8;
    }
    if (this.earTwitchTimer >= 0) {
      this.earTwitchTimer += dt;
      const dur = 0.28;
      if (this.earTwitchTimer >= dur) {
        this.earTwitchTimer = -1;
      } else {
        // Quick double-flick twitch impulse
        const p = this.earTwitchTimer / dur;
        earTwitchAmt = Math.sin(p * Math.PI * 2.0) * (1 - p) * 1.15;
      }
    }

    // Effective eye openness combines manual sliders, organic blink, and happy-eyes expression
    const manualEyeOpen = Math.min(params.ParamEyeLOpen ?? 1, params.ParamEyeROpen ?? 1);
    const happyClose = 1 - this.exprState.happyEyes;
    const eyeOpen = Math.max(0, Math.min(1, manualEyeOpen * blinkFactor * happyClose));

    // Technique 14: Lip-Sync
    const mouthOpen = externalInput.lipSyncEnabled
      ? Math.max(params.ParamMouthOpenY ?? 0, externalInput.lipVolume ?? 0)
      : params.ParamMouthOpenY ?? 0;
    const mouthForm = externalInput.lipSyncEnabled
      ? externalInput.lipForm ?? params.ParamMouthForm ?? 0.4
      : params.ParamMouthForm ?? 0.4;

    // Auto-Breathing
    const breath = this.autoBreathEnabled
      ? 0.5 + 0.5 * Math.sin(this.time * 2.1)
      : params.ParamBreath ?? 0.5;

    const nx = (params.ParamAngleX ?? 0) / 30;
    const ny = (params.ParamAngleY ?? 0) / 30;
    const angleZRad = ((params.ParamAngleZ ?? 0) * Math.PI) / 180;
    const bodyX = (params.ParamBodyAngleX ?? 0) / 15;
    const bodyZRad = ((params.ParamBodyAngleZ ?? 0) * Math.PI) / 180;
    const browY = params.ParamBrowLY ?? 0;
    const eyeBallX = params.ParamEyeBallX ?? 0;
    const eyeBallY = params.ParamEyeBallY ?? 0;

    // Compute cheek UV coordinates in head_base's own local UV space (works on both bust and full-body canvases!)
    const headBaseLayer = project.layers.find((l) => l.id.includes("head_base"));
    const hbX = headBaseLayer?.bounds?.x ?? 0;
    const hbY = headBaseLayer?.bounds?.y ?? 0;
    const hbW = headBaseLayer?.bounds?.width ?? project.canvas.width;
    const hbH = headBaseLayer?.bounds?.height ?? project.canvas.height;
    const eyesLayer = project.layers.find(
      (l) => l.stateRole === "eyes_sclera" || l.stateRole === "eyes_open"
    );
    const mouthLayer = project.layers.find((l) => l.stateRole === "mouth_closed");
    const eyesCenterU = ((eyesLayer?.scalePivot?.x ?? eyesLayer?.pivot.x ?? hbX + hbW * 0.5) - hbX) / hbW;
    const eyesCenterV = ((eyesLayer?.scalePivot?.y ?? eyesLayer?.pivot.y ?? hbY + hbH * 0.34) - hbY) / hbH;
    const mouthCenterV = ((mouthLayer?.scalePivot?.y ?? mouthLayer?.pivot.y ?? hbY + hbH * 0.44) - hbY) / hbH;
    const cheekV = lerp(eyesCenterV, mouthCenterV, 0.46);
    const blushCoords: [number, number, number] = [eyesCenterU - 0.145, eyesCenterU + 0.145, cheekV];

    const hasHappyEyesLayer = project.layers.some((l) => l.stateRole === "eyes_happy" && l.visible);
    const hasHappyMouthLayer = project.layers.some((l) => l.stateRole === "mouth_happy" && l.visible);
    const useHappyEyes = hasHappyEyesLayer && this.exprState.happyEyes > 0.35;
    const useHappyMouth = hasHappyMouthLayer && this.exprState.happyEyes > 0.35 && !externalInput.lipSyncEnabled;

    // 2. Evaluate each layer
    const results: LayerRuntimeState[] = [];
    for (const layer of project.layers) {
      let roleVisible = layer.visible;
      let roleOpacity = layer.opacity;
      let extraScaleX = 1;
      let extraScaleY = 1;
      let extraTx = 0;
      let extraTy = 0;

      // Crisp Eyelid Squash + Stencil-Clipped Round Iris (eyes_sclera / eyes_iris / eyes_lashes / eyes_open)
      if (
        layer.stateRole === "eyes_open" ||
        layer.stateRole === "eyes_sclera" ||
        layer.stateRole === "eyes_lashes"
      ) {
        const openAlpha = smoothstep(0.14, 0.28, eyeOpen);
        roleOpacity *= openAlpha;
        roleVisible = layer.visible && openAlpha > 0.01;
        // Sclera & lashes compress vertically as eyelids close/squint (iris stays round!)
        extraScaleY = Math.max(0.15, lerp(0.15, this.exprState.eyeScaleY, smoothstep(0.12, 0.95, eyeOpen)));
        extraScaleX = lerp(1.03, 1.0, eyeOpen);
        extraTy = (1 - eyeOpen) * 4.5;
      } else if (layer.stateRole === "eyes_iris") {
        // Technique 11: Iris stays 100% ROUND (never squashed!) and is clipped inside eyes_sclera!
        const openAlpha = smoothstep(0.14, 0.28, eyeOpen);
        roleOpacity *= openAlpha;
        roleVisible = layer.visible && openAlpha > 0.01;
        // Subtle anime pupil shrink when surprised (eyeScaleY > 1.08), otherwise crisp 1.0x round
        const pupilScale = this.exprState.eyeScaleY > 1.08 ? 0.90 : 1.0;
        extraScaleX = pupilScale;
        extraScaleY = pupilScale;
        extraTx = eyeBallX * 14.0;
        extraTy = eyeBallY * 9.0;
      } else if (layer.stateRole === "eyes_happy") {
        const happyAlpha = useHappyEyes ? 1.0 - smoothstep(0.18, 0.34, eyeOpen) : 0;
        roleOpacity *= happyAlpha;
        roleVisible = layer.visible && happyAlpha > 0.01;
        extraScaleY = lerp(0.88, 1.04, happyAlpha);
      } else if (layer.stateRole === "eyes_closed") {
        const closedAlpha = useHappyEyes ? 0 : 1.0 - smoothstep(0.18, 0.34, eyeOpen);
        roleOpacity *= closedAlpha;
        roleVisible = layer.visible && closedAlpha > 0.01;
        extraScaleY = lerp(0.85, 1.0, closedAlpha);
        extraTy = 2.0 * closedAlpha;
      } else if (layer.stateRole === "mouth_happy") {
        const hmAlpha = useHappyMouth ? smoothstep(0.35, 0.75, this.exprState.happyEyes) : 0;
        roleOpacity *= hmAlpha;
        roleVisible = layer.visible && hmAlpha > 0.01;
        extraScaleY = lerp(0.85, 1.05, hmAlpha);
      } else if (layer.stateRole === "mouth_closed") {
        const closedM = useHappyMouth ? 0 : 1.0 - smoothstep(0.14, 0.26, mouthOpen);
        roleOpacity *= closedM;
        roleVisible = layer.visible && closedM > 0.01;
      } else if (layer.stateRole === "mouth_open_a") {
        const openM = useHappyMouth ? 0 : smoothstep(0.14, 0.26, mouthOpen) * smoothstep(-0.20, 0.08, mouthForm);
        roleOpacity *= openM;
        roleVisible = layer.visible && openM > 0.01;
        const mScale = externalInput.mouthScale ?? 0.85;
        extraScaleY = lerp(0.48, 1.08, mouthOpen) * mScale;
        extraScaleX = lerp(0.85, 1.02, mouthOpen) * mScale;
      } else if (layer.stateRole === "mouth_open_o") {
        const openO = useHappyMouth ? 0 : smoothstep(0.14, 0.26, mouthOpen) * (1.0 - smoothstep(-0.20, 0.08, mouthForm));
        roleOpacity *= openO;
        roleVisible = layer.visible && openO > 0.01;
        const mScale = externalInput.mouthScale ?? 0.85;
        extraScaleY = lerp(0.50, 1.08, mouthOpen) * mScale;
        extraScaleX = lerp(0.85, 1.02, mouthOpen) * mScale;
      }

      // Technique 09: Spring-Pendulum Hair & Accessory Physics Simulation
      let physicsSwayX = 0;
      let physicsBounceY = 0;
      let physicsAngle = 0;
      if (this.physicsEnabled && layer.physics.enabled) {
        const primaryIn = (params[layer.physics.inputParam] ?? 0) / 30;
        const tiltIn = (params.ParamAngleZ ?? 0) / 30;
        const bodyIn = (params.ParamBodyAngleX ?? 0) / 15;
        const inputVal = primaryIn + tiltIn * 0.55 + bodyIn * 0.35;

        let state = this.pendulums.get(layer.id);
        if (!state) {
          state = { value: 0, velocity: 0, lastInput: inputVal };
          this.pendulums.set(layer.id, state);
        }
        const inputVel = (inputVal - state.lastInput) / dt;
        state.lastInput = inputVal;

        // Gentle multi-harmonic hair breeze + silky delayed head-turn inertia & follow-through
        const phase = layer.zOrder * 0.85;
        const breeze =
          Math.sin(this.time * 1.85 + phase) * 0.24 +
          Math.sin(this.time * 3.1 + phase * 1.4) * 0.09 +
          Math.cos(this.time * 1.05 + phase * 0.5) * 0.07;
        const clampedVel = Math.max(-2.5, Math.min(2.5, inputVel));
        const target = -inputVal * 0.85 - clampedVel * 0.09 + breeze;
        const accel = (target - state.value) * (layer.physics.stiffness * 135);
        state.velocity = (state.velocity + accel * dt) * Math.pow(layer.physics.damping, dt * 60);
        state.value += state.velocity * dt;
        state.value = Math.max(-1.6, Math.min(1.6, state.value));

        const amp = layer.physics.amplitude * layer.physics.pendulumLength;
        if (layer.physics.mode === "sway_warp" || layer.physics.mode === "both") {
          physicsSwayX = state.value * amp * 1.15;
          // Soft vertical lift/bounce at tips as hair swings & breathes
          physicsBounceY =
            -Math.abs(state.value) * amp * 0.14 +
            Math.sin(this.time * 1.9 + phase) * 2.5 +
            (breath - 0.5) * 2.5;
        }
        if (layer.physics.mode === "rotation" || layer.physics.mode === "both") {
          physicsAngle = state.value * 0.14 * layer.physics.pendulumLength;
        }
      }

      // Technique 04, 07, 08: Keyform Warp Deformer
      const warp = evaluateKeyformWarp(layer, nx, ny);

      // Expressive Eyebrow Slant & Arch Warp (Angry V-furrow vs Shy/Sad droop!)
      if (layer.id.includes("brow") && Math.abs(this.exprState.browAngle) > 0.01) {
        const ba = this.exprState.browAngle; // -1 = angry V, +1 = shy/sad
        const innerDy = -ba * 0.018; // angry (-1) pushes center down (+0.018), shy (+1) lifts center up (-0.018)
        const outerDy = ba * 0.012;  // angry (-1) lifts outer edges up (-0.012), shy (+1) drops outer edges down
        for (const idx of [1, 4, 7]) {
          warp[idx] = { x: warp[idx].x, y: warp[idx].y + innerDy };
        }
        for (const idx of [0, 3, 6, 2, 5, 8]) {
          warp[idx] = { x: warp[idx].x, y: warp[idx].y + outerDy };
        }
      }

      // Happy curved eye warp on eyes_closed when Feliz is active
      if (layer.stateRole === "eyes_closed" && this.exprState.happyEyes > 0.05) {
        const h = this.exprState.happyEyes * 0.012;
        for (const idx of [1, 4, 7]) {
          warp[idx] = { x: warp[idx].x, y: warp[idx].y - h };
        }
        for (const idx of [0, 3, 6, 2, 5, 8]) {
          warp[idx] = { x: warp[idx].x, y: warp[idx].y + h * 0.65 };
        }
      }

      // Cute animated Cat-Ear physics + random flick twitch on Zyru's accessory layer!
      const isCatEars =
        layer.id === "accessory" && (project.activeVariants?.accessory || "").startsWith("cat_ears");
      if (isCatEars) {
        const earIdle = Math.sin(this.time * 2.4) * 0.006;
        // React to expression: perk up on Surprised, soft shy droop on Sonrojado
        const exprPerk =
          project.activeExpressionId === "surprised"
            ? -0.018
            : project.activeExpressionId === "blush"
            ? 0.014
            : 0;
        const leftFlick = this.earTwitchSide < 0 ? earTwitchAmt * 0.028 : 0;
        const rightFlick = this.earTwitchSide > 0 ? earTwitchAmt * 0.028 : 0;
        const headVelPull = -nx * 0.012;
        // Top-left (0) and Top-right (2) corners of warp cage bend the left and right cat ear tips!
        warp[0] = { x: warp[0].x + headVelPull - leftFlick * 0.6, y: warp[0].y + earIdle + exprPerk + leftFlick };
        warp[2] = { x: warp[2].x + headVelPull + rightFlick * 0.6, y: warp[2].y - earIdle + exprPerk + rightFlick };
      }

      // Animated Wizard Hat tip sway (keeps brim rigidly locked to skull while pointed tip sways naturally!)
      const isWizardHat =
        layer.id === "accessory" && (project.activeVariants?.accessory || "").startsWith("hat_");
      if (isWizardHat) {
        const hatIdle = Math.sin(this.time * 1.9) * 0.005 + Math.cos(this.time * 3.1) * 0.002;
        const hatTurnLag = -nx * 0.015;
        const hatBob = (breath - 0.5) * -0.004;
        warp[0] = { x: warp[0].x + hatIdle + hatTurnLag, y: warp[0].y + hatBob };
        warp[1] = { x: warp[1].x + (hatIdle + hatTurnLag) * 1.25, y: warp[1].y + hatBob * 1.2 };
        warp[2] = { x: warp[2].x + hatIdle + hatTurnLag, y: warp[2].y + hatBob };
      }

      // Apply hair/accessory physics sway + vertical tip bounce to middle & bottom rows of the warp grid
      if (Math.abs(physicsSwayX) > 0.01 || Math.abs(physicsBounceY) > 0.01) {
        const layerW = layer.bounds?.width ?? project.canvas.width;
        const layerH = layer.bounds?.height ?? project.canvas.height;
        const normSway = physicsSwayX / layerW;
        const normBounce = physicsBounceY / layerH;
        // Left/right outer strands sway more than center part for lively anime volume!
        warp[3] = { x: warp[3].x + normSway * 0.42, y: warp[3].y + normBounce * 0.32 };
        warp[4] = { x: warp[4].x + normSway * 0.30, y: warp[4].y + normBounce * 0.22 };
        warp[5] = { x: warp[5].x + normSway * 0.42, y: warp[5].y + normBounce * 0.32 };
        warp[6] = { x: warp[6].x + normSway * 1.25, y: warp[6].y + normBounce };
        warp[7] = { x: warp[7].x + normSway * 0.95, y: warp[7].y + normBounce * 0.72 };
        warp[8] = { x: warp[8].x + normSway * 1.25, y: warp[8].y + normBounce };
      }

      // Technique 05: Rotation Deformer + Parallax + Synchronized Breathing (head & neck move 100% together!)
      const isBody = layer.parentId === null;
      const breathY = (breath - 0.5) * -6.0;
      let tx = nx * layer.depthX + bodyX * (isBody ? 10 : 12) + extraTx;
      let ty = ny * layer.depthY + breathY + extraTy;

      // Only move separated iris layer with eyeBallX/Y (never shift the whole 1-layer eye socket off the face!)
      if (layer.id.includes("brow")) {
        // Eyebrow lift + natural micro-dip synced with every blink!
        ty += -browY * 11 + (1 - blinkFactor) * 4.5;
      }

      // Dedicated shoulder-pivoted arm animation (organic breathing swing + body turn follow-through)
      if (layer.id.includes("arm_left")) {
        physicsAngle += Math.sin(this.time * 1.65) * 0.015 - (breath - 0.5) * 0.022 + nx * 0.010;
      } else if (layer.id.includes("arm_right")) {
        physicsAngle += Math.sin(this.time * 1.75) * 0.014 + (breath - 0.5) * 0.022 + nx * 0.012;
      }

      // Dedicated hand-held Wizard Staff animation: smooth shoulder-pivoted sway (100% locked to arm_right!) + arcane glow pulse!
      const isStaffProp =
        layer.id.includes("staff") && project.activeVariants?.staff !== "staff_none";
      let staffPulseStrength = 0;
      let staffGlowRgb: [number, number, number] | null = null;
      if (isStaffProp) {
        // Rotate gently around the exact same right shoulder joint as arm_right (ZERO lateral tear!)
        physicsAngle += Math.sin(this.time * 1.75) * 0.014 + (breath - 0.5) * 0.022 + nx * 0.012;
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.8);
        staffPulseStrength = 0.03 + pulse * 0.085;
        const activeStaff = project.activeVariants?.staff || "";
        if (activeStaff.includes("phoenix_fire")) staffGlowRgb = [1.0, 0.55, 0.2];
        else if (activeStaff.includes("raven") || activeStaff.includes("violet") || activeStaff.includes("void"))
          staffGlowRgb = [0.68, 0.42, 1.0];
        else if (activeStaff.includes("emerald")) staffGlowRgb = [0.2, 0.92, 0.62];
        else staffGlowRgb = [0.28, 0.85, 1.0];
      }

      const rotation =
        (isBody ? bodyZRad : bodyZRad * 0.45 + angleZRad * layer.angleZWeight) + physicsAngle;

      // Subtle horizontal chest expansion only (never scaleY from feet so neck stays 100% locked to head!)
      const scaleX = (isBody ? 1 + (breath - 0.5) * 0.008 : 1) * extraScaleX;
      const scaleY = extraScaleY;

      // Technique 16: Combine per-layer and smoothly interpolated global Multiply / Screen Color
      const layerMul = hexToRgb01(layer.multiplyColor);
      const multiplyRgb: [number, number, number] = [
        layerMul[0] * this.exprState.mulRgb[0],
        layerMul[1] * this.exprState.mulRgb[1],
        layerMul[2] * this.exprState.mulRgb[2],
      ];

      const layerScr = hexToRgb01(layer.screenColor);
      const useGlobalScreen = this.exprState.scrStrength > layer.screenStrength;
      let screenRgb: [number, number, number] = useGlobalScreen ? this.exprState.scrRgb : layerScr;
      let screenStrength = Math.max(layer.screenStrength, this.exprState.scrStrength);
      if (isStaffProp && staffGlowRgb && staffPulseStrength > screenStrength) {
        screenRgb = staffGlowRgb;
        screenStrength = staffPulseStrength;
      }

      const effectiveZ = layer.zOrder + (layer.zShiftOnAngleX ? nx * layer.zShiftOnAngleX : 0);
      const isHeadBase = layer.id.includes("head_base");

      results.push({
        layer,
        visible: roleVisible,
        opacity: roleOpacity,
        effectiveZ,
        tx,
        ty,
        rotation,
        scaleX,
        scaleY,
        warp: warp ?? createZeroWarp(),
        physicsSwayX,
        physicsAngle,
        hairWavePhase: layer.physics.enabled ? this.time * 2.6 + layer.zOrder * 0.7 : 0,
        multiplyRgb,
        screenRgb,
        screenStrength,
        hueShift: layer.hueShift ?? 0,
        saturation: layer.saturation ?? 1,
        brightness: layer.brightness ?? 1,
        blushStrength: isHeadBase ? this.exprState.blushStrength : 0,
        blushCoords,
      });
    }

    // Technique 10: Glue seam binding
    const byId = new Map(results.map((r) => [r.layer.id, r]));
    for (const st of results) {
      if (st.layer.glue.enabled && st.layer.glue.targetLayerId) {
        const target = byId.get(st.layer.glue.targetLayerId);
        if (target) {
          const s = st.layer.glue.strength;
          const dxNorm = ((target.tx - st.tx) / project.canvas.width) * s;
          const dyNorm = ((target.ty - st.ty) / project.canvas.height) * s;
          const indices =
            st.layer.glue.pinnedEdge === "bottom"
              ? [6, 7, 8]
              : st.layer.glue.pinnedEdge === "top"
              ? [0, 1, 2]
              : st.layer.glue.pinnedEdge === "left"
              ? [0, 3, 6]
              : [2, 5, 8];
          for (const idx of indices) {
            st.warp[idx] = {
              x: st.warp[idx].x + dxNorm,
              y: st.warp[idx].y + dyNorm,
            };
          }
        }
      }
    }

    results.sort((a, b) => a.effectiveZ - b.effectiveZ);
    return results;
  }
}

export function sampleWarpGrid(grid: WarpGrid3x3, u: number, v: number): Vec2 {
  const cu = Math.max(0, Math.min(1, u));
  const cv = Math.max(0, Math.min(1, v));

  // Smooth C∞ quadratic Lagrange interpolation across nodes 0, 0.5, 1
  // Eliminates the midpoint crease of piecewise-linear grids so high-poly hair bends fluidly.
  const wu0 = (1 - cu) * (1 - 2 * cu);
  const wu1 = 4 * cu * (1 - cu);
  const wu2 = cu * (2 * cu - 1);

  const wv0 = (1 - cv) * (1 - 2 * cv);
  const wv1 = 4 * cv * (1 - cv);
  const wv2 = cv * (2 * cv - 1);

  const r0x = grid[0].x * wu0 + grid[1].x * wu1 + grid[2].x * wu2;
  const r0y = grid[0].y * wu0 + grid[1].y * wu1 + grid[2].y * wu2;
  const r1x = grid[3].x * wu0 + grid[4].x * wu1 + grid[5].x * wu2;
  const r1y = grid[3].y * wu0 + grid[4].y * wu1 + grid[5].y * wu2;
  const r2x = grid[6].x * wu0 + grid[7].x * wu1 + grid[8].x * wu2;
  const r2y = grid[6].y * wu0 + grid[7].y * wu1 + grid[8].y * wu2;

  return {
    x: r0x * wv0 + r1x * wv1 + r2x * wv2,
    y: r0y * wv0 + r1y * wv1 + r2y * wv2,
  };
}

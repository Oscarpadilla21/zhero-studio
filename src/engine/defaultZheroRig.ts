import {
  AssetVariantOption,
  ExpressionPreset,
  KeyformSet,
  LayersManifestInput,
  RigLayer,
  RigParameter,
  RigProject,
  WarpGrid3x3,
} from "../types/rig";
import { enrichAssetCatalog } from "./animeAssetCatalog";

export function createZeroWarp(): WarpGrid3x3 {
  return [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
}

/**
 * Technique 08: Auto-generate the 4 diagonal corner keyforms
 * by combining Left/Right + Up/Down deltas relative to Center.
 */
export function synthesizeFourCorners(kf: KeyformSet): KeyformSet {
  const combine = (horiz: WarpGrid3x3, vert: WarpGrid3x3): WarpGrid3x3 =>
    kf.center.map((c, i) => ({
      x: c.x + (horiz[i].x - c.x) + (vert[i].x - c.x),
      y: c.y + (horiz[i].y - c.y) + (vert[i].y - c.y),
    })) as WarpGrid3x3;

  return {
    ...kf,
    topLeft: combine(kf.left, kf.up),
    topRight: combine(kf.right, kf.up),
    bottomLeft: combine(kf.left, kf.down),
    bottomRight: combine(kf.right, kf.down),
  };
}

/**
 * Creates a realistic 2.5D perspective warp cage for turning a flat illustration in 3D space.
 * Features closer to the camera (eyes, mouth, bangs) shift more; edges compress for foreshortening.
 */
export function createPerspectiveKeyforms(strengthX: number, strengthY: number): KeyformSet {
  const center = createZeroWarp();

  const makeTurnX = (dir: -1 | 1): WarpGrid3x3 => {
    const s = dir * strengthX;
    // Columns: left (0,3,6), mid (1,4,7), right (2,5,8)
    // Foreshorten the far side and bulge the center slightly for spherical 2.5D feel
    const farEdge = dir > 0 ? 0.55 : 0.85;
    const nearEdge = dir > 0 ? 0.85 : 0.55;
    return [
      { x: s * nearEdge, y: -Math.abs(s) * 0.06 },
      { x: s * 1.15, y: 0 },
      { x: s * farEdge, y: Math.abs(s) * 0.06 },
      { x: s * nearEdge, y: 0 },
      { x: s * 1.2, y: 0 },
      { x: s * farEdge, y: 0 },
      { x: s * nearEdge, y: Math.abs(s) * 0.05 },
      { x: s * 1.12, y: 0 },
      { x: s * farEdge, y: -Math.abs(s) * 0.05 },
    ];
  };

  const makeTurnY = (dir: -1 | 1): WarpGrid3x3 => {
    const s = dir * strengthY;
    return [
      { x: 0, y: s * 0.75 },
      { x: 0, y: s * 0.85 },
      { x: 0, y: s * 0.75 },
      { x: 0, y: s * 1.15 },
      { x: 0, y: s * 1.2 },
      { x: 0, y: s * 1.15 },
      { x: 0, y: s * 0.8 },
      { x: 0, y: s * 0.9 },
      { x: 0, y: s * 0.8 },
    ];
  };

  return synthesizeFourCorners({
    center,
    left: makeTurnX(-1),
    right: makeTurnX(1),
    up: makeTurnY(-1),
    down: makeTurnY(1),
    topLeft: createZeroWarp(),
    topRight: createZeroWarp(),
    bottomLeft: createZeroWarp(),
    bottomRight: createZeroWarp(),
  });
}

export function createDefaultParameters(): RigParameter[] {
  return [
    { id: "ParamAngleX", name: "Ángulo X (Girar)", min: -30, max: 30, defaultValue: 0, value: 0, group: "head" },
    { id: "ParamAngleY", name: "Ángulo Y (Arriba/Abajo)", min: -30, max: 30, defaultValue: 0, value: 0, group: "head" },
    { id: "ParamAngleZ", name: "Ángulo Z (Inclinar)", min: -30, max: 30, defaultValue: 0, value: 0, group: "head" },
    { id: "ParamEyeLOpen", name: "Ojo Izq. Abierto", min: 0, max: 1, defaultValue: 1, value: 1, group: "eyes" },
    { id: "ParamEyeROpen", name: "Ojo Der. Abierto", min: 0, max: 1, defaultValue: 1, value: 1, group: "eyes" },
    { id: "ParamEyeBallX", name: "Pupila X", min: -1, max: 1, defaultValue: 0, value: 0, group: "eyes" },
    { id: "ParamEyeBallY", name: "Pupila Y", min: -1, max: 1, defaultValue: 0, value: 0, group: "eyes" },
    { id: "ParamBrowLY", name: "Cejas Altura", min: -1, max: 1, defaultValue: 0, value: 0, group: "eyes" },
    { id: "ParamMouthOpenY", name: "Boca Apertura", min: 0, max: 1, defaultValue: 0, value: 0, group: "mouth" },
    { id: "ParamMouthForm", name: "Boca Forma (O ↔ A)", min: -1, max: 1, defaultValue: 0.4, value: 0.4, group: "mouth" },
    { id: "ParamBodyAngleX", name: "Cuerpo X", min: -15, max: 15, defaultValue: 0, value: 0, group: "body" },
    { id: "ParamBodyAngleZ", name: "Cuerpo Z", min: -10, max: 10, defaultValue: 0, value: 0, group: "body" },
    { id: "ParamBreath", name: "Respiración", min: 0, max: 1, defaultValue: 0.5, value: 0.5, group: "body" },
  ];
}

export function createDefaultExpressions(): ExpressionPreset[] {
  return [
    {
      id: "neutral",
      name: "Neutral",
      hotkey: "1",
      paramOverrides: {},
      browAngle: 0,
      eyeScaleY: 1.0,
      blushStrength: 0.08,
      happyEyes: 0,
      globalMultiply: "#ffffff",
      globalScreen: "#000000",
      globalScreenStrength: 0,
    },
    {
      id: "happy",
      name: "Feliz",
      hotkey: "2",
      paramOverrides: { ParamBrowLY: 0.55, ParamMouthForm: 0.95, ParamMouthOpenY: 0.65, ParamAngleZ: 4 },
      browAngle: 0.25,
      eyeScaleY: 0.95,
      blushStrength: 0.45,
      happyEyes: 1.0,
      globalMultiply: "#fffcf7",
      globalScreen: "#ffb074",
      globalScreenStrength: 0.06,
    },
    {
      id: "surprised",
      name: "Sorprendido",
      hotkey: "3",
      paramOverrides: { ParamBrowLY: 1.0, ParamMouthOpenY: 0.88, ParamMouthForm: -0.95, ParamAngleY: 5 },
      browAngle: 0.35,
      eyeScaleY: 1.16,
      blushStrength: 0.15,
      happyEyes: 0,
      globalMultiply: "#f8fbff",
      globalScreen: "#7dd3fc",
      globalScreenStrength: 0.05,
    },
    {
      id: "angry",
      name: "Enojado",
      hotkey: "4",
      paramOverrides: { ParamBrowLY: -0.75, ParamAngleY: -7, ParamMouthOpenY: 0.12, ParamMouthForm: -0.5 },
      browAngle: -1.0,
      eyeScaleY: 0.80,
      blushStrength: 0.25,
      happyEyes: 0,
      globalMultiply: "#ffe9e4",
      globalScreen: "#ef4444",
      globalScreenStrength: 0.09,
    },
    {
      id: "blush",
      name: "Sonrojado",
      hotkey: "5",
      paramOverrides: { ParamBrowLY: 0.3, ParamAngleZ: -7, ParamAngleY: -4, ParamMouthOpenY: 0.15, ParamMouthForm: -0.4 },
      browAngle: 0.75,
      eyeScaleY: 0.94,
      blushStrength: 0.88,
      happyEyes: 0.2,
      globalMultiply: "#fff5f7",
      globalScreen: "#fb7185",
      globalScreenStrength: 0.08,
    },
    {
      id: "sleepy",
      name: "Coqueta / Suave",
      hotkey: "6",
      paramOverrides: { ParamBrowLY: -0.2, ParamAngleZ: 6, ParamAngleY: -3, ParamMouthForm: 0.6, ParamMouthOpenY: 0.1 },
      browAngle: 0.2,
      eyeScaleY: 0.66,
      blushStrength: 0.35,
      happyEyes: 0.35,
      globalMultiply: "#fdf4ff",
      globalScreen: "#c084fc",
      globalScreenStrength: 0.07,
    },
  ];
}

export function buildRigFromManifest(
  manifest: LayersManifestInput,
  resolveImageUrl: (relativePath: string) => string
): RigProject {
  const width = manifest.canvas?.width ?? 864;
  const height = manifest.canvas?.height ?? 1152;
  const neckPivot = manifest.pivots?.neck_pivot ?? { x: width * 0.5, y: height * 0.32 };
  const headCenter = manifest.pivots?.head_center ?? { x: width * 0.5, y: height * 0.21 };
  const eyesCenter = manifest.pivots?.eyes_center ?? { x: width * 0.5, y: height * 0.22 };
  const mouthCenter = manifest.pivots?.mouth_center ?? { x: width * 0.5, y: height * 0.28 };
  const leftShoulderPivot = manifest.pivots?.left_shoulder_pivot ?? { x: width * 0.35, y: height * 0.28 };
  const rightShoulderPivot = manifest.pivots?.right_shoulder_pivot ?? { x: width * 0.68, y: height * 0.28 };

  const hasBodyTorso = manifest.layers.some((l) => l.id === "body_torso");
  const bodyRootId = hasBodyTorso ? "body_torso" : manifest.layers.some((l) => l.id === "body_skin") ? "body_skin" : null;

  const layers: RigLayer[] = manifest.layers.map((item) => {
    const id = item.id;
    const isBackHair = id.includes("back_hair");
    const isFrontHair = id.includes("front_hair");
    const isStaff = id.includes("staff");
    const isArmLeft = id.includes("arm_left");
    const isArmRight = id.includes("arm_right");
    const isArm = isArmLeft || isArmRight;
    const isBody =
      id.includes("body") ||
      id.includes("torso") ||
      id.includes("bottom_wear") ||
      id.includes("outfit") ||
      id.includes("robe") ||
      isArm ||
      isStaff;
    const isHead = id.includes("head_base");
    const isHat = id.includes("cap") || id.includes("hat") || id.includes("accessory");
    const isEyes = id.includes("eyes");
    const isBrows = id.includes("eyebrows") || id.includes("brow");
    const isMouth = id.includes("mouth");

    let stateRole: RigLayer["stateRole"] = "none";
    if (id.includes("eyes_sclera")) stateRole = "eyes_sclera";
    else if (id.includes("eyes_iris")) stateRole = "eyes_iris";
    else if (id.includes("eyes_lashes")) stateRole = "eyes_lashes";
    else if (id.includes("eyes_open")) stateRole = "eyes_open";
    else if (id.includes("eyes_happy")) stateRole = "eyes_happy";
    else if (id.includes("eyes_closed")) stateRole = "eyes_closed";
    else if (id.includes("mouth_closed")) stateRole = "mouth_closed";
    else if (id.includes("mouth_happy")) stateRole = "mouth_happy";
    else if (id.includes("mouth_open_a")) stateRole = "mouth_open_a";
    else if (id.includes("mouth_open_o")) stateRole = "mouth_open_o";

    let pivot = { ...neckPivot };
    if (isArmLeft) pivot = { ...leftShoulderPivot };
    else if (isArmRight) pivot = { ...rightShoulderPivot };
    else if (isStaff) {
      pivot = manifest.pivots?.right_shoulder_pivot
        ? { ...rightShoulderPivot }
        : { x: width * 0.715, y: height * 0.565 };
    } else if (isBody) pivot = { x: width * 0.5, y: height * 0.85 };
    // All head layers rotate around the SAME neck_pivot so head/hair/hat/eyes/mouth NEVER drift apart on tilt!

    // Cohesive 2.5D parallax & perspective warp (keeps head parts tightly unified as one 3D head)
    let depthX = 0;
    let depthY = 0;
    let warpX = 0.016;
    let warpY = 0.012;
    let angleZWeight = 0.55;

    const isFullBodyCanvas = height > 2000;
    if (isStaff) {
      // Lock depth & warp to body_torso/outfit_robe so the arm NEVER tears away from the shoulder!
      depthX = 5;
      depthY = 3;
      warpX = isFullBodyCanvas ? 0.004 : 0.011;
      warpY = isFullBodyCanvas ? 0.003 : 0.008;
      angleZWeight = isFullBodyCanvas ? 0.06 : 0.14;
    } else if (isBody) {
      depthX = 5;
      depthY = 3;
      // Normalize warp on tall full-body canvases so body warp matches head warp in pixels
      warpX = isFullBodyCanvas ? 0.004 : 0.011;
      warpY = isFullBodyCanvas ? 0.003 : 0.008;
      angleZWeight = isFullBodyCanvas ? 0.06 : 0.14;
    } else if (isBackHair) {
      depthX = 2;
      depthY = 1;
      warpX = 0.012;
      warpY = 0.009;
      angleZWeight = 0.55;
    } else if (isHead) {
      depthX = 6;
      depthY = 4;
      warpX = 0.018;
      warpY = 0.014;
      angleZWeight = 0.55;
    } else if (isEyes || isBrows) {
      depthX = 9;
      depthY = 6;
      warpX = 0.020;
      warpY = 0.015;
      angleZWeight = 0.55;
    } else if (isMouth) {
      depthX = 9;
      depthY = 6;
      warpX = 0.020;
      warpY = 0.015;
      angleZWeight = 0.55;
    } else if (isFrontHair) {
      depthX = 8;
      depthY = 5;
      warpX = 0.020;
      warpY = 0.015;
      angleZWeight = 0.55;
    } else if (isHat) {
      // Hat sits rigidly on the skull — exact same transform as head_base so it never lags or detaches!
      depthX = 6;
      depthY = 4;
      warpX = 0.018;
      warpY = 0.014;
      angleZWeight = 0.55;
    }

    const hasHairPhysics = isBackHair || isFrontHair || id.includes("hair") || item.physics === "hair_sway";
    const hasStaffPhysics = isStaff || item.physics === "staff_sway";
    const hasArmPhysics = isArm || item.physics === "arm_sway";
    const hasLimbPhysics = hasStaffPhysics || hasArmPhysics;

    return {
      id,
      name: id.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      imageUrl: resolveImageUrl(item.file),
      bounds: item.bounds,
      zOrder: item.z,
      // State-driven layers (blink / lip-sync) must default to enabled so RigEngine can swap them
      visible: stateRole !== "none" ? true : (item.visible ?? true),
      opacity: 1,
      parentId: isBody ? null : isHead ? bodyRootId : "head_base",
      pivot,
      scalePivot: isEyes || isBrows ? { ...eyesCenter } : isMouth ? { ...mouthCenter } : undefined,
      depthX,
      depthY,
      angleZWeight,
      meshCols: isBackHair ? 36 : hasHairPhysics ? 36 : isHead ? 10 : 6,
      meshRows: isBackHair ? 44 : hasHairPhysics ? 40 : isHead ? 10 : 6,
      keyforms: createPerspectiveKeyforms(warpX, warpY),
      physics: {
        // Silky hair pendulum sway_warp; arms & wizard staffs get smooth shoulder-pivoted rotation inertia!
        enabled: hasHairPhysics || hasLimbPhysics,
        inputParam: hasLimbPhysics ? "ParamBodyAngleX" : "ParamAngleX",
        stiffness: hasLimbPhysics ? 0.09 : isBackHair ? 0.055 : 0.075,
        damping: hasLimbPhysics ? 0.93 : isBackHair ? 0.92 : 0.91,
        amplitude: hasLimbPhysics ? 5 : isBackHair ? 14 : hasHairPhysics ? 9 : 0,
        pendulumLength: hasLimbPhysics ? 0.14 : isBackHair ? 0.95 : 0.85,
        mode: hasLimbPhysics ? "rotation" : "sway_warp",
      },
      glue: {
        enabled: isHead,
        targetLayerId: isHead ? bodyRootId : null,
        pinnedEdge: "bottom",
        strength: 0.65,
      },
      // Technique 11: Automatically clip irises inside sclera via WebGL2 Stencil Buffer!
      clipMaskLayerId: stateRole === "eyes_iris" ? "eyes_sclera" : null,
      stateRole,
      multiplyColor: "#ffffff",
      screenColor: "#000000",
      screenStrength: 0,
    };
  });

  // Resolve asset_variants relative image URLs if present
  const resolveCategory = (items?: AssetVariantOption[]) =>
    items?.map((item) => ({
      ...item,
      thumbnail: item.thumbnail ? resolveImageUrl(item.thumbnail) : undefined,
      overrides: Object.fromEntries(
        Object.entries(item.overrides).map(([layerId, relPath]) => [layerId, resolveImageUrl(relPath)])
      ),
    }));

  const rawVariants = manifest.asset_variants
    ? {
        eyes: resolveCategory(manifest.asset_variants.eyes),
        outfit: resolveCategory(manifest.asset_variants.outfit),
        bottom: resolveCategory(manifest.asset_variants.bottom),
        hair: resolveCategory(manifest.asset_variants.hair),
        accessory: resolveCategory(manifest.asset_variants.accessory),
        staff: resolveCategory(manifest.asset_variants.staff),
        brows: resolveCategory(manifest.asset_variants.brows),
      }
    : undefined;

  const assetVariants = enrichAssetCatalog(rawVariants);

  return {
    version: "1.0",
    name: manifest.character || "Zhero VTuber 2.5D",
    canvas: { width, height },
    layers,
    parameters: createDefaultParameters(),
    expressions: createDefaultExpressions(),
    activeExpressionId: "neutral",
    assetVariants,
    activeVariants: assetVariants
      ? {
          eyes: assetVariants.eyes?.[0]?.id,
          outfit: assetVariants.outfit?.[0]?.id,
          bottom: assetVariants.bottom?.[0]?.id,
          hair: assetVariants.hair?.[0]?.id,
          accessory: assetVariants.accessory?.[0]?.id,
          staff: assetVariants.staff?.[0]?.id,
          brows: assetVariants.brows?.[0]?.id,
        }
      : undefined,
  };
}

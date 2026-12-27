export interface Vec2 {
  x: number;
  y: number;
}

export type LayerStateRole =
  | "none"
  | "eyes_open"
  | "eyes_sclera"
  | "eyes_iris"
  | "eyes_lashes"
  | "eyes_closed"
  | "eyes_happy"
  | "mouth_closed"
  | "mouth_open_a"
  | "mouth_open_o"
  | "mouth_happy";

export interface RigParameter {
  id: string;
  name: string;
  min: number;
  max: number;
  defaultValue: number;
  value: number;
  group: "head" | "eyes" | "mouth" | "body" | "custom";
}

/**
 * 3x3 control cage offsets (9 Vec2 deltas in normalized layer UV space, -1..1).
 * Used for Warp Deformer (Technique 04), Keyforms (07), and 4-Corner Auto-Gen (08).
 */
export type WarpGrid3x3 = [Vec2, Vec2, Vec2, Vec2, Vec2, Vec2, Vec2, Vec2, Vec2];

export interface KeyformSet {
  /** Keyforms along ParamAngleX (-1, 0, +1) and ParamAngleY (-1, 0, +1) */
  center: WarpGrid3x3;
  left: WarpGrid3x3;
  right: WarpGrid3x3;
  up: WarpGrid3x3;
  down: WarpGrid3x3;
  /** Auto-synthesized or manually tweaked 4 diagonal corners (Technique 08) */
  topLeft: WarpGrid3x3;
  topRight: WarpGrid3x3;
  bottomLeft: WarpGrid3x3;
  bottomRight: WarpGrid3x3;
}

export interface PhysicsConfig {
  enabled: boolean;
  /** Which parameter drives this pendulum */
  inputParam: "ParamAngleX" | "ParamAngleZ" | "ParamBodyAngleX" | "ParamBreath";
  stiffness: number; // 0.02..0.4
  damping: number;   // 0.7..0.98
  amplitude: number; // pixel/degree multiplier
  pendulumLength: number; // 0.5..2.0
  /** Apply swing as rotation or bottom-warp shear */
  mode: "sway_warp" | "rotation" | "both";
}

export interface GlueConfig {
  enabled: boolean;
  /** Target layer ID whose seam stays glued */
  targetLayerId: string | null;
  /** Edge pinned to the target layer (e.g. 'bottom' for neck/head glued to torso) */
  pinnedEdge: "top" | "bottom" | "left" | "right";
  strength: number; // 0..1
}

export interface LayerBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CameraViewPreset = "closeup" | "half_body" | "full_body";

export interface RigLayer {
  id: string;
  name: string;
  /** Image source URL (asset path, blob URL, or data URL) */
  imageUrl: string;
  /** Optional sub-rectangle on the master canvas (enables mixing 756x1344 head layers on a 1760x3360 full-body canvas) */
  bounds?: LayerBounds;
  /** Technique 01 & 12: Draw order */
  zOrder: number;
  /** Optional dynamic Z shift when turning head left/right */
  zShiftOnAngleX?: number;
  visible: boolean;
  opacity: number;
  /** Technique 05: Rotation Deformer hierarchy */
  parentId: string | null;
  pivot: Vec2; // rotation pivot in canvas pixels (shared neck_pivot for head parts)
  /** Optional local pivot for eyelid squash / mouth open scaling (eyes_center / mouth_center) */
  scalePivot?: Vec2;
  /** Parallax depth factor for 2.5D head turn (positive = closer to camera, negative = back hair) */
  depthX: number;
  depthY: number;
  /** Rotation multiplier from ParamAngleZ */
  angleZWeight: number;
  /** Technique 03: Art Mesh subdivision grid */
  meshCols: number;
  meshRows: number;
  /** Technique 04, 07, 08: Warp Deformer Keyforms */
  keyforms: KeyformSet;
  /** Technique 09: Physics Simulation */
  physics: PhysicsConfig;
  /** Technique 10: Glue seam binding */
  glue: GlueConfig;
  /** Technique 11: Clipping Mask (render only inside maskLayerId's alpha) */
  clipMaskLayerId: string | null;
  /** Technique 13 & 14: Automatic Blink / Lip-Sync state role */
  stateRole: LayerStateRole;
  /** Technique 16: Multiply & Screen Color tints (hex #rrggbb) */
  multiplyColor: string;
  screenColor: string;
  screenStrength: number; // 0..1
  /** Real-time WebGL HSL color customization for multiplying anime assets */
  hueShift?: number;     // -180..180 degrees
  saturation?: number;   // 0..2 (default 1)
  brightness?: number;   // 0.5..1.5 (default 1)
}

export interface ExpressionPreset {
  id: string;
  name: string;
  hotkey: string;
  paramOverrides: Record<string, number>;
  /** -1 = angry V-furrow, 0 = neutral, +1 = shy/sad outer droop */
  browAngle?: number;
  /** Eye vertical openness multiplier (e.g. 1.15 surprised, 0.80 fierce/angry, 0.25 happy squint) */
  eyeScaleY?: number;
  /** Soft anime cheek blush intensity (0..1) rendered on face layer */
  blushStrength?: number;
  /** Force closed/smiling eyes curve (0..1) */
  happyEyes?: number;
  globalMultiply: string;
  globalScreen: string;
  globalScreenStrength: number;
}

export type AssetStyleTheme =
  | "cyber"
  | "casual"
  | "idol"
  | "streetwear"
  | "fantasy"
  | "gothic"
  | "classic";

export interface AssetVariantOption {
  id: string;
  label: string;
  swatch: string;
  /** Optional preview thumbnail URL (defaults to first override image) */
  thumbnail?: string;
  /** Style tags for filtering/searching thousands of assets */
  tags?: string[];
  /** Visual aesthetic theme */
  theme?: AssetStyleTheme;
  /** Asset pack name (e.g. "Core", "Cyber Pack v1", "Community") */
  pack?: string;
  /** Maps layer.id -> resolved imageUrl to hot-swap live on the active rig */
  overrides: Record<string, string>;
}

export interface LayerColorTuning {
  hueShift: number;   // -180..180
  saturation: number; // 0..2
  brightness: number; // 0.5..1.5
  multiplyColor?: string;
}

export type ColorGroupKey = "hair" | "eyes" | "outfit" | "bottom" | "accessory" | "staff" | "skin";

export interface AssetVariantCatalog {
  eyes?: AssetVariantOption[];
  outfit?: AssetVariantOption[];
  bottom?: AssetVariantOption[];
  hair?: AssetVariantOption[];
  accessory?: AssetVariantOption[];
  staff?: AssetVariantOption[];
  brows?: AssetVariantOption[];
}

export interface RigProject {
  version: "1.0";
  name: string;
  canvas: {
    width: number;
    height: number;
  };
  layers: RigLayer[];
  parameters: RigParameter[];
  expressions: ExpressionPreset[];
  activeExpressionId: string;
  assetVariants?: AssetVariantCatalog;
  activeVariants?: {
    eyes?: string;
    outfit?: string;
    bottom?: string;
    hair?: string;
    accessory?: string;
    staff?: string;
    brows?: string;
  };
}

export type BackgroundMode = "studio" | "chroma_green" | "chroma_blue" | "transparent";

export type EditorOverlayMode = "none" | "mesh" | "warp" | "pivots" | "all";

export type ActiveVariantMap = Partial<Record<keyof AssetVariantCatalog, string>>;

export type TrackingMode = "global_mouse" | "auto_idle" | "window_mouse" | "off";

export interface SavedCharacterState {
  activeVariants?: ActiveVariantMap;
  colorTuning?: Partial<Record<ColorGroupKey, LayerColorTuning>>;
  activeExpressionId: string;
  cameraView?: CameraViewPreset;
  bgMode?: BackgroundMode;
  paramValues?: Record<string, number>;
  updatedAt: number;
}

export interface CharacterPreset extends SavedCharacterState {
  id: string;
  name: string;
  modelId: string;
}

export interface LayersManifestInput {
  character?: string;
  canvas?: { width: number; height: number };
  pivots?: {
    neck_pivot?: Vec2;
    head_center?: Vec2;
    eyes_center?: Vec2;
    mouth_center?: Vec2;
    left_shoulder_pivot?: Vec2;
    right_shoulder_pivot?: Vec2;
  };
  layers: Array<{
    z: number;
    id: string;
    file: string;
    bounds?: LayerBounds;
    group?: string;
    physics?: string;
    state?: string;
    visible?: boolean;
  }>;
  asset_variants?: AssetVariantCatalog;
}

import {
  AssetVariantCatalog,
  CharacterPreset,
  ColorGroupKey,
  RigProject,
  SavedCharacterState,
} from "../types/rig";
import { applyColorTuningToLayers } from "../engine/animeAssetCatalog";

const STATE_KEY_PREFIX = "zhero_studio_state_v1:";
const PRESETS_KEY_PREFIX = "zhero_studio_presets_v1:";
const LAST_MODEL_KEY = "zhero_studio_last_model_v1";

export function saveLastActiveModelId(modelId: string): void {
  try {
    localStorage.setItem(LAST_MODEL_KEY, modelId);
  } catch {
    // Ignore storage errors
  }
}

export function loadLastActiveModelId(): string | null {
  try {
    return localStorage.getItem(LAST_MODEL_KEY);
  } catch {
    return null;
  }
}

export function saveLastModelState(modelId: string, state: SavedCharacterState): void {
  try {
    localStorage.setItem(`${STATE_KEY_PREFIX}${modelId}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function loadLastModelState(modelId: string): SavedCharacterState | null {
  try {
    const raw = localStorage.getItem(`${STATE_KEY_PREFIX}${modelId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedCharacterState;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function loadPresetsForModel(modelId: string): CharacterPreset[] {
  try {
    const raw = localStorage.getItem(`${PRESETS_KEY_PREFIX}${modelId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CharacterPreset[]) : [];
  } catch {
    return [];
  }
}

export function savePresetsForModel(modelId: string, presets: CharacterPreset[]): void {
  try {
    localStorage.setItem(`${PRESETS_KEY_PREFIX}${modelId}`, JSON.stringify(presets));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Applies a saved state or outfit preset onto a RigProject, updating all activeVariants,
 * layer imageUrl overrides, expression, and parameter values cleanly.
 */
export function applySavedStateToRig(project: RigProject, state: SavedCharacterState): RigProject {
  const nextActiveVariants = { ...(project.activeVariants ?? {}) };
  const layerOverrides: Record<string, string> = {};

  if (project.assetVariants && state.activeVariants) {
    const categories = Object.keys(state.activeVariants) as Array<keyof AssetVariantCatalog>;
    for (const cat of categories) {
      const variantId = state.activeVariants[cat];
      if (!variantId) continue;
      const option = project.assetVariants[cat]?.find((v) => v.id === variantId);
      if (!option) continue;
      nextActiveVariants[cat] = variantId;
      for (const [layerId, url] of Object.entries(option.overrides)) {
        layerOverrides[layerId] = url;
      }
    }
  }

  const validExpr = project.expressions.some((e) => e.id === state.activeExpressionId)
    ? state.activeExpressionId
    : project.activeExpressionId;

  const nextParams = state.paramValues
    ? project.parameters.map((p) =>
        typeof state.paramValues?.[p.id] === "number"
          ? { ...p, value: Math.max(p.min, Math.min(p.max, state.paramValues[p.id])) }
          : p
      )
    : project.parameters;

  let nextLayers = project.layers.map((l) =>
    layerOverrides[l.id] ? { ...l, imageUrl: layerOverrides[l.id] } : l
  );

  if (state.colorTuning) {
    const groups = Object.keys(state.colorTuning) as ColorGroupKey[];
    for (const g of groups) {
      const tuning = state.colorTuning[g];
      if (tuning) {
        nextLayers = applyColorTuningToLayers(nextLayers, g, tuning);
      }
    }
  }

  return {
    ...project,
    activeExpressionId: validExpr,
    activeVariants: project.assetVariants ? nextActiveVariants : project.activeVariants,
    layers: nextLayers,
    parameters: nextParams,
  };
}

export function exportPresetsJson(modelId: string, presets: CharacterPreset[]): void {
  const blob = new Blob([JSON.stringify(presets, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${modelId}_outfits.presets.json`;
  a.click();
  URL.revokeObjectURL(url);
}

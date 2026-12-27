import { buildRigFromManifest, createPerspectiveKeyforms } from "../engine/defaultZheroRig";
import { ExternalAssetPackManifest, mergeAssetPackIntoProject } from "../engine/animeAssetCatalog";
import { LayersManifestInput, RigLayer, RigProject } from "../types/rig";

export interface BuiltInModel {
  id: string;
  label: string;
  basePath: string;
}

export const BUILT_IN_MODELS: BuiltInModel[] = [
  { id: "ansecedi", label: "Ansecedi (Panda Streetwear Full Body · 11 capas + Gorra A)", basePath: "/models/ansecedi" },
  { id: "raven", label: "Raven (Mago Arcano Full Body · 15 capas + Bastón)", basePath: "/models/raven" },
  { id: "base_anime_female", label: "Base Anime Femenina (Color Piel · 15 capas)", basePath: "/models/base_anime_female" },
  { id: "base_anime_male", label: "Base Anime Masculina (Color Piel · 15 capas)", basePath: "/models/base_anime_male" },
  { id: "base_anime_chibi", label: "Base Anime Chibi (Color Piel · 15 capas)", basePath: "/models/base_anime_chibi" },
  { id: "zyru", label: "Zyru (Anime Full Body · 74 assets)", basePath: "/models/zyru" },
  { id: "janima_short", label: "Janima (Anime Busto · 26 assets)", basePath: "/models/janima_short" },
  { id: "zhero_v3", label: "Zhero (Anime Streetwear · 11 capas)", basePath: "/sample-zhero" },
];

export function getAllowedModelsForUser(allowedModels?: string[], role?: string): BuiltInModel[] {
  if (role === "admin" || !allowedModels || allowedModels.includes("*")) {
    return BUILT_IN_MODELS;
  }
  const normalized = allowedModels.map((id) => (id === "janima_short" || id === "janima_v10" ? "zyru" : id));
  const filtered = BUILT_IN_MODELS.filter((m) => normalized.includes(m.id));
  return filtered.length > 0 ? filtered : [BUILT_IN_MODELS[0]];
}

const ASSET_CACHE_VER = "v13";

export async function loadBuiltInModel(modelId: string): Promise<RigProject> {
  const entry = BUILT_IN_MODELS.find((m) => m.id === modelId) || BUILT_IN_MODELS[0];
  const res = await fetch(`${entry.basePath}/layers_manifest.json?v=${ASSET_CACHE_VER}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`No se encontró el modelo en ${entry.basePath}/layers_manifest.json`);
  }
  const manifest = (await res.json()) as LayersManifestInput;
  return buildRigFromManifest(
    manifest,
    (rel) => `${entry.basePath}/${rel.replace(/^\/+/, "")}?v=${ASSET_CACHE_VER}`
  );
}

export async function loadBundledZheroSample(): Promise<RigProject> {
  return loadBuiltInModel("zyru");
}

/**
 * Import a local folder containing layers_manifest.json + PNG layers
 */
export async function importManifestFolder(files: FileList): Promise<RigProject> {
  const fileArray = Array.from(files);
  const manifestFile = fileArray.find((f) => f.name.toLowerCase() === "layers_manifest.json");

  if (manifestFile) {
    const manifestText = await manifestFile.text();
    const manifest = JSON.parse(manifestText) as LayersManifestInput;
    const urlByPath = new Map<string, string>();
    for (const f of fileArray) {
      const rel = (f.webkitRelativePath || f.name).replace(/\\/g, "/");
      const url = URL.createObjectURL(f);
      urlByPath.set(f.name.toLowerCase(), url);
      // Store suffix paths (e.g. layers/01_back_hair.png)
      const parts = rel.split("/");
      for (let i = 0; i < parts.length; i++) {
        urlByPath.set(parts.slice(i).join("/").toLowerCase(), url);
      }
    }
    return buildRigFromManifest(manifest, (rel) => {
      const key = rel.replace(/\\/g, "/").toLowerCase();
      return urlByPath.get(key) || urlByPath.get(key.split("/").pop() || "") || "";
    });
  }

  // Fallback: import all PNGs sorted by name as layers
  const pngs = fileArray
    .filter((f) => f.type.startsWith("image/") || /\.(png|webp)$/i.test(f.name))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (pngs.length === 0) {
    throw new Error("Selecciona una carpeta con layers_manifest.json o imágenes PNG.");
  }

  const fakeManifest: LayersManifestInput = {
    character: "Personaje Importado",
    canvas: { width: 864, height: 1152 },
    layers: pngs.map((f, idx) => ({
      z: idx + 1,
      id: f.name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9_]+/g, "_"),
      file: f.name,
      visible: true,
    })),
  };

  const map = new Map(pngs.map((f) => [f.name, URL.createObjectURL(f)]));
  return buildRigFromManifest(fakeManifest, (name) => map.get(name) || "");
}

export function createLayerFromImageFile(file: File, project: RigProject): RigLayer {
  const maxZ = project.layers.reduce((m, l) => Math.max(m, l.zOrder), 0);
  const id = `layer_${Date.now()}`;
  const isHair = /(hair|pelo|cabello|fleco|flequillo|mechon)/i.test(file.name);
  return {
    id,
    name: file.name.replace(/\.[^.]+$/, ""),
    imageUrl: URL.createObjectURL(file),
    zOrder: maxZ + 1,
    visible: true,
    opacity: 1,
    parentId: "head_base",
    pivot: { x: project.canvas.width * 0.5, y: project.canvas.height * 0.35 },
    depthX: 14,
    depthY: 10,
    angleZWeight: 0.5,
    meshCols: isHair ? 36 : 8,
    meshRows: isHair ? 40 : 8,
    keyforms: createPerspectiveKeyforms(0.03, 0.02),
    physics: {
      enabled: isHair,
      inputParam: "ParamAngleX",
      stiffness: 0.12,
      damping: 0.85,
      amplitude: 16,
      pendulumLength: 1.0,
      mode: "sway_warp",
    },
    glue: {
      enabled: false,
      targetLayerId: null,
      pinnedEdge: "bottom",
      strength: 0.5,
    },
    clipMaskLayerId: null,
    stateRole: "none",
    multiplyColor: "#ffffff",
    screenColor: "#000000",
    screenStrength: 0,
  };
}

export function exportRigJson(project: RigProject): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${project.name.replace(/[^a-z0-9_-]+/gi, "_")}.rig25.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Imports a local Asset Pack folder (containing pack.json or asset_pack.json + PNGs)
 * and merges all new anime variants into the active RigProject.
 */
export async function importAssetPackFolder(
  files: FileList,
  project: RigProject
): Promise<{ project: RigProject; addedCount: number; packName: string }> {
  const fileArray = Array.from(files);
  const manifestFile = fileArray.find((f) => /^(pack|asset_pack|layers_manifest)\.json$/i.test(f.name));
  if (!manifestFile) {
    throw new Error("La carpeta del pack debe incluir pack.json, asset_pack.json o layers_manifest.json.");
  }

  const parsed = JSON.parse(await manifestFile.text()) as Partial<ExternalAssetPackManifest> & {
    character?: string;
  };
  if (!parsed.asset_variants) {
    throw new Error("El archivo JSON del pack no contiene un bloque asset_variants.");
  }

  const urlByPath = new Map<string, string>();
  for (const f of fileArray) {
    const rel = (f.webkitRelativePath || f.name).replace(/\\/g, "/");
    const url = URL.createObjectURL(f);
    urlByPath.set(f.name.toLowerCase(), url);
    const parts = rel.split("/");
    for (let i = 0; i < parts.length; i++) {
      urlByPath.set(parts.slice(i).join("/").toLowerCase(), url);
    }
  }

  const packName = parsed.packName || parsed.character || "Custom Pack";
  const merged = mergeAssetPackIntoProject(
    project,
    {
      packName,
      author: parsed.author,
      targetBaseId: parsed.targetBaseId,
      asset_variants: parsed.asset_variants,
    },
    (rel) => {
      const key = rel.replace(/\\/g, "/").toLowerCase();
      return urlByPath.get(key) || urlByPath.get(key.split("/").pop() || "") || "";
    }
  );

  return { ...merged, packName };
}

import {
  AssetStyleTheme,
  AssetVariantCatalog,
  AssetVariantOption,
  ColorGroupKey,
  LayerColorTuning,
  RigLayer,
  RigProject,
} from "../types/rig";

export interface AnimeColorSwatch {
  id: string;
  label: string;
  swatch: string;
  tuning: LayerColorTuning;
}

export interface ColorGroupDefinition {
  key: ColorGroupKey;
  label: string;
  layerMatcher: (layerId: string) => boolean;
  palettes: AnimeColorSwatch[];
}

export const NEUTRAL_COLOR_TUNING: LayerColorTuning = {
  hueShift: 0,
  saturation: 1,
  brightness: 1,
  multiplyColor: "#ffffff",
};

export const ANIME_COLOR_GROUPS: ColorGroupDefinition[] = [
  {
    key: "hair",
    label: "Cabello",
    layerMatcher: (id) => /(hair|pelo|cabello|bang|fleco|eyebrow|ceja)/i.test(id),
    palettes: [
      { id: "orig", label: "Original", swatch: "#e4e4e7", tuning: { hueShift: 0, saturation: 1, brightness: 1, multiplyColor: "#ffffff" } },
      { id: "sakura", label: "Sakura Pink", swatch: "#f472b6", tuning: { hueShift: 45, saturation: 1.2, brightness: 1.08, multiplyColor: "#ffd6ea" } },
      { id: "cyber_cyan", label: "Cyber Cyan", swatch: "#22d3ee", tuning: { hueShift: -125, saturation: 1.25, brightness: 1.05, multiplyColor: "#ccf7ff" } },
      { id: "violet", label: "Amatista", swatch: "#a855f7", tuning: { hueShift: -15, saturation: 1.2, brightness: 1.0, multiplyColor: "#ead5ff" } },
      { id: "crimson", label: "Carmesí", swatch: "#ef4444", tuning: { hueShift: 95, saturation: 1.3, brightness: 0.96, multiplyColor: "#ffc8c8" } },
      { id: "gold", label: "Rubio Idol", swatch: "#facc15", tuning: { hueShift: 145, saturation: 1.15, brightness: 1.12, multiplyColor: "#fff0b8" } },
      { id: "emerald", label: "Menta Neón", swatch: "#34d399", tuning: { hueShift: -165, saturation: 1.15, brightness: 1.05, multiplyColor: "#c9ffea" } },
      { id: "cobalt", label: "Azul Cobalto", swatch: "#3b82f6", tuning: { hueShift: -85, saturation: 1.25, brightness: 0.98, multiplyColor: "#cfe0ff" } },
      { id: "sunset", label: "Naranja Fuego", swatch: "#fb923c", tuning: { hueShift: 120, saturation: 1.3, brightness: 1.05, multiplyColor: "#ffd9bd" } },
      { id: "silver", label: "Plata Anime", swatch: "#cbd5e1", tuning: { hueShift: 0, saturation: 0.12, brightness: 1.22, multiplyColor: "#eef2ff" } },
      { id: "obsidian", label: "Negro Azabache", swatch: "#18181b", tuning: { hueShift: 0, saturation: 0.25, brightness: 0.56, multiplyColor: "#c4c9d4" } },
      { id: "peach", label: "Durazno Pastel", swatch: "#fda4af", tuning: { hueShift: 70, saturation: 0.95, brightness: 1.12, multiplyColor: "#ffe0d6" } },
    ],
  },
  {
    key: "eyes",
    label: "Ojos / Iris",
    layerMatcher: (id) => /(iris|eyes_open)/i.test(id),
    palettes: [
      { id: "orig", label: "Original", swatch: "#e4e4e7", tuning: { hueShift: 0, saturation: 1, brightness: 1, multiplyColor: "#ffffff" } },
      { id: "cyan", label: "Cian Eléctrico", swatch: "#06b6d4", tuning: { hueShift: -120, saturation: 1.35, brightness: 1.08, multiplyColor: "#ffffff" } },
      { id: "crimson", label: "Rubí Demonio", swatch: "#dc2626", tuning: { hueShift: 95, saturation: 1.4, brightness: 1.02, multiplyColor: "#ffffff" } },
      { id: "gold", label: "Oro Solar", swatch: "#f59e0b", tuning: { hueShift: 140, saturation: 1.35, brightness: 1.1, multiplyColor: "#ffffff" } },
      { id: "emerald", label: "Esmeralda", swatch: "#10b981", tuning: { hueShift: -165, saturation: 1.3, brightness: 1.05, multiplyColor: "#ffffff" } },
      { id: "pink", label: "Rosa Idol", swatch: "#ec4899", tuning: { hueShift: 50, saturation: 1.3, brightness: 1.08, multiplyColor: "#ffffff" } },
      { id: "violet", label: "Violeta Galaxia", swatch: "#8b5cf6", tuning: { hueShift: -20, saturation: 1.35, brightness: 1.05, multiplyColor: "#ffffff" } },
      { id: "ice", label: "Hielo Blanco", swatch: "#e0f2fe", tuning: { hueShift: -100, saturation: 0.22, brightness: 1.25, multiplyColor: "#ffffff" } },
    ],
  },
  {
    key: "outfit",
    label: "Ropa / Túnica",
    layerMatcher: (id) => /(body_torso|torso|outfit|robe|top|arm_left|arm_right)/i.test(id),
    palettes: [
      { id: "orig", label: "Original", swatch: "#e4e4e7", tuning: { hueShift: 0, saturation: 1, brightness: 1, multiplyColor: "#ffffff" } },
      { id: "arcane_blue", label: "Zafiro Arcano", swatch: "#2563eb", tuning: { hueShift: 0, saturation: 1.25, brightness: 1.02, multiplyColor: "#dbeafe" } },
      { id: "raven_violet", label: "Violeta Cuervo", swatch: "#7c3aed", tuning: { hueShift: 45, saturation: 1.2, brightness: 0.98, multiplyColor: "#ede9fe" } },
      { id: "pyro_crimson", label: "Carmesí Fuego", swatch: "#dc2626", tuning: { hueShift: 130, saturation: 1.25, brightness: 0.98, multiplyColor: "#fee2e2" } },
      { id: "druid_emerald", label: "Esmeralda Druida", swatch: "#059669", tuning: { hueShift: -75, saturation: 1.15, brightness: 0.98, multiplyColor: "#d1fae5" } },
      { id: "cyber", label: "Cyber Cian", swatch: "#06b6d4", tuning: { hueShift: -35, saturation: 1.2, brightness: 1.04, multiplyColor: "#cffafe" } },
      { id: "gold", label: "Dorado Real", swatch: "#f59e0b", tuning: { hueShift: -155, saturation: 1.15, brightness: 1.06, multiplyColor: "#fef3c7" } },
      { id: "goth", label: "Obsidiana", swatch: "#27272a", tuning: { hueShift: 0, saturation: 0.2, brightness: 0.68, multiplyColor: "#d4d4d8" } },
      { id: "white", label: "Sabio Blanco", swatch: "#f4f4f5", tuning: { hueShift: 0, saturation: 0.12, brightness: 1.28, multiplyColor: "#ffffff" } },
    ],
  },
  {
    key: "bottom",
    label: "Falda / Pantalón",
    layerMatcher: (id) => /(bottom_wear|bottom|skirt|pants)/i.test(id),
    palettes: [
      { id: "orig", label: "Original", swatch: "#e4e4e7", tuning: { hueShift: 0, saturation: 1, brightness: 1, multiplyColor: "#ffffff" } },
      { id: "crimson", label: "Rojo Escolar", swatch: "#dc2626", tuning: { hueShift: 120, saturation: 1.3, brightness: 1.0, multiplyColor: "#ffd6d6" } },
      { id: "navy", label: "Azul Marino", swatch: "#1d4ed8", tuning: { hueShift: -80, saturation: 1.25, brightness: 0.96, multiplyColor: "#d6e4ff" } },
      { id: "pink", label: "Rosa Kawaii", swatch: "#f472b6", tuning: { hueShift: 45, saturation: 1.2, brightness: 1.08, multiplyColor: "#ffd9ec" } },
      { id: "violet", label: "Morado Cyber", swatch: "#9333ea", tuning: { hueShift: -25, saturation: 1.25, brightness: 1.02, multiplyColor: "#ebd6ff" } },
      { id: "dark", label: "Negro Mate", swatch: "#18181b", tuning: { hueShift: 0, saturation: 0.15, brightness: 0.72, multiplyColor: "#d4d4d8" } },
    ],
  },
  {
    key: "accessory",
    label: "Accesorios",
    layerMatcher: (id) => /(accessory|cap|hat|glasses|ear|horn|wing)/i.test(id),
    palettes: [
      { id: "orig", label: "Original", swatch: "#e4e4e7", tuning: { hueShift: 0, saturation: 1, brightness: 1, multiplyColor: "#ffffff" } },
      { id: "neon_cyan", label: "Neón Cian", swatch: "#22d3ee", tuning: { hueShift: -120, saturation: 1.3, brightness: 1.08, multiplyColor: "#d6faff" } },
      { id: "neon_pink", label: "Neón Rosa", swatch: "#f43f5e", tuning: { hueShift: 55, saturation: 1.3, brightness: 1.05, multiplyColor: "#ffd6e0" } },
      { id: "gold", label: "Oro", swatch: "#facc15", tuning: { hueShift: 140, saturation: 1.25, brightness: 1.1, multiplyColor: "#fff2c2" } },
      { id: "silver", label: "Plata", swatch: "#cbd5e1", tuning: { hueShift: 0, saturation: 0.1, brightness: 1.18, multiplyColor: "#f1f5f9" } },
      { id: "dark", label: "Oscuro", swatch: "#27272a", tuning: { hueShift: 0, saturation: 0.2, brightness: 0.65, multiplyColor: "#cbd5e1" } },
    ],
  },
  {
    key: "staff",
    label: "Bastón / Reliquia",
    layerMatcher: (id) => /(staff|wand|weapon|prop)/i.test(id),
    palettes: [
      { id: "orig", label: "Original", swatch: "#e4e4e7", tuning: { hueShift: 0, saturation: 1, brightness: 1, multiplyColor: "#ffffff" } },
      { id: "arcane_cyan", label: "Arcano Cian", swatch: "#06b6d4", tuning: { hueShift: 0, saturation: 1.25, brightness: 1.06, multiplyColor: "#cffafe" } },
      { id: "raven_violet", label: "Amatista Cuervo", swatch: "#8b5cf6", tuning: { hueShift: 85, saturation: 1.25, brightness: 1.02, multiplyColor: "#ede9fe" } },
      { id: "phoenix_fire", label: "Fuego Rubí", swatch: "#f97316", tuning: { hueShift: 165, saturation: 1.3, brightness: 1.05, multiplyColor: "#ffedd5" } },
      { id: "druid_emerald", label: "Esmeralda", swatch: "#10b981", tuning: { hueShift: -55, saturation: 1.2, brightness: 1.02, multiplyColor: "#d1fae5" } },
      { id: "solar_gold", label: "Oro Solar", swatch: "#facc15", tuning: { hueShift: -140, saturation: 1.2, brightness: 1.08, multiplyColor: "#fef9c3" } },
      { id: "obsidian", label: "Obsidiana", swatch: "#27272a", tuning: { hueShift: 0, saturation: 0.2, brightness: 0.72, multiplyColor: "#cbd5e1" } },
    ],
  },
  {
    key: "skin",
    label: "Tono de Piel",
    layerMatcher: (id) => /(head_base|body_skin|body_torso)/i.test(id),
    palettes: [
      { id: "orig", label: "Original", swatch: "#ffe4d6", tuning: { hueShift: 0, saturation: 1, brightness: 1, multiplyColor: "#ffffff" } },
      { id: "porcelain", label: "Porcelana", swatch: "#fff1eb", tuning: { hueShift: -2, saturation: 0.85, brightness: 1.06, multiplyColor: "#fff9f7" } },
      { id: "warm", label: "Cálida", swatch: "#f6c8a8", tuning: { hueShift: 4, saturation: 1.12, brightness: 0.96, multiplyColor: "#ffe8d6" } },
      { id: "tan", label: "Bronceada", swatch: "#d99b72", tuning: { hueShift: 6, saturation: 1.2, brightness: 0.86, multiplyColor: "#f2cfb8" } },
      { id: "deep", label: "Canela", swatch: "#a86d4b", tuning: { hueShift: 8, saturation: 1.18, brightness: 0.74, multiplyColor: "#e3bda4" } },
      { id: "elf_pale", label: "Fantasía Luna", swatch: "#e2e8f0", tuning: { hueShift: -12, saturation: 0.6, brightness: 1.05, multiplyColor: "#eef2ff" } },
    ],
  },
];

export const STYLE_THEME_LABELS: Record<AssetStyleTheme | "all", string> = {
  all: "Todos",
  cyber: "Cyber",
  idol: "Idol",
  streetwear: "Streetwear",
  casual: "Casual",
  gothic: "Gótico",
  fantasy: "Fantasía",
  classic: "Clásico",
};

function inferTheme(id: string, label: string): AssetStyleTheme {
  const text = `${id} ${label}`.toLowerCase();
  if (/(cyber|neon|neón|tech|holo|futur|gamer|headphone|audifono|ombre)/i.test(text)) return "cyber";
  if (/(twintail|cole|idol|pink|rosa|pastel|ribbon|maid|cute|kawaii|cat|gato|bunny|chibi|bun)/i.test(text)) return "idol";
  if (/(hoodie|gorra|cap|jacket|chaqueta|street|jean|cargo|short|sneaker|sport)/i.test(text)) return "streetwear";
  if (/(goth|gotico|gótico|black|negro|crimson|carmesí|demon|horn|vamp|dark)/i.test(text)) return "gothic";
  if (/(elf|angel|wing|halo|magic|crystal|emerald|esmeralda|silver|plata|white|blanco|fantasy)/i.test(text)) return "fantasy";
  if (/(sweater|pajama|pijama|casual|school|escolar|blazer|skirt|falda|glasses|lentes|gafas)/i.test(text)) return "casual";
  return "classic";
}

function pickThumbnailUrl(option: AssetVariantOption): string | undefined {
  if (option.thumbnail) return option.thumbnail;
  const preferredKeys = [
    "front_hair",
    "eyes_irises",
    "outfit_robe",
    "body_torso",
    "bottom_wear",
    "accessory",
    "staff_prop",
    "cap_backwards",
    "eyebrows",
    "back_hair",
  ];
  for (const key of preferredKeys) {
    const url = option.overrides[key];
    if (url && !/acc_none|cap_none|staff_none/i.test(url)) return url;
  }
  const first = Object.values(option.overrides).find((u) => Boolean(u));
  return first;
}

export function enrichAssetCatalog(catalog?: AssetVariantCatalog): AssetVariantCatalog | undefined {
  if (!catalog) return undefined;
  const result: AssetVariantCatalog = {};
  const categories = Object.keys(catalog) as Array<keyof AssetVariantCatalog>;

  for (const cat of categories) {
    const items = catalog[cat];
    if (!items) continue;
    result[cat] = items.map((item) => {
      const theme = item.theme ?? inferTheme(item.id, item.label);
      const baseTags = item.tags ?? [
        theme,
        cat,
        ...item.label
          .toLowerCase()
          .split(/[\s/()+-]+/)
          .filter((w) => w.length > 2),
      ];
      return {
        ...item,
        theme,
        pack: item.pack ?? "Core Anime",
        thumbnail: pickThumbnailUrl(item),
        tags: Array.from(new Set(baseTags)),
      };
    });
  }

  return result;
}

export function countCatalogAssets(catalog?: AssetVariantCatalog): number {
  if (!catalog) return 0;
  return Object.values(catalog).reduce((sum, list) => sum + (list?.length ?? 0), 0);
}

export function estimateTotalCombinations(catalog?: AssetVariantCatalog): number {
  if (!catalog) return 1;
  let combos = 1;
  const categories = Object.keys(catalog) as Array<keyof AssetVariantCatalog>;
  for (const cat of categories) {
    const count = catalog[cat]?.length ?? 0;
    if (count > 0) {
      // Multiply by live WebGL color palettes for hair/eyes/outfit/bottom
      const colorMult = cat === "hair" ? 12 : cat === "eyes" || cat === "outfit" ? 8 : cat === "bottom" ? 6 : 1;
      combos *= count * colorMult;
    }
  }
  return combos;
}

export function formatComboCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M+`;
  if (n >= 1_000) return `${Math.round(n / 1_000).toLocaleString("es-ES")}K+`;
  return `${n.toLocaleString("es-ES")}`;
}

export function applyColorTuningToLayers(
  layers: RigLayer[],
  groupKey: ColorGroupKey,
  tuning: LayerColorTuning
): RigLayer[] {
  const group = ANIME_COLOR_GROUPS.find((g) => g.key === groupKey);
  if (!group) return layers;
  return layers.map((layer) => {
    if (!group.layerMatcher(layer.id)) return layer;
    return {
      ...layer,
      hueShift: tuning.hueShift,
      saturation: tuning.saturation,
      brightness: tuning.brightness,
      multiplyColor: tuning.multiplyColor ?? layer.multiplyColor,
    };
  });
}

export function extractColorTuningFromLayers(
  layers: RigLayer[]
): Partial<Record<ColorGroupKey, LayerColorTuning>> {
  const out: Partial<Record<ColorGroupKey, LayerColorTuning>> = {};
  for (const group of ANIME_COLOR_GROUPS) {
    const sample = layers.find((l) => group.layerMatcher(l.id));
    if (!sample) continue;
    const hueShift = sample.hueShift ?? 0;
    const saturation = sample.saturation ?? 1;
    const brightness = sample.brightness ?? 1;
    const multiplyColor = sample.multiplyColor ?? "#ffffff";
    if (hueShift !== 0 || saturation !== 1 || brightness !== 1 || multiplyColor.toLowerCase() !== "#ffffff") {
      out[group.key] = { hueShift, saturation, brightness, multiplyColor };
    }
  }
  return out;
}

export interface ExternalAssetPackManifest {
  packName: string;
  author?: string;
  targetBaseId?: string;
  asset_variants: AssetVariantCatalog;
}

/**
 * Merges an external JSON/folder Asset Pack into the active RigProject so creators
 * can scale to thousands of anime assets without rebuilding the desktop app.
 */
export function mergeAssetPackIntoProject(
  project: RigProject,
  pack: ExternalAssetPackManifest,
  resolveUrl: (relPath: string) => string
): { project: RigProject; addedCount: number } {
  const existing = project.assetVariants ?? {};
  const merged: AssetVariantCatalog = { ...existing };
  let addedCount = 0;

  const categories = Object.keys(pack.asset_variants) as Array<keyof AssetVariantCatalog>;
  for (const cat of categories) {
    const incoming = pack.asset_variants[cat];
    if (!incoming || incoming.length === 0) continue;
    const currentList = merged[cat] ? [...merged[cat]!] : [];
    const existingIds = new Set(currentList.map((i) => i.id));

    for (const opt of incoming) {
      const resolvedOverrides: Record<string, string> = {};
      for (const [layerId, relPath] of Object.entries(opt.overrides)) {
        resolvedOverrides[layerId] = /^https?:\/\/|^data:|^blob:|^\/models\/|^\/sample-/i.test(relPath)
          ? relPath
          : resolveUrl(relPath);
      }
      const id = existingIds.has(opt.id) ? `${pack.packName.toLowerCase().replace(/\W+/g, "_")}_${opt.id}` : opt.id;
      currentList.push({
        ...opt,
        id,
        pack: opt.pack ?? pack.packName,
        overrides: resolvedOverrides,
      });
      existingIds.add(id);
      addedCount++;
    }
    merged[cat] = currentList;
  }

  return {
    project: {
      ...project,
      assetVariants: enrichAssetCatalog(merged),
    },
    addedCount,
  };
}

import { RigProject } from "../types/rig";
import { loadBuiltInModel } from "../services/rigIO";

export interface CharacterTemplateDefinition {
  id: string;
  modelId: string;
  name: string;
  subtitle: string;
  category: "skin_base" | "fullbody" | "bust_female" | "bust_male";
  badge: string;
  assetSummary: string;
  combinationsLabel: string;
  description: string;
  canvas: { width: number; height: number };
  layerCount: number;
  accentColor: string;
  previewUrl: string;
  basePath: string;
  load: () => Promise<RigProject>;
}

export const CHARACTER_TEMPLATES: CharacterTemplateDefinition[] = [
  {
    id: "ansecedi",
    modelId: "ansecedi",
    name: "Ansecedi · Panda Streetwear Full Body",
    subtitle: "Modelo panda urbano cuerpo completo 11 capas · Gorra \"A\" desmontable",
    category: "fullbody",
    badge: "1530 × 2720 · 11 capas",
    assetSummary: "Gorra snapback \"A\" desmontable · Hoodie negro y esmeralda · Brazos animados · Lip-Sync A/O",
    combinationsLabel: "Rig 2.5D completo + colores WebGL en vivo",
    description:
      "Modelo exclusivo de Ansecedi: panda antropomórfico streetwear de cuerpo completo con gorra snapback bordada con la letra A (desmontable), hoodie negro y verde esmeralda, brazos articulados en hombros, parpadeo y lip-sync A/O.",
    canvas: { width: 1530, height: 2720 },
    layerCount: 11,
    accentColor: "#10b981",
    previewUrl: "/models/ansecedi/preview.png",
    basePath: "/models/ansecedi",
    load: () => loadBuiltInModel("ansecedi"),
  },
  {
    id: "raven",
    modelId: "raven",
    name: "Raven · Mago Arcano Full Body",
    subtitle: "Modelo masculino cuerpo completo 15 capas · Brazos y bastón arcano animados",
    category: "fullbody",
    badge: "1530 × 2720 · 15 capas",
    assetSummary: "Brazos independientes · Bastón lunar con pulso arcano · Sombrero desmontable · Física suave",
    combinationsLabel: "Rig 2.5D completo + colores WebGL en vivo",
    description:
      "Nuevo modelo anime masculino de cuerpo completo de Raven: sombrero arcano desmontable, cabello con física suave, brazos articulados en hombros, bastón lunar con brillo arcano animado, parpadeo y lip-sync A/O.",
    canvas: { width: 1530, height: 2720 },
    layerCount: 15,
    accentColor: "#7c3aed",
    previewUrl: "/models/raven/preview.png",
    basePath: "/models/raven",
    load: () => loadBuiltInModel("raven"),
  },
  {
    id: "base_anime_female",
    modelId: "base_anime_female",
    name: "Base Anime Femenina (Color Piel)",
    subtitle: "Maniquí Live2D 15 capas · Listo para personalizar",
    category: "skin_base",
    badge: "864 × 1152 · 15 capas",
    assetSummary: "21 peinados · 9 prendas · 7 accesorios · 5 ojos · 4 cejas",
    combinationsLabel: "500K+ combinaciones en vivo",
    description:
      "Base anime femenina color piel con cabeza y cuello separados limpiamente, ojos con clipping de pupilas, parpadeo, boca lip-sync y slots listos para cabello, ropa y accesorios.",
    canvas: { width: 864, height: 1152 },
    layerCount: 15,
    accentColor: "#ec4899",
    previewUrl: "/models/base_anime_female/preview.png",
    basePath: "/models/base_anime_female",
    load: () => loadBuiltInModel("base_anime_female"),
  },
  {
    id: "base_anime_male",
    modelId: "base_anime_male",
    name: "Base Anime Masculina (Color Piel)",
    subtitle: "Maniquí Live2D 15 capas · Listo para personalizar",
    category: "skin_base",
    badge: "864 × 1152 · 15 capas",
    assetSummary: "11 peinados · 7 prendas · 7 accesorios · 5 ojos · 4 cejas",
    combinationsLabel: "150K+ combinaciones en vivo",
    description:
      "Base anime masculina color piel con hombros atléticos, cuello limpio sin cortes, ojos shonen con clipping, parpadeo automático, lip-sync y slots modulares.",
    canvas: { width: 864, height: 1152 },
    layerCount: 15,
    accentColor: "#06b6d4",
    previewUrl: "/models/base_anime_male/preview.png",
    basePath: "/models/base_anime_male",
    load: () => loadBuiltInModel("base_anime_male"),
  },
  {
    id: "base_anime_chibi",
    modelId: "base_anime_chibi",
    name: "Base Anime Chibi (Color Piel)",
    subtitle: "Maniquí Chibi 15 capas · Listo para personalizar",
    category: "skin_base",
    badge: "1024 × 1024 · 15 capas",
    assetSummary: "21 peinados · 6 prendas · 7 accesorios · 5 ojos · 4 cejas",
    combinationsLabel: "300K+ combinaciones en vivo",
    description:
      "Base chibi anime 1:1 color piel de cuerpo completo con ojos grandes brillantes, parpadeo, lip-sync y estructura lista para vestir con cabello, trajes y accesorios.",
    canvas: { width: 1024, height: 1024 },
    layerCount: 15,
    accentColor: "#f472b6",
    previewUrl: "/models/base_anime_chibi/preview.png",
    basePath: "/models/base_anime_chibi",
    load: () => loadBuiltInModel("base_anime_chibi"),
  },
  {
    id: "zyru",
    modelId: "zyru",
    name: "Zyru · Anime Full Body",
    subtitle: "Modelo completo 16 capas · Catálogo masivo",
    category: "fullbody",
    badge: "1530 × 2720 · 16 capas",
    assetSummary: "47 peinados · 4 tops · 6 inferiores · 5 ojos · 7 accesorios",
    combinationsLabel: "500K+ combinaciones en vivo",
    description:
      "Modelo anime de cuerpo completo 100% riggeado con catálogo amplio de peinados, prendas, ojos con clipping y física de cabello 36×44.",
    canvas: { width: 1530, height: 2720 },
    layerCount: 16,
    accentColor: "#a855f7",
    previewUrl: "/models/zyru/preview_zyru_fullbody_v4.png",
    basePath: "/models/zyru",
    load: () => loadBuiltInModel("zyru"),
  },
  {
    id: "janima_short",
    modelId: "janima_short",
    name: "Janima · Anime Busto",
    subtitle: "Modelo completo 15 capas · Estilo Anime Idol",
    category: "bust_female",
    badge: "756 × 1344 · 15 capas",
    assetSummary: "9 peinados · 3 outfits · 5 ojos · 5 cejas · 4 accesorios",
    combinationsLabel: "60K+ combinaciones en vivo",
    description:
      "Modelo anime de medio cuerpo 100% riggeado con ojos separados, parpadeo automático, expresiones de sonrisa, lip-sync y recoloreado WebGL.",
    canvas: { width: 756, height: 1344 },
    layerCount: 15,
    accentColor: "#ec4899",
    previewUrl: "/models/janima_short/preview_short_hair.png",
    basePath: "/models/janima_short",
    load: () => loadBuiltInModel("janima_short"),
  },
  {
    id: "zhero_v3",
    modelId: "zhero_v3",
    name: "Zhero · Anime Masculino",
    subtitle: "Modelo completo 11 capas · Estilo Streetwear",
    category: "bust_male",
    badge: "864 × 1152 · 11 capas",
    assetSummary: "3 chaquetas/hoodies · 4 gorras + colores WebGL",
    combinationsLabel: "12K+ combinaciones en vivo",
    description:
      "Modelo anime masculino urbano 100% riggeado con parpadeo, lip-sync por micrófono, física de cabello, chaquetas intercambiables y recoloreado en vivo.",
    canvas: { width: 864, height: 1152 },
    layerCount: 11,
    accentColor: "#f97316",
    previewUrl: "/sample-zhero/preview_zhero_hair_clean.png",
    basePath: "/sample-zhero",
    load: () => loadBuiltInModel("zhero_v3"),
  },
];

export async function downloadStarterManifest(template: CharacterTemplateDefinition): Promise<void> {
  const res = await fetch(`${template.basePath}/layers_manifest.json`);
  if (!res.ok) return;
  const text = await res.text();
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${template.id}_layers_manifest.json`;
  a.click();
  URL.revokeObjectURL(url);
}

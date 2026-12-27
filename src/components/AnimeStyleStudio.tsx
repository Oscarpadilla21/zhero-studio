import React, { useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Download,
  FolderPlus,
  Palette,
  RotateCcw,
  Save,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  AssetStyleTheme,
  AssetVariantCatalog,
  CharacterPreset,
  ColorGroupKey,
  LayerColorTuning,
  RigProject,
} from "../types/rig";
import {
  NEUTRAL_COLOR_TUNING,
  STYLE_THEME_LABELS,
  countCatalogAssets,
  estimateTotalCombinations,
  formatComboCount,
  getColorGroupsForProject,
} from "../engine/animeAssetCatalog";

interface AnimeStyleStudioProps {
  project: RigProject;
  onApplyAssetVariant: (category: keyof AssetVariantCatalog, variantId: string) => void;
  onApplyColorTuning: (group: ColorGroupKey, tuning: LayerColorTuning) => void;
  onResetAllColors: () => void;
  onImportAssetPack: (files: FileList) => void;
  savedPresets: CharacterPreset[];
  onSavePreset: (name: string) => void;
  onApplyPreset: (preset: CharacterPreset) => void;
  onDeletePreset: (presetId: string) => void;
  onExportPresets: () => void;
  onImportPresets: (file: File) => void;
}

type StudioSection =
  | keyof AssetVariantCatalog
  | "colors"
  | "presets";

const CATEGORY_META: Array<{ key: keyof AssetVariantCatalog; label: string }> = [
  { key: "hair", label: "Cabello" },
  { key: "eyes", label: "Ojos" },
  { key: "brows", label: "Cejas" },
  { key: "outfit", label: "Ropa / Túnica" },
  { key: "bottom", label: "Inferior" },
  { key: "accessory", label: "Sombreros / Acc." },
  { key: "staff", label: "Bastones" },
];

export const AnimeStyleStudio: React.FC<AnimeStyleStudioProps> = ({
  project,
  onApplyAssetVariant,
  onApplyColorTuning,
  onResetAllColors,
  onImportAssetPack,
  savedPresets,
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
  onExportPresets,
  onImportPresets,
}) => {
  const availableCategories = useMemo(
    () =>
      CATEGORY_META.filter(
        (c) => (project.assetVariants?.[c.key]?.length ?? 0) > 0
      ),
    [project.assetVariants]
  );

  const [section, setSection] = useState<StudioSection>(
    availableCategories[0]?.key ?? "colors"
  );
  const [search, setSearch] = useState("");
  const [themeFilter, setThemeFilter] = useState<AssetStyleTheme | "all">("all");
  const [activeColorGroup, setActiveColorGroup] = useState<ColorGroupKey>("hair");
  const [presetName, setPresetName] = useState("");

  const importPresetsRef = useRef<HTMLInputElement | null>(null);
  const importPackRef = useRef<HTMLInputElement | null>(null);

  // Keep active section valid when switching models
  const resolvedSection: StudioSection =
    section === "colors" || section === "presets"
      ? section
      : availableCategories.some((c) => c.key === section)
      ? section
      : availableCategories[0]?.key ?? "colors";

  const totalAssets = useMemo(
    () => countCatalogAssets(project.assetVariants),
    [project.assetVariants]
  );
  const totalCombos = useMemo(
    () => formatComboCount(estimateTotalCombinations(project.assetVariants)),
    [project.assetVariants]
  );

  const activeItems = useMemo(() => {
    if (resolvedSection === "colors" || resolvedSection === "presets") return [];
    const list = project.assetVariants?.[resolvedSection] ?? [];
    const q = search.trim().toLowerCase();
    return list.filter((item) => {
      if (themeFilter !== "all" && item.theme !== themeFilter) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        (item.pack?.toLowerCase().includes(q) ?? false) ||
        (item.tags?.some((t) => t.toLowerCase().includes(q)) ?? false)
      );
    });
  }, [project.assetVariants, resolvedSection, search, themeFilter]);

  const colorGroups = useMemo(() => getColorGroupsForProject(project), [project]);

  const resolvedColorGroup: ColorGroupKey = colorGroups.some((g) => g.key === activeColorGroup)
    ? activeColorGroup
    : (colorGroups.find((g) => g.key === "outfit")?.key ?? colorGroups[0]?.key ?? "outfit");

  const currentColorGroupDef =
    colorGroups.find((g) => g.key === resolvedColorGroup) ?? colorGroups[0];

  const currentLayerSample = useMemo(
    () => (currentColorGroupDef ? project.layers.find((l) => currentColorGroupDef.layerMatcher(l.id)) : undefined),
    [project.layers, currentColorGroupDef]
  );

  const currentTuning: LayerColorTuning = {
    hueShift: currentLayerSample?.hueShift ?? 0,
    saturation: currentLayerSample?.saturation ?? 1,
    brightness: currentLayerSample?.brightness ?? 1,
    multiplyColor: currentLayerSample?.multiplyColor ?? "#ffffff",
  };

  const handleRandomize = () => {
    const v = project.assetVariants;
    if (v) {
      for (const cat of availableCategories) {
        const list = v[cat.key];
        if (list && list.length > 0) {
          const pick = list[Math.floor(Math.random() * list.length)];
          onApplyAssetVariant(cat.key, pick.id);
        }
      }
    }
    // Also pick a harmonious random anime color palette for the primary color group
    const primaryGroup = colorGroups.find((g) => g.key === "outfit") ?? colorGroups[0];
    if (primaryGroup) {
      const p = primaryGroup.palettes[Math.floor(Math.random() * primaryGroup.palettes.length)];
      onApplyColorTuning(primaryGroup.key, p.tuning);
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Top Studio Header + Combo Badge + Randomize + Pack Import */}
      <div className="bg-zinc-950/80 border border-zinc-800 rounded-xl p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-orange-400" />
              <span className="text-xs font-bold text-zinc-100">Studio Anime</span>
            </div>
            <p className="text-[10px] text-zinc-400 mt-0.5">
              {totalAssets} assets · <span className="text-orange-300 font-semibold">{totalCombos}</span> combinaciones
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleRandomize}
              title="Combinación anime aleatoria"
              className="flex items-center gap-1 text-[11px] bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/40 text-orange-200 px-2 py-1 rounded-lg transition cursor-pointer"
            >
              <Shuffle className="w-3 h-3" />
              Aleatorio
            </button>
            <button
              type="button"
              onClick={() => importPackRef.current?.click()}
              title="Importar carpeta Asset Pack (pack.json + PNGs) para añadir cientos de assets"
              className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
            <input
              ref={importPackRef}
              type="file"
              webkitdirectory="true"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onImportAssetPack(e.target.files);
                }
                e.target.value = "";
              }}
            />
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1 pt-0.5">
          {availableCategories.map((cat) => {
            const count = project.assetVariants?.[cat.key]?.length ?? 0;
            const active = resolvedSection === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setSection(cat.key)}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer flex items-center gap-1 ${
                  active
                    ? "bg-orange-500 text-zinc-950 font-semibold"
                    : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800 border border-zinc-800"
                }`}
              >
                {cat.label}
                <span className={`text-[9px] ${active ? "text-zinc-900/80" : "text-zinc-500"}`}>
                  {count}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setSection("colors")}
            className={`px-2 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer flex items-center gap-1 ${
              resolvedSection === "colors"
                ? "bg-fuchsia-500 text-zinc-950 font-semibold"
                : "bg-zinc-900 text-fuchsia-300 hover:bg-zinc-800 border border-fuchsia-500/30"
            }`}
          >
            <Palette className="w-3 h-3" />
            Colores
          </button>
          <button
            type="button"
            onClick={() => setSection("presets")}
            className={`px-2 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer flex items-center gap-1 ${
              resolvedSection === "presets"
                ? "bg-orange-500 text-zinc-950 font-semibold"
                : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800 border border-zinc-800"
            }`}
          >
            <Bookmark className="w-3 h-3" />
            Guardar ({savedPresets.length})
          </button>
        </div>
      </div>

      {/* ASSET CATALOG BROWSER (with thumbnails, search & style themes) */}
      {resolvedSection !== "colors" && resolvedSection !== "presets" && (
        <div className="space-y-2.5">
          {/* Search + Theme Filters */}
          <div className="space-y-1.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar estilo, color, pack..."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="flex gap-1 overflow-x-auto pb-0.5">
              {(Object.keys(STYLE_THEME_LABELS) as Array<AssetStyleTheme | "all">).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setThemeFilter(t)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition cursor-pointer whitespace-nowrap ${
                    themeFilter === t
                      ? "bg-zinc-200 text-zinc-950"
                      : "bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800"
                  }`}
                >
                  {STYLE_THEME_LABELS[t]}
                </button>
              ))}
            </div>
          </div>

          {/* Visual Thumbnail Grid */}
          {activeItems.length === 0 ? (
            <div className="text-center py-6 text-xs text-zinc-500 bg-zinc-950/50 border border-zinc-800/80 rounded-xl">
              No hay assets que coincidan con "{search || STYLE_THEME_LABELS[themeFilter]}".
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {activeItems.map((opt) => {
                const active = project.activeVariants?.[resolvedSection] === opt.id;
                const isEmptyAcc = /none/i.test(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onApplyAssetVariant(resolvedSection, opt.id)}
                    className={`group rounded-xl border overflow-hidden text-left transition cursor-pointer flex flex-col ${
                      active
                        ? "bg-orange-500/15 border-orange-500 ring-1 ring-orange-500/40"
                        : "bg-zinc-950/80 border-zinc-800 hover:border-zinc-600"
                    }`}
                  >
                    <div className="relative h-20 w-full bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.06),rgba(9,9,11,0.9))] flex items-center justify-center overflow-hidden border-b border-zinc-800/70">
                      {opt.thumbnail && !isEmptyAcc ? (
                        <img
                          src={opt.thumbnail}
                          alt={opt.label}
                          loading="lazy"
                          className="h-full w-full object-contain p-1 group-hover:scale-110 transition-transform duration-200"
                        />
                      ) : (
                        <span
                          className="w-7 h-7 rounded-full border border-white/20 shadow-inner"
                          style={{ backgroundColor: opt.swatch }}
                        />
                      )}
                      <span
                        className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full border border-black/50 shadow-sm"
                        style={{ backgroundColor: opt.swatch }}
                      />
                    </div>
                    <div className="px-2 py-1.5 flex items-center justify-between gap-1">
                      <span className="text-[11px] font-medium text-zinc-200 truncate">
                        {opt.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* LIVE WEBGL COLOR STUDIO */}
      {resolvedSection === "colors" && (
        <div className="space-y-3 bg-zinc-950/75 border border-zinc-800 rounded-xl p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-fuchsia-300 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" />
              Recoloreado WebGL en Vivo
            </span>
            <button
              type="button"
              onClick={onResetAllColors}
              className="flex items-center gap-1 text-[10px] text-zinc-400 hover:text-zinc-100 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded-md cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          {/* Target Layer Group Selector */}
          <div className="grid grid-cols-3 gap-1">
            {colorGroups.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => setActiveColorGroup(g.key)}
                className={`py-1.5 px-1.5 rounded-lg text-[10px] font-medium transition cursor-pointer truncate ${
                  resolvedColorGroup === g.key
                    ? "bg-fuchsia-500 text-zinc-950 font-semibold"
                    : "bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          {/* 1-Click Anime Color Palettes */}
          {currentColorGroupDef && (
          <div className="space-y-1.5">
            <span className="text-[10px] text-zinc-400 uppercase tracking-wider">
              Paletas Anime ({currentColorGroupDef.palettes.length})
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {currentColorGroupDef.palettes.map((pal) => (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => onApplyColorTuning(resolvedColorGroup, pal.tuning)}
                  title={pal.label}
                  className="flex flex-col items-center gap-1 p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-fuchsia-500/60 transition cursor-pointer"
                >
                  <span
                    className="w-5 h-5 rounded-full border border-white/25 shadow-sm"
                    style={{ backgroundColor: pal.swatch }}
                  />
                  <span className="text-[9px] text-zinc-300 truncate w-full text-center">
                    {pal.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
          )}

          {/* Fine HSL Sliders */}
          <div className="space-y-2.5 pt-2 border-t border-zinc-800/80">
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-zinc-400">Matiz (Hue)</span>
                <span className="font-mono text-zinc-300">{Math.round(currentTuning.hueShift)}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={currentTuning.hueShift}
                onChange={(e) =>
                  onApplyColorTuning(resolvedColorGroup, {
                    ...currentTuning,
                    hueShift: Number(e.target.value),
                  })
                }
                className="w-full accent-fuchsia-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-zinc-400">Saturación</span>
                <span className="font-mono text-zinc-300">
                  {Math.round(currentTuning.saturation * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.02}
                value={currentTuning.saturation}
                onChange={(e) =>
                  onApplyColorTuning(resolvedColorGroup, {
                    ...currentTuning,
                    saturation: Number(e.target.value),
                  })
                }
                className="w-full accent-fuchsia-500 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-zinc-400">Brillo</span>
                <span className="font-mono text-zinc-300">
                  {Math.round(currentTuning.brightness * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.5}
                step={0.02}
                value={currentTuning.brightness}
                onChange={(e) =>
                  onApplyColorTuning(resolvedColorGroup, {
                    ...currentTuning,
                    brightness: Number(e.target.value),
                  })
                }
                className="w-full accent-fuchsia-500 cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() => onApplyColorTuning(resolvedColorGroup, NEUTRAL_COLOR_TUNING)}
              className="w-full py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-300 transition cursor-pointer"
            >
              Restaurar color de {currentColorGroupDef.label}
            </button>
          </div>
        </div>
      )}

      {/* SAVED OUTFITS / PRESETS */}
      {resolvedSection === "presets" && (
        <section className="bg-zinc-950/70 border border-zinc-800 rounded-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-orange-300 flex items-center gap-1.5">
              <Bookmark className="w-3 h-3" />
              Outfits Guardados ({savedPresets.length})
            </h4>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onExportPresets}
                disabled={savedPresets.length === 0}
                title="Exportar combinaciones (.json)"
                className="p-1 rounded bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 text-zinc-300 transition cursor-pointer"
              >
                <Download className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => importPresetsRef.current?.click()}
                title="Importar combinaciones (.json)"
                className="p-1 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-300 transition cursor-pointer"
              >
                <Upload className="w-3 h-3" />
              </button>
              <input
                ref={importPresetsRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportPresets(file);
                  e.target.value = "";
                }}
              />
            </div>
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  onSavePreset(presetName);
                  setPresetName("");
                }
              }}
              placeholder="Nombre (ej. Idol Cyber)..."
              className="flex-1 min-w-0 bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
            />
            <button
              type="button"
              onClick={() => {
                onSavePreset(presetName);
                setPresetName("");
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-zinc-950 text-xs font-semibold transition cursor-pointer shrink-0"
            >
              <Save className="w-3 h-3" />
              Guardar
            </button>
          </div>

          {savedPresets.length === 0 ? (
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              Tu último look y colores WebGL se guardan automáticamente. Guarda aquí tus combinaciones favoritas para cambiarlas con un clic.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
              {savedPresets.map((preset) => (
                <div
                  key={preset.id}
                  className="flex items-center gap-1.5 bg-zinc-900/90 border border-zinc-800/90 hover:border-orange-500/50 rounded-lg px-2.5 py-2 transition"
                >
                  <button
                    type="button"
                    onClick={() => onApplyPreset(preset)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <span className="text-xs text-zinc-200 truncate font-medium block">
                      {preset.name}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePreset(preset.id)}
                    title="Eliminar preset"
                    className="p-1 text-zinc-500 hover:text-red-400 transition cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

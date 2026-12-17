import React, { useState } from "react";
import { Download, Layers, Loader2, Sparkles, X } from "lucide-react";
import {
  CHARACTER_TEMPLATES,
  CharacterTemplateDefinition,
  downloadStarterManifest,
} from "../engine/characterTemplates";

interface TemplatePickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelectTemplate: (template: CharacterTemplateDefinition) => Promise<void> | void;
}

const CATEGORY_FILTERS: Array<{ id: "all" | CharacterTemplateDefinition["category"]; label: string }> = [
  { id: "all", label: "Todas" },
  { id: "skin_base", label: "Bases Color Piel (3)" },
  { id: "fullbody", label: "Full Body" },
  { id: "bust_female", label: "Busto Femenino" },
  { id: "bust_male", label: "Busto Masculino" },
];

export const TemplatePickerModal: React.FC<TemplatePickerModalProps> = ({
  open,
  onClose,
  onSelectTemplate,
}) => {
  const [filter, setFilter] = useState<"all" | CharacterTemplateDefinition["category"]>("all");
  const [loadingId, setLoadingId] = useState<string | null>(null);

  if (!open) return null;

  const filtered =
    filter === "all"
      ? CHARACTER_TEMPLATES
      : CHARACTER_TEMPLATES.filter((t) => t.category === filter);

  const handlePick = async (tpl: CharacterTemplateDefinition) => {
    setLoadingId(tpl.id);
    try {
      await onSelectTemplate(tpl);
      onClose();
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500/25 to-fuchsia-500/25 border border-orange-500/40 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-orange-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-100">
                Bases Anime VTuber 2.5D · Personalización en Vivo
              </h2>
              <p className="text-xs text-zinc-400">
                Elige una base estilo anime con catálogo de estilos, recoloreado WebGL en tiempo real y soporte para packs de assets.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Bar */}
        <div className="px-5 py-2.5 border-b border-zinc-800/80 bg-zinc-900/40 flex items-center gap-1.5 overflow-x-auto">
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                filter === cat.id
                  ? "bg-orange-500 text-zinc-950 font-semibold"
                  : "bg-zinc-900 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 border border-zinc-800"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Anime Base Cards Grid */}
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto">
          {filtered.map((tpl) => {
            const isLoading = loadingId === tpl.id;
            return (
              <div
                key={tpl.id}
                className="group rounded-2xl bg-zinc-900/80 border border-zinc-800 hover:border-orange-500/60 overflow-hidden flex flex-col transition shadow-lg"
              >
                {/* Real Anime Portrait Preview */}
                <div className="relative h-52 bg-[radial-gradient(circle_at_50%_30%,rgba(249,115,22,0.12),rgba(9,9,11,0.95))] border-b border-zinc-800/80 flex items-center justify-center overflow-hidden">
                  <img
                    src={tpl.previewUrl}
                    alt={tpl.name}
                    className="h-full w-full object-contain object-top pt-2 group-hover:scale-105 transition-transform duration-300"
                  />
                  <span
                    className="absolute top-2.5 left-2.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-zinc-950/85 border border-zinc-700/80 text-zinc-200 backdrop-blur-sm"
                  >
                    {tpl.combinationsLabel}
                  </span>
                  <span
                    className="absolute bottom-2 right-2 text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-950/80 border border-zinc-800 text-zinc-400"
                  >
                    {tpl.badge}
                  </span>
                </div>

                {/* Details */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: tpl.accentColor }}
                      />
                      <h3 className="text-xs font-bold text-zinc-100 truncate">{tpl.name}</h3>
                    </div>
                    <p className="text-[11px] font-medium text-orange-300/90">{tpl.assetSummary}</p>
                    <p className="text-[11px] text-zinc-400 leading-relaxed line-clamp-2">
                      {tpl.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => handlePick(tpl)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-60 text-zinc-950 text-xs font-semibold transition cursor-pointer"
                    >
                      {isLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Layers className="w-3.5 h-3.5" />
                      )}
                      {isLoading ? "Cargando..." : "Personalizar base"}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadStarterManifest(tpl)}
                      title="Descargar layers_manifest.json de esta base para crear tus propios packs"
                      className="flex items-center justify-center gap-1 py-2 px-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs transition cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      JSON
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-zinc-900/60 border-t border-zinc-800 text-[11px] text-zinc-400 flex items-center justify-between gap-2">
          <span>
            Tip: Abre la pestaña <strong>Estilo</strong> para combinar assets, cambiar colores en tiempo real con WebGL o importar nuevos <strong>Packs de Assets</strong>.
          </span>
        </div>
      </div>
    </div>
  );
};

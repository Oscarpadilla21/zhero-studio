import React, { useRef } from "react";
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  ImagePlus,
  Layers,
  Link2,
  Scissors,
  Upload,
  Wind,
} from "lucide-react";
import { RigLayer, RigProject } from "../types/rig";

interface LayerPanelProps {
  project: RigProject;
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onUpdateLayer: (id: string, patch: Partial<RigLayer>) => void;
  onReplaceLayerImage: (id: string, file: File) => void;
  onReorderLayer: (id: string, delta: -1 | 1) => void;
  onImportFolder: (files: FileList) => void;
  onAddImageLayer: (file: File) => void;
  onExportRig: () => void;
}

export const LayerPanel: React.FC<LayerPanelProps> = ({
  project,
  selectedLayerId,
  onSelectLayer,
  onUpdateLayer,
  onReplaceLayerImage,
  onReorderLayer,
  onImportFolder,
  onAddImageLayer,
  onExportRig,
}) => {
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetIdRef = useRef<string | null>(null);

  // Display top-most draw order at the top of the panel
  const sorted = [...project.layers].sort((a, b) => b.zOrder - a.zOrder);

  return (
    <aside className="w-64 shrink-0 h-full bg-zinc-900/95 border-r border-zinc-800 flex flex-col">
      <div className="p-3 border-b border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200 uppercase tracking-wider">
          <Layers className="w-4 h-4 text-orange-400" />
          Capas ({project.layers.length})
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition cursor-pointer"
            title="Importar carpeta (layers_manifest.json o PNGs)"
          >
            <FolderOpen className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition cursor-pointer"
            title="Añadir capa PNG"
          >
            <ImagePlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onExportRig}
            className="p-1.5 rounded-lg bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 transition cursor-pointer"
            title="Exportar proyecto .rig25.json"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Hidden file inputs */}
        <input
          ref={folderInputRef}
          type="file"
          className="hidden"
          webkitdirectory=""
          multiple
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onImportFolder(e.target.files);
              e.target.value = "";
            }
          }}
        />
        <input
          ref={imageInputRef}
          type="file"
          accept="image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              onAddImageLayer(f);
              e.target.value = "";
            }
          }}
        />
        <input
          ref={replaceInputRef}
          type="file"
          accept="image/png,image/webp,image/svg+xml"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            const targetId = replaceTargetIdRef.current;
            if (f && targetId) {
              onReplaceLayerImage(targetId, f);
              e.target.value = "";
            }
          }}
        />
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {sorted.map((layer) => {
          const isSelected = layer.id === selectedLayerId;
          return (
            <div
              key={layer.id}
              onClick={() => onSelectLayer(layer.id)}
              className={`group rounded-xl px-2.5 py-2 border transition cursor-pointer flex items-center gap-2 ${
                isSelected
                  ? "bg-orange-500/15 border-orange-500/50 text-zinc-100"
                  : "bg-zinc-950/50 border-zinc-800/70 hover:border-zinc-700 text-zinc-300"
              }`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdateLayer(layer.id, { visible: !layer.visible });
                }}
                className="text-zinc-400 hover:text-zinc-100 transition cursor-pointer shrink-0"
                title={layer.visible ? "Ocultar capa" : "Mostrar capa"}
              >
                {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 opacity-40" />}
              </button>

              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium truncate">{layer.name}</div>
                <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-zinc-500">
                  <span className="font-mono">Z:{layer.zOrder}</span>
                  {layer.physics.enabled && (
                    <span className="inline-flex items-center gap-0.5 text-sky-400" title="Físicas activas">
                      <Wind className="w-2.5 h-2.5" />
                    </span>
                  )}
                  {layer.glue.enabled && (
                    <span className="inline-flex items-center gap-0.5 text-emerald-400" title="Glue activo">
                      <Link2 className="w-2.5 h-2.5" />
                    </span>
                  )}
                  {layer.clipMaskLayerId && (
                    <span className="inline-flex items-center gap-0.5 text-purple-400" title="Clipping Mask">
                      <Scissors className="w-2.5 h-2.5" />
                    </span>
                  )}
                  {layer.stateRole !== "none" && (
                    <span className="px-1 py-0 rounded bg-zinc-800 text-amber-300 font-mono text-[9px]">
                      {layer.stateRole}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    replaceTargetIdRef.current = layer.id;
                    replaceInputRef.current?.click();
                  }}
                  className="p-1 rounded hover:bg-orange-500/20 text-zinc-400 hover:text-orange-300 cursor-pointer"
                  title="Reemplazar imagen PNG de esta capa"
                >
                  <Upload className="w-3 h-3" />
                </button>
                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorderLayer(layer.id, 1);
                    }}
                    className="p-0.5 rounded hover:bg-zinc-700 text-zinc-400 hover:text-zinc-100 cursor-pointer"
                    title="Subir Z-Order"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorderLayer(layer.id, -1);
                    }}
                    className="p-0.5 rounded hover:bg-zinc-700 text-zinc-400 hover:text-zinc-100 cursor-pointer"
                    title="Bajar Z-Order"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};

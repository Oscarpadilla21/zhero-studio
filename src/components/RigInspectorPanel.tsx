import React, { useState } from "react";
import {
  Activity,
  Camera,
  Eye,
  Mic,
  MicOff,
  RotateCcw,
  Shirt,
  Sliders,
  Sparkles,
  Wand2,
  Wrench,
} from "lucide-react";
import {
  AssetVariantCatalog,
  BackgroundMode,
  CharacterPreset,
  ColorGroupKey,
  LayerColorTuning,
  LayerStateRole,
  RigLayer,
  RigProject,
} from "../types/rig";
import { synthesizeFourCorners } from "../engine/defaultZheroRig";
import { AnimeStyleStudio } from "./AnimeStyleStudio";

interface RigInspectorPanelProps {
  project: RigProject;
  selectedLayer: RigLayer | null;
  onUpdateParam: (paramId: string, value: number) => void;
  onResetParams: () => void;
  onSelectExpression: (exprId: string) => void;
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
  onUpdateLayer: (layerId: string, patch: Partial<RigLayer>) => void;
  onTriggerBlink: () => void;
  trackingEnabled: boolean;
  onToggleTracking: () => void;
  autoBlinkEnabled: boolean;
  onToggleAutoBlink: () => void;
  autoBreathEnabled: boolean;
  onToggleAutoBreath: () => void;
  physicsEnabled: boolean;
  onTogglePhysics: () => void;
  lipSyncEnabled: boolean;
  onToggleLipSync: () => void;
  lipSensitivity: number;
  onChangeLipSensitivity: (v: number) => void;
  mouthScale: number;
  onChangeMouthScale: (v: number) => void;
  micLevel: number;
  bgMode: BackgroundMode;
  onChangeBgMode: (mode: BackgroundMode) => void;
}

export const RigInspectorPanel: React.FC<RigInspectorPanelProps> = ({
  project,
  selectedLayer,
  onUpdateParam,
  onResetParams,
  onSelectExpression,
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
  onUpdateLayer,
  onTriggerBlink,
  trackingEnabled,
  onToggleTracking,
  autoBlinkEnabled,
  onToggleAutoBlink,
  autoBreathEnabled,
  onToggleAutoBreath,
  physicsEnabled,
  onTogglePhysics,
  lipSyncEnabled,
  onToggleLipSync,
  lipSensitivity,
  onChangeLipSensitivity,
  mouthScale,
  onChangeMouthScale,
  micLevel,
  bgMode,
  onChangeBgMode,
}) => {
  const [tab, setTab] = useState<"style" | "params" | "rig" | "obs">("style");
  const [warpCornerFeedback, setWarpCornerFeedback] = useState<string | null>(null);

  const handleAuto4Corners = () => {
    if (!selectedLayer) return;
    const updated = synthesizeFourCorners(selectedLayer.keyforms);
    onUpdateLayer(selectedLayer.id, { keyforms: updated });
    setWarpCornerFeedback("4 esquinas generadas");
    setTimeout(() => setWarpCornerFeedback(null), 1800);
  };

  const scaleLayerWarp = (factor: number) => {
    if (!selectedLayer) return;
    const scaleGrid = (g: typeof selectedLayer.keyforms.left) =>
      g.map((pt) => ({ x: pt.x * factor, y: pt.y * factor })) as typeof g;
    const nextKf = synthesizeFourCorners({
      ...selectedLayer.keyforms,
      left: scaleGrid(selectedLayer.keyforms.left),
      right: scaleGrid(selectedLayer.keyforms.right),
      up: scaleGrid(selectedLayer.keyforms.up),
      down: scaleGrid(selectedLayer.keyforms.down),
    });
    onUpdateLayer(selectedLayer.id, { keyforms: nextKf });
  };

  return (
    <aside className="w-80 shrink-0 h-full bg-zinc-900/95 border-l border-zinc-800 flex flex-col">
      {/* Tabs */}
      <div className="p-2 border-b border-zinc-800 grid grid-cols-4 gap-1">
        <button
          type="button"
          onClick={() => setTab("style")}
          className={`flex items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-medium transition cursor-pointer ${
            tab === "style" ? "bg-orange-500 text-zinc-950" : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          }`}
        >
          <Shirt className="w-3.5 h-3.5" />
          Estilo
        </button>
        <button
          type="button"
          onClick={() => setTab("params")}
          className={`flex items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-medium transition cursor-pointer ${
            tab === "params" ? "bg-orange-500 text-zinc-950" : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          Cara
        </button>
        <button
          type="button"
          onClick={() => setTab("rig")}
          className={`flex items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-medium transition cursor-pointer ${
            tab === "rig" ? "bg-orange-500 text-zinc-950" : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          }`}
        >
          <Wrench className="w-3.5 h-3.5" />
          Rig
        </button>
        <button
          type="button"
          onClick={() => setTab("obs")}
          className={`flex items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-medium transition cursor-pointer ${
            tab === "obs" ? "bg-orange-500 text-zinc-950" : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          OBS
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
        {/* TAB 0: ANIME STYLE STUDIO (ASSETS + WEBGL COLORS + PACKS + PRESETS) */}
        {tab === "style" && (
          <AnimeStyleStudio
            project={project}
            onApplyAssetVariant={onApplyAssetVariant}
            onApplyColorTuning={onApplyColorTuning}
            onResetAllColors={onResetAllColors}
            onImportAssetPack={onImportAssetPack}
            savedPresets={savedPresets}
            onSavePreset={onSavePreset}
            onApplyPreset={onApplyPreset}
            onDeletePreset={onDeletePreset}
            onExportPresets={onExportPresets}
            onImportPresets={onImportPresets}
          />
        )}
        {/* TAB 1: PARAMETERS & EXPRESSIONS */}
        {tab === "params" && (
          <>
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                  Expresiones (15)
                </h3>
                <button
                  type="button"
                  onClick={onTriggerBlink}
                  className="text-[11px] px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3 h-3 text-orange-400" />
                  Parpadear
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {project.expressions.map((expr) => (
                  <button
                    key={expr.id}
                    type="button"
                    onClick={() => onSelectExpression(expr.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border text-left flex items-center justify-between transition cursor-pointer ${
                      project.activeExpressionId === expr.id
                        ? "bg-orange-500/20 border-orange-500/60 text-orange-200"
                        : "bg-zinc-950/60 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                    }`}
                  >
                    <span className="truncate">{expr.name}</span>
                    <span className="text-[10px] font-mono text-zinc-500">[{expr.hotkey}]</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">Parámetros Live2D (06)</h3>
                <button
                  type="button"
                  onClick={onResetParams}
                  className="text-[11px] text-zinc-400 hover:text-orange-300 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </div>
              <div className="space-y-3">
                {project.parameters.map((p) => (
                  <div key={p.id} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-zinc-300">{p.name}</span>
                      <span className="font-mono text-zinc-400">{p.value.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={p.min}
                      max={p.max}
                      step={(p.max - p.min) / 100}
                      value={p.value}
                      onChange={(e) => onUpdateParam(p.id, parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* TAB 2: RIG EDITOR (ALL 16 LIVE2D TECHNIQUES) */}
        {tab === "rig" && (
          <>
            {!selectedLayer ? (
              <div className="text-xs text-zinc-400 py-8 text-center">
                Selecciona una capa en el panel izquierdo para editar su rig 2.5D.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-zinc-950/70 border border-zinc-800 rounded-xl p-3">
                  <div className="text-xs font-semibold text-orange-300 truncate">{selectedLayer.name}</div>
                  <div className="text-[10px] text-zinc-500 font-mono mt-0.5">ID: {selectedLayer.id}</div>
                </div>

                {/* 03 Art Mesh */}
                <section className="space-y-2 border-b border-zinc-800/80 pb-3.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                      03 · Art Mesh (Subdivisión)
                    </h4>
                    <span className="text-[10px] font-mono text-zinc-500">
                      {selectedLayer.meshCols * selectedLayer.meshRows * 2} tris
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="text-[11px] text-zinc-400 space-y-1">
                      <span>Columnas: {selectedLayer.meshCols}</span>
                      <input
                        type="range"
                        min={2}
                        max={64}
                        value={selectedLayer.meshCols}
                        onChange={(e) => onUpdateLayer(selectedLayer.id, { meshCols: Number(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                    <label className="text-[11px] text-zinc-400 space-y-1">
                      <span>Filas: {selectedLayer.meshRows}</span>
                      <input
                        type="range"
                        min={2}
                        max={64}
                        value={selectedLayer.meshRows}
                        onChange={(e) => onUpdateLayer(selectedLayer.id, { meshRows: Number(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                  </div>
                </section>

                {/* 04, 07, 08 Warp Deformer & 4-Corner Auto-Gen */}
                <section className="space-y-2 border-b border-zinc-800/80 pb-3.5">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                    04/07/08 · Warp Deformer &amp; 4 Esquinas
                  </h4>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => scaleLayerWarp(1.15)}
                      className="flex-1 text-[11px] bg-zinc-800 hover:bg-zinc-700 text-zinc-200 py-1.5 rounded-lg cursor-pointer"
                    >
                      +15% Profundidad 2.5D
                    </button>
                    <button
                      type="button"
                      onClick={() => scaleLayerWarp(0.85)}
                      className="flex-1 text-[11px] bg-zinc-800 hover:bg-zinc-700 text-zinc-200 py-1.5 rounded-lg cursor-pointer"
                    >
                      -15% Suavizar
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleAuto4Corners}
                    className="w-full flex items-center justify-center gap-1.5 text-xs font-medium bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/40 text-orange-200 py-1.5 rounded-lg transition cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    {warpCornerFeedback || "Autogenerar 4 Esquinas (Bilineal)"}
                  </button>
                </section>

                {/* 05 Rotation Deformer & Parallax */}
                <section className="space-y-2 border-b border-zinc-800/80 pb-3.5">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                    05 · Rotation Deformer &amp; Pivote
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-zinc-400">
                      Pivote X: {Math.round(selectedLayer.pivot.x)}px
                      <input
                        type="range"
                        min={0}
                        max={project.canvas.width}
                        value={selectedLayer.pivot.x}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            pivot: { ...selectedLayer.pivot, x: Number(e.target.value) },
                          })
                        }
                        className="w-full"
                      />
                    </label>
                    <label className="text-[11px] text-zinc-400">
                      Pivote Y: {Math.round(selectedLayer.pivot.y)}px
                      <input
                        type="range"
                        min={0}
                        max={project.canvas.height}
                        value={selectedLayer.pivot.y}
                        onChange={(e) =>
                          onUpdateLayer(selectedLayer.id, {
                            pivot: { ...selectedLayer.pivot, y: Number(e.target.value) },
                          })
                        }
                        className="w-full"
                      />
                    </label>
                    <label className="text-[11px] text-zinc-400">
                      Parallax X: {selectedLayer.depthX}
                      <input
                        type="range"
                        min={-40}
                        max={45}
                        value={selectedLayer.depthX}
                        onChange={(e) => onUpdateLayer(selectedLayer.id, { depthX: Number(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                    <label className="text-[11px] text-zinc-400">
                      Parallax Y: {selectedLayer.depthY}
                      <input
                        type="range"
                        min={-30}
                        max={35}
                        value={selectedLayer.depthY}
                        onChange={(e) => onUpdateLayer(selectedLayer.id, { depthY: Number(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                  </div>
                </section>

                {/* 09 Physics Simulation */}
                <section className="space-y-2 border-b border-zinc-800/80 pb-3.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                      09 · Física de Péndulo (Pelo/Accesorios)
                    </h4>
                    <input
                      type="checkbox"
                      checked={selectedLayer.physics.enabled}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          physics: { ...selectedLayer.physics, enabled: e.target.checked },
                        })
                      }
                      className="cursor-pointer"
                    />
                  </div>
                  {selectedLayer.physics.enabled && (
                    <div className="space-y-2 pt-1">
                      <label className="block text-[11px] text-zinc-400">
                        Amplitud: {selectedLayer.physics.amplitude}
                        <input
                          type="range"
                          min={2}
                          max={60}
                          value={selectedLayer.physics.amplitude}
                          onChange={(e) =>
                            onUpdateLayer(selectedLayer.id, {
                              physics: { ...selectedLayer.physics, amplitude: Number(e.target.value) },
                            })
                          }
                          className="w-full"
                        />
                      </label>
                      <label className="block text-[11px] text-zinc-400">
                        Rigidez (Stiffness): {selectedLayer.physics.stiffness.toFixed(2)}
                        <input
                          type="range"
                          min={0.02}
                          max={0.35}
                          step={0.01}
                          value={selectedLayer.physics.stiffness}
                          onChange={(e) =>
                            onUpdateLayer(selectedLayer.id, {
                              physics: { ...selectedLayer.physics, stiffness: Number(e.target.value) },
                            })
                          }
                          className="w-full"
                        />
                      </label>
                      <label className="block text-[11px] text-zinc-400">
                        Amortiguación (Damping): {selectedLayer.physics.damping.toFixed(2)}
                        <input
                          type="range"
                          min={0.72}
                          max={0.97}
                          step={0.01}
                          value={selectedLayer.physics.damping}
                          onChange={(e) =>
                            onUpdateLayer(selectedLayer.id, {
                              physics: { ...selectedLayer.physics, damping: Number(e.target.value) },
                            })
                          }
                          className="w-full"
                        />
                      </label>
                    </div>
                  )}
                </section>

                {/* 10 Glue & 11 Clipping Mask & 13/14 State Role */}
                <section className="space-y-2.5 border-b border-zinc-800/80 pb-3.5">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                    10/11/13 · Glue, Clipping &amp; Rol
                  </h4>

                  <div className="flex items-center justify-between text-[11px] text-zinc-300">
                    <span>10 · Glue (Pegar costura)</span>
                    <input
                      type="checkbox"
                      checked={selectedLayer.glue.enabled}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          glue: { ...selectedLayer.glue, enabled: e.target.checked },
                        })
                      }
                      className="cursor-pointer"
                    />
                  </div>
                  {selectedLayer.glue.enabled && (
                    <select
                      value={selectedLayer.glue.targetLayerId || ""}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          glue: { ...selectedLayer.glue, targetLayerId: e.target.value || null },
                        })
                      }
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-xs text-zinc-200"
                    >
                      <option value="">-- Capa destino Glue --</option>
                      {project.layers
                        .filter((l) => l.id !== selectedLayer.id)
                        .map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                    </select>
                  )}

                  <label className="block text-[11px] text-zinc-400 space-y-1">
                    <span>11 · Clipping Mask (Stencil WebGL)</span>
                    <select
                      value={selectedLayer.clipMaskLayerId || ""}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          clipMaskLayerId: e.target.value || null,
                        })
                      }
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-xs text-zinc-200"
                    >
                      <option value="">Sin máscara</option>
                      {project.layers
                        .filter((l) => l.id !== selectedLayer.id)
                        .map((l) => (
                          <option key={l.id} value={l.id}>
                            Recortar dentro de: {l.name}
                          </option>
                        ))}
                    </select>
                  </label>

                  <label className="block text-[11px] text-zinc-400 space-y-1">
                    <span>13/14 · Rol Parpadeo / Lip-Sync</span>
                    <select
                      value={selectedLayer.stateRole}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, {
                          stateRole: e.target.value as LayerStateRole,
                        })
                      }
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-xs text-zinc-200"
                    >
                      <option value="none">Ninguno (siempre visible)</option>
                      <option value="eyes_open">Ojos Abiertos (1 capa)</option>
                      <option value="eyes_sclera">Esclerótica (Máscara Clipping)</option>
                      <option value="eyes_iris">Pupilas / Iris (Recortadas)</option>
                      <option value="eyes_lashes">Pestañas / Párpados</option>
                      <option value="eyes_closed">Ojos Cerrados (Parpadeo)</option>
                      <option value="eyes_happy">Ojos Felices (^ ^)</option>
                      <option value="mouth_closed">Boca Cerrada</option>
                      <option value="mouth_open_a">Boca Abierta (A)</option>
                      <option value="mouth_open_o">Boca Abierta (O)</option>
                      <option value="mouth_happy">Boca Feliz (:D)</option>
                    </select>
                  </label>
                </section>

                {/* 16 Multiply & Screen Color */}
                <section className="space-y-2">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                    16 · Color Multiply &amp; Screen
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-[11px] text-zinc-300">
                      <span>Multiply</span>
                      <input
                        type="color"
                        value={selectedLayer.multiplyColor}
                        onChange={(e) => onUpdateLayer(selectedLayer.id, { multiplyColor: e.target.value })}
                        className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-[11px] text-zinc-300">
                      <span>Screen</span>
                      <input
                        type="color"
                        value={selectedLayer.screenColor}
                        onChange={(e) => onUpdateLayer(selectedLayer.id, { screenColor: e.target.value })}
                        className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                  </div>
                  <label className="block text-[11px] text-zinc-400">
                    Intensidad Screen: {Math.round(selectedLayer.screenStrength * 100)}%
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={selectedLayer.screenStrength}
                      onChange={(e) => onUpdateLayer(selectedLayer.id, { screenStrength: Number(e.target.value) })}
                      className="w-full"
                    />
                  </label>
                </section>
              </div>
            )}
          </>
        )}

        {/* TAB 3: LIVE TRACKING, LIP-SYNC & OBS */}
        {tab === "obs" && (
          <div className="space-y-5">
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-orange-400" />
                Automatización &amp; Tracking
              </h3>

              {[
                { label: "Seguimiento 2.5D con puntero", checked: trackingEnabled, onToggle: onToggleTracking },
                { label: "Auto-parpadeo natural (13)", checked: autoBlinkEnabled, onToggle: onToggleAutoBlink },
                { label: "Respiración automática", checked: autoBreathEnabled, onToggle: onToggleAutoBreath },
                { label: "Físicas de cabello/ropa (09)", checked: physicsEnabled, onToggle: onTogglePhysics },
              ].map((item) => (
                <label
                  key={item.label}
                  className="flex items-center justify-between bg-zinc-950/70 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs text-zinc-200 cursor-pointer"
                >
                  <span>{item.label}</span>
                  <input type="checkbox" checked={item.checked} onChange={item.onToggle} className="cursor-pointer" />
                </label>
              ))}
            </section>

            {/* 14 Lip-Sync */}
            <section className="space-y-2.5 border-t border-zinc-800 pt-4">
              <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                14 · Lip-Sync por Micrófono
              </h3>
              <button
                type="button"
                onClick={onToggleLipSync}
                className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  lipSyncEnabled
                    ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                    : "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                }`}
              >
                {lipSyncEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                {lipSyncEnabled ? "Micrófono Lip-Sync Activo" : "Activar Micrófono Lip-Sync"}
              </button>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-zinc-400">
                  <span>Nivel de voz</span>
                  <span className="font-mono">{Math.round(micLevel * 100)}%</span>
                </div>
                <div className="w-full h-2 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-orange-400 transition-all duration-75"
                    style={{ width: `${Math.min(100, Math.round(micLevel * 100))}%` }}
                  />
                </div>
              </div>

              <label className="block text-[11px] text-zinc-400">
                Sensibilidad Mic: {lipSensitivity.toFixed(1)}x
                <input
                  type="range"
                  min={0.5}
                  max={5.0}
                  step={0.1}
                  value={lipSensitivity}
                  onChange={(e) => onChangeLipSensitivity(Number(e.target.value))}
                  className="w-full"
                />
              </label>

              <label className="block text-[11px] text-zinc-400">
                Tamaño de boca al hablar: {Math.round(mouthScale * 100)}%
                <input
                  type="range"
                  min={0.45}
                  max={1.4}
                  step={0.05}
                  value={mouthScale}
                  onChange={(e) => onChangeMouthScale(Number(e.target.value))}
                  className="w-full"
                />
              </label>
            </section>

            {/* OBS Background Output */}
            <section className="space-y-2.5 border-t border-zinc-800 pt-4">
              <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                Salida para OBS Studio
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: "studio", label: "Estudio Oscuro" },
                    { id: "chroma_green", label: "Chroma Verde" },
                    { id: "chroma_blue", label: "Chroma Azul" },
                    { id: "transparent", label: "Transparente" },
                  ] as const
                ).map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => onChangeBgMode(bg.id)}
                    className={`py-2 px-2.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      bgMode === bg.id
                        ? "bg-orange-500/20 border-orange-500 text-orange-200"
                        : "bg-zinc-950/70 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                Usa el botón <strong>OBS</strong> en la barra superior del visor para ocultar todos los paneles y capturar al personaje limpio.
              </p>
            </section>
          </div>
        )}
      </div>
    </aside>
  );
};

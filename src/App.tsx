import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, LayoutTemplate, LogOut, RefreshCw, Shield, Sparkles } from "lucide-react";
import { AuthSession } from "./types/auth";
import { invoke } from "@tauri-apps/api/core";
import pkg from "../package.json";
import {
  AssetVariantCatalog,
  BackgroundMode,
  CameraViewPreset,
  CharacterPreset,
  ColorGroupKey,
  EditorOverlayMode,
  LayerColorTuning,
  RigLayer,
  RigProject,
  TrackingMode,
} from "./types/rig";
import { logoutSession, verifyStoredSession } from "./services/authService";
import { checkForAppUpdate, UpdateInfo } from "./services/updaterService";
import {
  createLayerFromImageFile,
  exportRigJson,
  getAllowedModelsForUser,
  importAssetPackFolder,
  importManifestFolder,
  loadBuiltInModel,
} from "./services/rigIO";
import {
  applyColorTuningToLayers,
  extractColorTuningFromLayers,
} from "./engine/animeAssetCatalog";
import {
  applySavedStateToRig,
  exportPresetsJson,
  loadLastActiveModelId,
  loadLastModelState,
  loadPresetsForModel,
  saveLastActiveModelId,
  saveLastModelState,
  savePresetsForModel,
} from "./services/presetStorage";
import { RigEngine } from "./engine/RigEngine";
import { LipSyncAnalyzer } from "./engine/LipSync";
import { LoginScreen } from "./components/LoginScreen";
import { UpdateBanner } from "./components/UpdateBanner";
import { LayerPanel } from "./components/LayerPanel";
import { ViewportCanvas } from "./components/ViewportCanvas";
import { RigInspectorPanel } from "./components/RigInspectorPanel";
import { TemplatePickerModal } from "./components/TemplatePickerModal";
import { CharacterTemplateDefinition } from "./engine/characterTemplates";

export const App: React.FC = () => {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const [project, setProject] = useState<RigProject | null>(null);
  const [activeModelId, setActiveModelId] = useState<string>(() => loadLastActiveModelId() || "ansecedi");
  const loadedModelIdRef = useRef<string | null>(null);
  const [savedPresets, setSavedPresets] = useState<CharacterPreset[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [cameraView, setCameraView] = useState<CameraViewPreset>("full_body");
  const [modelYawDeg, setModelYawDeg] = useState<number>(0);

  const availableModels = useMemo(
    () => getAllowedModelsForUser(session?.user.allowedModels, session?.user.role),
    [session]
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [trackingEnabled, setTrackingEnabled] = useState(true);
  const [trackingMode, setTrackingMode] = useState<TrackingMode>("global_mouse");
  const [floatingAlwaysOnTop, setFloatingAlwaysOnTop] = useState(false);
  const [prevBgBeforeObs, setPrevBgBeforeObs] = useState<BackgroundMode>("studio");
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const modelMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!modelMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [modelMenuOpen]);
  const [autoBlinkEnabled, setAutoBlinkEnabled] = useState(true);
  const [autoBreathEnabled, setAutoBreathEnabled] = useState(true);
  const [physicsEnabled, setPhysicsEnabled] = useState(true);
  const [lipSyncEnabled, setLipSyncEnabled] = useState(false);
  const [lipSensitivity, setLipSensitivity] = useState(2.2);
  const [mouthScale, setMouthScale] = useState(0.85);
  const [micLevel, setMicLevel] = useState(0);
  const [bgMode, setBgMode] = useState<BackgroundMode>("studio");
  const [overlayMode, setOverlayMode] = useState<EditorOverlayMode>("none");
  const [obsCleanMode, setObsCleanMode] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);

  const engine = useMemo(() => new RigEngine(), []);
  const lipSync = useMemo(() => new LipSyncAnalyzer(), []);

  // Sync engine toggles
  useEffect(() => {
    engine.autoBlinkEnabled = autoBlinkEnabled;
    engine.autoBreathEnabled = autoBreathEnabled;
    engine.physicsEnabled = physicsEnabled;
  }, [engine, autoBlinkEnabled, autoBreathEnabled, physicsEnabled]);

  // Verify saved closed-auth session on boot
  useEffect(() => {
    verifyStoredSession()
      .then((s) => setSession(s))
      .finally(() => setCheckingAuth(false));
  }, []);

  // Check for signed GitHub Release updates after login
  useEffect(() => {
    if (!session) return;
    checkForAppUpdate().then((info) => {
      if (info) setUpdateInfo(info);
    });
  }, [session]);

  // Load last used (or first allowed) built-in character for the logged-in user
  useEffect(() => {
    if (!session || project) return;
    const savedLastId = loadLastActiveModelId();
    const preferredId =
      savedLastId && availableModels.some((m) => m.id === savedLastId)
        ? savedLastId
        : availableModels.some((m) => m.id === activeModelId)
        ? activeModelId
        : availableModels[0]?.id || "ansecedi";
    loadBuiltInModel(preferredId)
      .then((rig) => {
        const saved = loadLastModelState(preferredId);
        const hydrated = saved ? applySavedStateToRig(rig, saved) : rig;
        if (saved?.cameraView) setCameraView(saved.cameraView);
        if (saved?.bgMode) setBgMode(saved.bgMode);
        loadedModelIdRef.current = preferredId;
        setActiveModelId(preferredId);
        saveLastActiveModelId(preferredId);
        setProject(hydrated);
        setSavedPresets(loadPresetsForModel(preferredId));
        setSelectedLayerId(hydrated.layers[0]?.id ?? null);
      })
      .catch((err) => {
        setStatusMsg(err instanceof Error ? err.message : "Error cargando modelo");
      });
  }, [session, project, activeModelId, availableModels]);

  // Auto-save active character state (outfit, hair, expression, camera, bg, params) per model
  useEffect(() => {
    if (!project || loadedModelIdRef.current !== activeModelId) return;
    const paramValues: Record<string, number> = {};
    for (const p of project.parameters) {
      paramValues[p.id] = p.value;
    }
    saveLastModelState(activeModelId, {
      activeVariants: project.activeVariants,
      colorTuning: extractColorTuningFromLayers(project.layers),
      activeExpressionId: project.activeExpressionId,
      cameraView,
      bgMode,
      paramValues,
      updatedAt: Date.now(),
    });
  }, [activeModelId, project, cameraView, bgMode]);

  const handleSelectBuiltInModel = async (modelId: string) => {
    try {
      const rig = await loadBuiltInModel(modelId);
      const saved = loadLastModelState(modelId);
      const hydrated = saved ? applySavedStateToRig(rig, saved) : rig;
      if (saved?.cameraView) setCameraView(saved.cameraView);
      if (saved?.bgMode) setBgMode(saved.bgMode);
      loadedModelIdRef.current = modelId;
      setActiveModelId(modelId);
      saveLastActiveModelId(modelId);
      setProject(hydrated);
      setSavedPresets(loadPresetsForModel(modelId));
      setSelectedLayerId(hydrated.layers[0]?.id ?? null);
      engine.resetPhysics();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Error cambiando modelo");
    }
  };

  const handleSavePreset = (name: string) => {
    if (!project) return;
    const cleanName = name.trim() || `Outfit ${savedPresets.length + 1}`;
    const paramValues: Record<string, number> = {};
    for (const p of project.parameters) {
      paramValues[p.id] = p.value;
    }
    const newPreset: CharacterPreset = {
      id: `preset_${Date.now()}`,
      name: cleanName,
      modelId: activeModelId,
      activeVariants: project.activeVariants ? { ...project.activeVariants } : undefined,
      colorTuning: extractColorTuningFromLayers(project.layers),
      activeExpressionId: project.activeExpressionId,
      cameraView,
      bgMode,
      paramValues,
      updatedAt: Date.now(),
    };
    const next = [newPreset, ...savedPresets];
    setSavedPresets(next);
    savePresetsForModel(activeModelId, next);
    setStatusMsg(`Outfit "${cleanName}" guardado.`);
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const handleApplyPreset = (preset: CharacterPreset) => {
    setProject((prev) => (prev ? applySavedStateToRig(prev, preset) : prev));
    if (preset.cameraView) setCameraView(preset.cameraView);
    if (preset.bgMode) setBgMode(preset.bgMode);
    setStatusMsg(`Preset "${preset.name}" aplicado.`);
    setTimeout(() => setStatusMsg(null), 2000);
  };

  const handleDeletePreset = (presetId: string) => {
    const next = savedPresets.filter((p) => p.id !== presetId);
    setSavedPresets(next);
    savePresetsForModel(activeModelId, next);
  };

  const handleExportPresets = () => {
    if (savedPresets.length === 0) return;
    exportPresetsJson(activeModelId, savedPresets);
  };

  const handleImportPresets = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) throw new Error("Formato de presets inválido.");
      const imported = parsed.filter((p): p is CharacterPreset => p && typeof p.name === "string");
      const merged = [
        ...imported.map((p, idx) => ({ ...p, id: p.id || `imp_${Date.now()}_${idx}`, modelId: activeModelId })),
        ...savedPresets,
      ];
      setSavedPresets(merged);
      savePresetsForModel(activeModelId, merged);
      setStatusMsg(`${imported.length} preset(s) importados.`);
      setTimeout(() => setStatusMsg(null), 2500);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Error importando presets.");
      setTimeout(() => setStatusMsg(null), 3000);
    }
  };

  // Global hotkeys (1-5 expressions, Space blink, Escape exit OBS clean mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === "Space") {
        e.preventDefault();
        engine.triggerBlink();
      } else if (e.code === "Escape" && obsCleanMode) {
        setObsCleanMode(false);
      } else if (project && ["1", "2", "3", "4", "5", "6"].includes(e.key)) {
        const expr = project.expressions.find((x) => x.hotkey === e.key);
        if (expr) {
          setProject((prev) => (prev ? { ...prev, activeExpressionId: expr.id } : prev));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [engine, project, obsCleanMode]);

  // Cleanup mic on unmount
  useEffect(() => {
    return () => lipSync.stop();
  }, [lipSync]);

  const handleManualUpdateCheck = async () => {
    setCheckingUpdate(true);
    try {
      const info = await checkForAppUpdate();
      if (info) {
        setUpdateInfo(info);
      } else {
        setStatusMsg(`Ya tienes la última versión instalada (v${pkg.version}).`);
        setTimeout(() => setStatusMsg(null), 3000);
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleToggleLipSync = async () => {
    if (lipSyncEnabled) {
      lipSync.stop();
      setLipSyncEnabled(false);
      setMicLevel(0);
    } else {
      try {
        await lipSync.start();
        setLipSyncEnabled(true);
      } catch (err) {
        setStatusMsg(err instanceof Error ? `Micrófono: ${err.message}` : "No se pudo acceder al micrófono.");
        setTimeout(() => setStatusMsg(null), 4000);
      }
    }
  };

  const handleUpdateLayer = (layerId: string, patch: Partial<RigLayer>) => {
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        layers: prev.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l)),
      };
    });
  };

  const handleReorderLayer = (layerId: string, delta: -1 | 1) => {
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        layers: prev.layers.map((l) => (l.id === layerId ? { ...l, zOrder: Math.max(0, l.zOrder + delta) } : l)),
      };
    });
  };

  const handleUpdateParam = (paramId: string, value: number) => {
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        parameters: prev.parameters.map((p) => (p.id === paramId ? { ...p, value } : p)),
      };
    });
  };

  const handleApplyAssetVariant = (category: keyof AssetVariantCatalog, variantId: string) => {
    setProject((prev) => {
      if (!prev?.assetVariants) return prev;
      const list = prev.assetVariants[category];
      const chosen = list?.find((item) => item.id === variantId);
      if (!chosen) return prev;
      return {
        ...prev,
        activeVariants: {
          ...prev.activeVariants,
          [category]: variantId,
        },
        layers: prev.layers.map((l) =>
          chosen.overrides[l.id]
            ? {
                ...l,
                imageUrl: chosen.overrides[l.id],
                hueShift: 0,
                saturation: 1,
                brightness: 1,
                multiplyColor: "#ffffff",
              }
            : l
        ),
      };
    });
  };

  const handleChangeCameraView = (view: CameraViewPreset) => {
    setCameraView(view);
  };

  const handleResetParams = () => {
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        activeExpressionId: "neutral",
        parameters: prev.parameters.map((p) => ({ ...p, value: p.defaultValue })),
      };
    });
    engine.resetPhysics();
  };

  const handleImportFolder = async (files: FileList) => {
    try {
      const rig = await importManifestFolder(files);
      setProject(rig);
      setSelectedLayerId(rig.layers[0]?.id ?? null);
      engine.resetPhysics();
      setStatusMsg(`Personaje "${rig.name}" cargado (${rig.layers.length} capas).`);
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Error importando carpeta.");
    }
  };

  const handleAddImageLayer = (file: File) => {
    if (!project) return;
    const newLayer = createLayerFromImageFile(file, project);
    setProject({ ...project, layers: [...project.layers, newLayer] });
    setSelectedLayerId(newLayer.id);
  };

  const handleReplaceLayerImage = (layerId: string, file: File) => {
    const url = URL.createObjectURL(file);
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        layers: prev.layers.map((l) => (l.id === layerId ? { ...l, imageUrl: url } : l)),
      };
    });
    setStatusMsg(`Capa actualizada con "${file.name}".`);
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const handleApplyColorTuning = (group: ColorGroupKey, tuning: LayerColorTuning) => {
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        layers: applyColorTuningToLayers(prev.layers, group, tuning),
      };
    });
  };

  const handleResetAllColors = () => {
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        layers: prev.layers.map((l) => ({
          ...l,
          hueShift: 0,
          saturation: 1,
          brightness: 1,
          multiplyColor: "#ffffff",
        })),
      };
    });
  };

  const handleImportAssetPack = async (files: FileList) => {
    if (!project) return;
    try {
      const { project: next, addedCount, packName } = await importAssetPackFolder(files, project);
      setProject(next);
      setStatusMsg(`Pack "${packName}" importado (+${addedCount} assets anime).`);
      setTimeout(() => setStatusMsg(null), 3500);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Error importando Asset Pack.");
      setTimeout(() => setStatusMsg(null), 4000);
    }
  };

  const handleSelectTemplate = async (template: CharacterTemplateDefinition) => {
    try {
      const rig = await template.load();
      const saved = loadLastModelState(template.modelId);
      const hydrated = saved ? applySavedStateToRig(rig, saved) : rig;
      loadedModelIdRef.current = template.modelId;
      setActiveModelId(template.modelId);
      saveLastActiveModelId(template.modelId);
      setProject(hydrated);
      setSavedPresets(loadPresetsForModel(template.modelId));
      setSelectedLayerId(hydrated.layers[0]?.id ?? null);
      setCameraView(saved?.cameraView ?? (template.canvas.height > 2000 ? "full_body" : "closeup"));
      if (saved?.bgMode) setBgMode(saved.bgMode);
      engine.resetPhysics();
      setStatusMsg(`Modelo "${template.name}" cargado.`);
      setTimeout(() => setStatusMsg(null), 3500);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Error cargando base anime.");
    }
  };

  const handleToggleObsClean = () => {
    setObsCleanMode((prev) => {
      const next = !prev;
      if (next) {
        if (bgMode === "studio") {
          setPrevBgBeforeObs(bgMode);
          setBgMode("chroma_green");
        }
        invoke("set_floating_window", { alwaysOnTop: floatingAlwaysOnTop, borderless: true }).catch(() => {});
      } else {
        if (bgMode === "chroma_green" && prevBgBeforeObs === "studio") {
          setBgMode("studio");
        }
        setFloatingAlwaysOnTop(false);
        invoke("set_floating_window", { alwaysOnTop: false, borderless: false }).catch(() => {});
      }
      return next;
    });
  };

  const handleToggleFloatingAlwaysOnTop = () => {
    setFloatingAlwaysOnTop((prev) => {
      const next = !prev;
      invoke("set_floating_window", { alwaysOnTop: next, borderless: obsCleanMode }).catch(() => {});
      return next;
    });
  };

  useEffect(() => {
    if (!obsCleanMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleToggleObsClean();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [obsCleanMode, bgMode, prevBgBeforeObs, floatingAlwaysOnTop]);

  const handleLogout = async () => {
    lipSync.stop();
    setLipSyncEnabled(false);
    setObsCleanMode(false);
    setFloatingAlwaysOnTop(false);
    invoke("set_floating_window", { alwaysOnTop: false, borderless: false }).catch(() => {});
    await logoutSession(session);
    loadedModelIdRef.current = null;
    setProject(null);
    setSession(null);
  };

  if (checkingAuth) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-zinc-950 text-zinc-400 text-sm">
        Verificando credenciales...
      </div>
    );
  }

  if (!session) {
    return <LoginScreen onAuthenticated={(s) => setSession(s)} />;
  }

  const selectedLayer = project?.layers.find((l) => l.id === selectedLayerId) ?? null;

  return (
    <div className="w-full h-full flex flex-col bg-transparent overflow-hidden">
      {/* Top Studio Bar */}
      {!obsCleanMode && (
        <header className="h-12 shrink-0 bg-zinc-950 border-b border-zinc-800 px-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-zinc-950" />
            </div>
            <span className="font-bold text-sm tracking-tight text-zinc-100">Zhero Studio 2.5D</span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
              v{pkg.version}
            </span>
            <div ref={modelMenuRef} className="relative ml-1">
              <button
                type="button"
                onClick={() => setModelMenuOpen((v) => !v)}
                className="flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 rounded-lg px-2.5 py-1 text-xs text-zinc-200 transition cursor-pointer max-w-[320px]"
                title="Modelos autorizados para tu cuenta"
              >
                <span className="truncate">
                  {availableModels.find((m) => m.id === activeModelId)?.label ?? availableModels[0]?.label ?? "Seleccionar modelo"}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform ${modelMenuOpen ? "rotate-180" : ""}`} />
              </button>
              {modelMenuOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-80 bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl py-1 z-50">
                  {availableModels.map((m) => {
                    const isActive = m.id === activeModelId;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setModelMenuOpen(false);
                          handleSelectBuiltInModel(m.id);
                        }}
                        className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                          isActive
                            ? "bg-orange-500/15 text-orange-200 font-semibold"
                            : "text-zinc-300 hover:bg-zinc-900 hover:text-zinc-100"
                        }`}
                      >
                        <span className="truncate">{m.label}</span>
                        {isActive && <Check className="w-3.5 h-3.5 text-orange-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setTemplateModalOpen(true)}
              className="flex items-center gap-1.5 text-xs font-medium text-orange-200 bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/40 px-2.5 py-1 rounded-lg transition cursor-pointer"
              title="Elegir una base anime VTuber con estilos y recoloreado WebGL"
            >
              <LayoutTemplate className="w-3.5 h-3.5 text-orange-400" />
              Bases Anime
            </button>
          </div>

          {statusMsg && (
            <div className="text-xs text-orange-300 bg-orange-500/10 border border-orange-500/30 px-3 py-1 rounded-lg truncate max-w-md">
              {statusMsg}
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleManualUpdateCheck}
              disabled={checkingUpdate}
              className="flex items-center gap-1.5 text-xs text-zinc-300 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-2.5 py-1.5 rounded-lg transition cursor-pointer"
              title="Buscar actualizaciones en GitHub Releases"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? "animate-spin text-orange-400" : ""}`} />
              Actualizaciones
            </button>

            <div className="flex items-center gap-1.5 text-xs text-zinc-300 bg-zinc-900 border border-zinc-800 px-2.5 py-1.5 rounded-lg">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span className="max-w-[140px] truncate">{session.user.displayName}</span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-300 hover:bg-red-950/40 transition cursor-pointer"
              title="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>
      )}

      {/* Auto-Updater Banner */}
      {!obsCleanMode && updateInfo && (
        <UpdateBanner update={updateInfo} onDismiss={() => setUpdateInfo(null)} />
      )}

      {/* Main Workspace */}
      <main className="flex-1 min-h-0 flex">
        {!obsCleanMode && project && (
          <LayerPanel
            project={project}
            selectedLayerId={selectedLayerId}
            onSelectLayer={setSelectedLayerId}
            onUpdateLayer={handleUpdateLayer}
            onReplaceLayerImage={handleReplaceLayerImage}
            onReorderLayer={handleReorderLayer}
            onImportFolder={handleImportFolder}
            onAddImageLayer={handleAddImageLayer}
            onExportRig={() => exportRigJson(project)}
          />
        )}

        {project ? (
          <ViewportCanvas
            project={project}
            engine={engine}
            lipSync={lipSync}
            lipSyncEnabled={lipSyncEnabled}
            lipSensitivity={lipSensitivity}
            mouthScale={mouthScale}
            trackingEnabled={trackingEnabled}
            trackingMode={trackingMode}
            onChangeTrackingMode={(mode) => {
              setTrackingMode(mode);
              setTrackingEnabled(mode !== "off");
            }}
            bgMode={bgMode}
            onChangeBgMode={setBgMode}
            overlayMode={overlayMode}
            selectedLayerId={selectedLayerId}
            cameraView={cameraView}
            modelYawDeg={modelYawDeg}
            obsCleanMode={obsCleanMode}
            floatingAlwaysOnTop={floatingAlwaysOnTop}
            onToggleFloatingAlwaysOnTop={handleToggleFloatingAlwaysOnTop}
            onToggleObsClean={handleToggleObsClean}
            onOverlayChange={setOverlayMode}
            onChangeCameraView={handleChangeCameraView}
            onChangeModelYaw={setModelYawDeg}
            onMicLevel={setMicLevel}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center bg-zinc-950 text-zinc-400 text-sm">
            Cargando personaje 2.5D...
          </div>
        )}

        {!obsCleanMode && project && (
          <RigInspectorPanel
            project={project}
            selectedLayer={selectedLayer}
            onUpdateParam={handleUpdateParam}
            onResetParams={handleResetParams}
            onSelectExpression={(exprId) => setProject({ ...project, activeExpressionId: exprId })}
            onApplyAssetVariant={handleApplyAssetVariant}
            onApplyColorTuning={handleApplyColorTuning}
            onResetAllColors={handleResetAllColors}
            onImportAssetPack={handleImportAssetPack}
            savedPresets={savedPresets}
            onSavePreset={handleSavePreset}
            onApplyPreset={handleApplyPreset}
            onDeletePreset={handleDeletePreset}
            onExportPresets={handleExportPresets}
            onImportPresets={handleImportPresets}
            onUpdateLayer={handleUpdateLayer}
            onTriggerBlink={() => engine.triggerBlink()}
            trackingEnabled={trackingEnabled}
            onToggleTracking={() => setTrackingEnabled((v) => !v)}
            autoBlinkEnabled={autoBlinkEnabled}
            onToggleAutoBlink={() => setAutoBlinkEnabled((v) => !v)}
            autoBreathEnabled={autoBreathEnabled}
            onToggleAutoBreath={() => setAutoBreathEnabled((v) => !v)}
            physicsEnabled={physicsEnabled}
            onTogglePhysics={() => setPhysicsEnabled((v) => !v)}
            lipSyncEnabled={lipSyncEnabled}
            onToggleLipSync={handleToggleLipSync}
            lipSensitivity={lipSensitivity}
            onChangeLipSensitivity={setLipSensitivity}
            mouthScale={mouthScale}
            onChangeMouthScale={setMouthScale}
            micLevel={micLevel}
            bgMode={bgMode}
            onChangeBgMode={setBgMode}
          />
        )}
      </main>

      <TemplatePickerModal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        onSelectTemplate={handleSelectTemplate}
      />
    </div>
  );
};

export default App;

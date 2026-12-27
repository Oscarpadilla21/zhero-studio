import React, { useEffect, useRef, useState } from "react";
import { Grid3X3, Maximize2, Minimize2, MousePointer2, Pin, Rotate3d, RotateCcw, Sparkles, User } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { BackgroundMode, CameraViewPreset, EditorOverlayMode, RigProject, TrackingMode } from "../types/rig";
import { RigEngine } from "../engine/RigEngine";
import { WebGLRigRenderer } from "../engine/WebGLRenderer";
import { LipSyncAnalyzer } from "../engine/LipSync";

interface ViewportCanvasProps {
  project: RigProject;
  engine: RigEngine;
  lipSync: LipSyncAnalyzer;
  lipSyncEnabled: boolean;
  lipSensitivity: number;
  mouthScale: number;
  trackingEnabled: boolean;
  trackingMode: TrackingMode;
  onChangeTrackingMode: (mode: TrackingMode) => void;
  bgMode: BackgroundMode;
  onChangeBgMode: (bg: BackgroundMode) => void;
  overlayMode: EditorOverlayMode;
  selectedLayerId: string | null;
  cameraView: CameraViewPreset;
  modelYawDeg: number;
  obsCleanMode: boolean;
  floatingAlwaysOnTop: boolean;
  onToggleFloatingAlwaysOnTop: () => void;
  onToggleObsClean: () => void;
  onOverlayChange: (mode: EditorOverlayMode) => void;
  onChangeCameraView: (view: CameraViewPreset) => void;
  onChangeModelYaw: (deg: number) => void;
  onMicLevel?: (vol: number) => void;
}

export const ViewportCanvas: React.FC<ViewportCanvasProps> = ({
  project,
  engine,
  lipSync,
  lipSyncEnabled,
  lipSensitivity,
  mouthScale,
  trackingEnabled,
  trackingMode,
  onChangeTrackingMode,
  bgMode,
  onChangeBgMode,
  overlayMode,
  selectedLayerId,
  cameraView,
  modelYawDeg,
  obsCleanMode,
  floatingAlwaysOnTop,
  onToggleFloatingAlwaysOnTop,
  onToggleObsClean,
  onOverlayChange,
  onChangeCameraView,
  onChangeModelYaw,
  onMicLevel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<WebGLRigRenderer | null>(null);
  const pointerRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0, lastMoveTs: performance.now() });
  const dragRef = useRef({ dragging: false, lastX: 0, lastY: 0 });
  const camTargetRef = useRef<{ active: boolean; zoom: number; panX: number; panY: number }>({
    active: false,
    zoom: 1,
    panX: 0,
    panY: 0,
  });
  const [fps, setFps] = useState(60);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Keep latest props accessible inside rAF without recreating WebGL context
  const latestProps = useRef({
    project,
    lipSyncEnabled,
    lipSensitivity,
    mouthScale,
    trackingEnabled,
    trackingMode,
    bgMode,
    overlayMode,
    selectedLayerId,
    modelYawDeg,
    onMicLevel,
  });
  latestProps.current = {
    project,
    lipSyncEnabled,
    lipSensitivity,
    mouthScale,
    trackingEnabled,
    trackingMode,
    bgMode,
    overlayMode,
    selectedLayerId,
    modelYawDeg,
    onMicLevel,
  };

  // Global OS cursor polling (works even when Zhero Studio is behind a game or OBS!)
  useEffect(() => {
    if (trackingMode !== "global_mouse") return;
    let alive = true;
    const poll = async () => {
      try {
        const res = await invoke<{ ok: boolean; x: number; y: number }>("get_global_cursor_pos");
        if (!alive || !res?.ok) return;
        const ptr = pointerRef.current;
        if (Math.abs(res.x - ptr.targetX) > 0.004 || Math.abs(res.y - ptr.targetY) > 0.004) {
          ptr.targetX = res.x;
          ptr.targetY = res.y;
          ptr.lastMoveTs = performance.now();
        }
      } catch {
        // Running in plain browser without Tauri runtime — window mousemove fallback handles it
      }
    };
    const timer = window.setInterval(poll, 33);
    poll();
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [trackingMode]);

  // Trigger smooth camera transition whenever cameraView or project canvas changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const vh = canvas.height || 800;
    const isFullBody = project.canvas.height > 2000;

    if (cameraView === "closeup") {
      camTargetRef.current = {
        active: true,
        zoom: isFullBody ? 3.5 : 1.7,
        panX: 0,
        panY: isFullBody ? vh * 1.16 : vh * 0.30,
      };
    } else if (cameraView === "half_body") {
      camTargetRef.current = {
        active: true,
        zoom: isFullBody ? 2.15 : 1.0,
        panX: 0,
        panY: isFullBody ? vh * 0.56 : 0,
      };
    } else {
      camTargetRef.current = {
        active: true,
        zoom: 1.0,
        panX: 0,
        panY: 0,
      };
    }
  }, [cameraView, project.canvas.height, project.name]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: WebGLRigRenderer;
    try {
      renderer = new WebGLRigRenderer(canvas);
      rendererRef.current = renderer;
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : "Error inicializando WebGL2");
      return;
    }

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(parent.clientWidth * dpr));
      const h = Math.max(1, Math.floor(parent.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    let rafId = 0;
    let lastTs = performance.now();
    let frameCount = 0;
    let fpsAccum = 0;

    const tick = (ts: number) => {
      const dt = (ts - lastTs) / 1000;
      lastTs = ts;

      frameCount++;
      fpsAccum += dt;
      if (fpsAccum >= 0.5) {
        setFps(Math.round(frameCount / fpsAccum));
        frameCount = 0;
        fpsAccum = 0;
      }

      const props = latestProps.current;
      // Smooth pointer tracking + organic Auto-Idle life when outside app or in auto_idle mode
      const ptr = pointerRef.current;
      const tSec = ts * 0.001;
      const mode = props.trackingMode;
      const isActiveTracking = mode !== "off" && props.trackingEnabled;

      let goalX = ptr.targetX;
      let goalY = ptr.targetY;
      if (mode === "auto_idle") {
        // Rich, natural VTuber automatic animation: gentle head sway, organic look-around, subtle nods & pauses
        const slowWave = Math.sin(tSec * 0.52);
        const lookHold = Math.tanh(Math.sin(tSec * 0.31) * 1.65) * 0.48;
        const microNod = Math.sin(tSec * 1.15 + 0.4) * 0.14 + Math.sin(tSec * 0.41 + 1.2) * 0.22;
        goalX = lookHold + slowWave * 0.16 + Math.sin(tSec * 1.38) * 0.06;
        goalY = microNod + Math.cos(tSec * 0.85) * 0.08;
      } else if (mode === "global_mouse" || mode === "window_mouse") {
        // If mouse has been still for >2s, blend in gentle living idle micro-sway
        const idleSec = (ts - ptr.lastMoveTs) * 0.001;
        const idleBlend = Math.max(0, Math.min(1, (idleSec - 2.0) / 2.5));
        if (idleBlend > 0.001) {
          goalX = ptr.targetX * (1 - idleBlend * 0.55) + Math.sin(tSec * 0.62) * 0.32 * idleBlend;
          goalY = ptr.targetY * (1 - idleBlend * 0.55) + Math.sin(tSec * 0.48 + 0.7) * 0.18 * idleBlend;
        }
      }

      ptr.x += (goalX - ptr.x) * Math.min(1, dt * 8);
      ptr.y += (goalY - ptr.y) * Math.min(1, dt * 8);

      let lipVolume = 0;
      let lipForm = 0.4;
      if (props.lipSyncEnabled && lipSync.isActive()) {
        const sample = lipSync.sample(props.lipSensitivity);
        lipVolume = sample.volume;
        lipForm = sample.vowelForm;
        props.onMicLevel?.(lipVolume);
      }

      // Smooth camera preset animation
      const ct = camTargetRef.current;
      if (ct.active) {
        const k = Math.min(1, dt * 10);
        renderer.zoom += (ct.zoom - renderer.zoom) * k;
        renderer.panX += (ct.panX - renderer.panX) * k;
        renderer.panY += (ct.panY - renderer.panY) * k;
        if (
          Math.abs(ct.zoom - renderer.zoom) < 0.004 &&
          Math.abs(ct.panX - renderer.panX) < 0.5 &&
          Math.abs(ct.panY - renderer.panY) < 0.5
        ) {
          renderer.zoom = ct.zoom;
          renderer.panX = ct.panX;
          renderer.panY = ct.panY;
          ct.active = false;
        }
      }

      const states = engine.evaluate(props.project, dt, {
        pointerX: ptr.x,
        pointerY: ptr.y,
        trackingEnabled: isActiveTracking,
        lipVolume,
        lipForm,
        lipSyncEnabled: props.lipSyncEnabled,
        mouthScale: props.mouthScale,
        modelYawDeg: props.modelYawDeg,
      });

      renderer.render(
        states,
        props.project.canvas.width,
        props.project.canvas.height,
        props.bgMode,
        props.overlayMode,
        props.selectedLayerId
      );

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [engine, lipSync]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerRef.current.targetX = Math.max(-1, Math.min(1, nx));
    pointerRef.current.targetY = Math.max(-1, Math.min(1, ny));
    pointerRef.current.lastMoveTs = performance.now();

    if (dragRef.current.dragging && rendererRef.current) {
      camTargetRef.current.active = false;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const dx = (e.clientX - dragRef.current.lastX) * dpr;
      const dy = (e.clientY - dragRef.current.lastY) * dpr;
      rendererRef.current.panX += dx;
      rendererRef.current.panY += dy;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button === 1 || e.button === 2 || e.altKey) {
      dragRef.current = { dragging: true, lastX: e.clientX, lastY: e.clientY };
    }
  };

  const handleMouseUp = () => {
    dragRef.current.dragging = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!rendererRef.current) return;
    camTargetRef.current.active = false;
    const factor = e.deltaY < 0 ? 1.08 : 0.92;
    rendererRef.current.zoom = Math.max(0.35, Math.min(5.0, rendererRef.current.zoom * factor));
  };

  const resetCamera = () => {
    onChangeCameraView("full_body");
    onChangeModelYaw(0);
    if (!rendererRef.current) return;
    rendererRef.current.zoom = 1;
    rendererRef.current.panX = 0;
    rendererRef.current.panY = 0;
  };

  const bgClass =
    bgMode === "transparent"
      ? "bg-transparent"
      : bgMode === "chroma_green"
      ? "bg-[#00ff00]"
      : bgMode === "chroma_blue"
      ? "bg-[#0040ff]"
      : "bg-[radial-gradient(circle_at_center,_rgba(249,115,22,0.08)_0%,_rgba(14,14,18,1)_72%)]";

  return (
    <div
      className={`relative flex-1 h-full overflow-hidden select-none ${bgClass}`}
      onMouseMove={handleMouseMove}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onWheel={handleWheel}
      onContextMenu={(e) => e.preventDefault()}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/90 text-red-400 text-sm p-6">
          {webglError}
        </div>
      )}

      {/* Floating Viewport HUD (hidden in OBS clean mode except subtle hover exit button) */}
      {!obsCleanMode ? (
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1.5 bg-zinc-900/85 border border-zinc-800 rounded-xl px-2.5 py-1.5 backdrop-blur-md text-[11px] text-zinc-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="font-mono font-medium">{fps} FPS</span>
            <span className="text-zinc-600">|</span>
            <span className="text-zinc-400">WebGL2 2.5D</span>
            <span className="text-zinc-600">|</span>
            <span className="text-zinc-400">Rueda: Zoom · Click Der.: Mover</span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 bg-zinc-900/85 border border-zinc-800 rounded-xl p-1 backdrop-blur-md">
            {(["none", "mesh", "warp", "pivots", "all"] as EditorOverlayMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onOverlayChange(mode)}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer flex items-center gap-1 ${
                  overlayMode === mode
                    ? "bg-orange-500 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
                }`}
              >
                {mode === "mesh" && <Grid3X3 className="w-3 h-3" />}
                {mode === "none" ? "Limpio" : mode === "mesh" ? "Malla" : mode === "warp" ? "Warp" : mode === "pivots" ? "Pivote" : "Todo"}
              </button>
            ))}
            <button
              type="button"
              onClick={resetCamera}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition cursor-pointer"
              title="Restablecer cámara"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleObsClean}
              className="px-2 py-1 rounded-lg text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer flex items-center gap-1"
              title="Modo Captura OBS (oculta paneles)"
            >
              <Maximize2 className="w-3 h-3" />
              OBS
            </button>
          </div>
        </div>
      ) : (
        <div className="absolute top-2.5 right-2.5 opacity-0 hover:opacity-100 transition-opacity duration-200 flex items-center gap-1.5 bg-zinc-950/90 border border-zinc-700/80 rounded-xl p-1.5 backdrop-blur-md shadow-xl">
          <button
            type="button"
            onClick={() => onChangeBgMode(bgMode === "chroma_green" ? "chroma_blue" : "chroma_green")}
            className="px-2 py-1 rounded-lg text-[11px] font-medium bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 transition cursor-pointer"
            title="Alternar Chroma Verde / Azul"
          >
            {bgMode === "chroma_green" ? "Chroma Verde" : "Chroma Azul"}
          </button>
          <button
            type="button"
            onClick={onToggleFloatingAlwaysOnTop}
            className={`px-2 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer flex items-center gap-1 ${
              floatingAlwaysOnTop
                ? "bg-orange-500 text-zinc-950"
                : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
            }`}
            title="Mantener ventana flotante siempre encima"
          >
            <Pin className="w-3 h-3" />
            Encima
          </button>
          <button
            type="button"
            onClick={onToggleObsClean}
            className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-100 transition flex items-center gap-1 cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            Salir (Esc)
          </button>
        </div>
      )}

      {/* Camera Views + Future 360° Model Rotation Dock */}
      {!obsCleanMode && (
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1 bg-zinc-900/90 border border-zinc-800 px-2 py-1 rounded-xl backdrop-blur-md shadow-xl">
            <MousePointer2 className="w-3.5 h-3.5 text-emerald-400 mr-0.5" />
            {(
              [
                { id: "global_mouse", label: "Mouse Global" },
                { id: "auto_idle", label: "Auto Vivo" },
                { id: "window_mouse", label: "Ventana" },
                { id: "off", label: "Manual" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeTrackingMode(m.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer flex items-center gap-1 ${
                  trackingMode === m.id
                    ? "bg-emerald-500 text-zinc-950 font-semibold"
                    : "text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100"
                }`}
                title={
                  m.id === "global_mouse"
                    ? "Sigue el mouse en toda la pantalla incluso fuera de la app"
                    : m.id === "auto_idle"
                    ? "Movimiento automático orgánico (nunca se queda quieto)"
                    : m.id === "window_mouse"
                    ? "Solo sigue el mouse dentro de la ventana"
                    : "Control manual por sliders"
                }
              >
                {m.id === "auto_idle" && <Sparkles className="w-3 h-3" />}
                {m.label}
              </button>
            ))}
          </div>

          <div className="pointer-events-auto flex items-center gap-2 bg-zinc-900/90 border border-zinc-800 rounded-xl px-2.5 py-1.5 backdrop-blur-md shadow-xl">
            <div className="flex items-center gap-1 pr-2 border-r border-zinc-800">
              <User className="w-3.5 h-3.5 text-orange-400 mr-0.5" />
              {(
                [
                  { id: "closeup", label: "Rostro" },
                  { id: "half_body", label: "Medio Cuerpo" },
                  { id: "full_body", label: "Cuerpo Completo" },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onChangeCameraView(v.id)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                    cameraView === v.id
                      ? "bg-orange-500 text-zinc-950"
                      : "text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-zinc-300">
              <Rotate3d className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="text-zinc-400 hidden sm:inline">Giro</span>
              <input
                type="range"
                min={-45}
                max={45}
                step={1}
                value={modelYawDeg}
                onChange={(e) => onChangeModelYaw(Number(e.target.value))}
                className="w-24 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
                title="Rotación horizontal del modelo (preparado para vistas 360°)"
              />
              <button
                type="button"
                onClick={() => onChangeModelYaw(0)}
                className="font-mono text-[10px] w-10 text-center px-1 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                title="Centrar rotación a 0°"
              >
                {modelYawDeg > 0 ? `+${modelYawDeg}°` : `${modelYawDeg}°`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

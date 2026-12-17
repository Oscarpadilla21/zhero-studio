export interface UpdateInfo {
  version: string;
  notes: string;
  install: (onProgress?: (pct: number) => void) => Promise<void>;
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function checkForAppUpdate(): Promise<UpdateInfo | null> {
  if (!isTauriRuntime()) {
    return null;
  }
  try {
    const { check } = await import("@tauri-apps/plugin-updater");
    const { relaunch } = await import("@tauri-apps/plugin-process");
    const update = await check();
    if (!update) return null;

    return {
      version: update.version,
      notes: update.body || "Nueva versión disponible con mejoras y correcciones.",
      install: async (onProgress) => {
        let downloaded = 0;
        let total = 0;
        await update.downloadAndInstall((event) => {
          if (event.event === "Started") {
            total = event.data.contentLength || 0;
            onProgress?.(5);
          } else if (event.event === "Progress") {
            downloaded += event.data.chunkLength;
            if (total > 0) {
              onProgress?.(Math.min(99, Math.round((downloaded / total) * 100)));
            }
          } else if (event.event === "Finished") {
            onProgress?.(100);
          }
        });
        await relaunch();
      },
    };
  } catch (err) {
    console.warn("Update check skipped:", err);
    return null;
  }
}

import React, { useState } from "react";
import { Download, RefreshCw, X } from "lucide-react";
import { UpdateInfo } from "../services/updaterService";

interface UpdateBannerProps {
  update: UpdateInfo;
  onDismiss: () => void;
}

export const UpdateBanner: React.FC<UpdateBannerProps> = ({ update, onDismiss }) => {
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const handleInstall = async () => {
    setInstalling(true);
    setError(null);
    try {
      await update.install((pct) => setProgress(pct));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error instalando actualización");
      setInstalling(false);
    }
  };

  return (
    <div className="bg-orange-500/15 border-b border-orange-500/30 px-4 py-2 flex items-center justify-between gap-4 text-xs">
      <div className="flex items-center gap-2.5 text-orange-200 min-w-0">
        <Download className="w-4 h-4 text-orange-400 shrink-0" />
        <span className="font-semibold">Actualización v{update.version} disponible:</span>
        <span className="text-orange-100/80 truncate">{update.notes}</span>
        {error && <span className="text-red-300">({error})</span>}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={installing}
          onClick={handleInstall}
          className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-400 disabled:opacity-60 text-zinc-950 font-semibold px-3 py-1 rounded-lg transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${installing ? "animate-spin" : ""}`} />
          {installing ? `Descargando ${progress}%...` : "Actualizar y reiniciar"}
        </button>
        {!installing && (
          <button
            type="button"
            onClick={onDismiss}
            className="text-zinc-400 hover:text-zinc-200 p-1 rounded cursor-pointer"
            title="Más tarde"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

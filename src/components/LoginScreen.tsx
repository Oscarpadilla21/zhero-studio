import React, { useState } from "react";
import { Lock, ShieldCheck, Server, Sparkles, AlertCircle, Loader2 } from "lucide-react";
import { AuthSession } from "../types/auth";
import {
  getAuthApiUrl,
  isDevBypassAllowed,
  loginDevLocal,
  loginWithCredentials,
  setAuthApiUrl,
} from "../services/authService";

interface LoginScreenProps {
  onAuthenticated: (session: AuthSession) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onAuthenticated }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [serverUrl, setServerUrl] = useState(getAuthApiUrl());
  const [showServer, setShowServer] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      setAuthApiUrl(serverUrl);
      const session = await loginWithCredentials(email, password);
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar sesión.");
    } finally {
      setLoading(false);
    }
  };

  const handleDevBypass = () => {
    const session = loginDevLocal();
    onAuthenticated(session);
  };

  return (
    <div className="w-full h-full flex items-center justify-center bg-zinc-950 relative overflow-hidden p-6">
      {/* Subtle studio ambient glow */}
      <div className="pointer-events-none absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-orange-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 w-[520px] h-[520px] rounded-full bg-sky-500/10 blur-[120px]" />

      <div className="w-full max-w-md bg-zinc-900/90 border border-zinc-800 rounded-2xl shadow-2xl p-8 backdrop-blur-xl relative z-10">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
            <Sparkles className="w-6 h-6 text-zinc-950" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-100">Zhero Studio 2.5D</h1>
            <p className="text-xs text-zinc-400">Visor &amp; Editor de Rig 2.5D Profesional</p>
          </div>
        </div>

        <div className="mb-6 flex items-center gap-2.5 text-xs text-zinc-300 bg-zinc-950/70 border border-zinc-800/80 rounded-xl px-3.5 py-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Acceso privado por invitación. Solo usuarios con credenciales autorizadas pueden ingresar.</span>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 text-xs text-red-300 bg-red-950/50 border border-red-800/60 rounded-xl px-3.5 py-2.5">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Correo electrónico</label>
            <input
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="usuario@ejemplo.com"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Contraseña</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-zinc-950 font-semibold text-sm py-2.5 rounded-xl transition cursor-pointer shadow-lg shadow-orange-500/20"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
            {loading ? "Verificando acceso..." : "Iniciar sesión"}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-zinc-800/80 space-y-3">
          <button
            type="button"
            onClick={() => setShowServer((v) => !v)}
            className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
          >
            <Server className="w-3.5 h-3.5" />
            {showServer ? "Ocultar servidor Auth" : "Configurar servidor Auth (Cloudflare Worker)"}
          </button>

          {showServer && (
            <div>
              <input
                type="url"
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                placeholder="https://zhero-auth.tu-cuenta.workers.dev"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-orange-500"
              />
            </div>
          )}

          {isDevBypassAllowed() && (
            <button
              type="button"
              onClick={handleDevBypass}
              className="w-full text-xs text-zinc-400 hover:text-orange-300 bg-zinc-950/60 hover:bg-zinc-800/70 border border-zinc-800 rounded-xl py-2 transition cursor-pointer"
            >
              Entrar en modo Dev Local (sin Cloudflare Worker)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

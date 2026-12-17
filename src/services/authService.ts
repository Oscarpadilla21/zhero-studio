import { AuthSession } from "../types/auth";

const SESSION_KEY = "zhero_studio_session_v1";
const DEVICE_ID_KEY = "zhero_studio_device_id_v1";
const API_URL_KEY = "zhero_studio_auth_api_url";

export function getAuthApiUrl(): string {
  const saved = localStorage.getItem(API_URL_KEY);
  if (saved) return saved.replace(/\/$/, "");
  const envUrl = import.meta.env.VITE_AUTH_API_URL as string | undefined;
  return (envUrl || "http://127.0.0.1:8787").replace(/\/$/, "");
}

export function setAuthApiUrl(url: string): void {
  localStorage.setItem(API_URL_KEY, url.trim().replace(/\/$/, ""));
}

export function isDevBypassAllowed(): boolean {
  return String(import.meta.env.VITE_ALLOW_DEV_BYPASS ?? "true") === "true";
}

function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = `desktop-${crypto.randomUUID()}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export function loadStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.token || !parsed?.user?.email) return null;
    if (parsed.expiresAt * 1000 < Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export async function loginWithCredentials(email: string, password: string): Promise<AuthSession> {
  const baseUrl = getAuthApiUrl();
  const res = await fetch(`${baseUrl}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: email.trim(),
      password,
      deviceId: getDeviceId(),
      deviceLabel: navigator.platform || "Desktop",
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    expiresAt?: number;
    user?: AuthSession["user"];
    error?: string;
  };

  if (!res.ok || !data.token || !data.user) {
    throw new Error(data.error || `Error de autenticación (${res.status})`);
  }

  const session: AuthSession = {
    token: data.token,
    expiresAt: data.expiresAt || Math.floor(Date.now() / 1000) + 86400,
    user: data.user,
    mode: "worker",
  };
  saveSession(session);
  return session;
}

export async function verifyStoredSession(): Promise<AuthSession | null> {
  const stored = loadStoredSession();
  if (!stored) return null;
  if (stored.mode === "dev-local") {
    return isDevBypassAllowed() ? stored : null;
  }

  try {
    const baseUrl = getAuthApiUrl();
    const res = await fetch(`${baseUrl}/api/me`, {
      headers: { Authorization: `Bearer ${stored.token}` },
    });
    if (!res.ok) {
      clearSession();
      return null;
    }
    const data = (await res.json()) as { user: AuthSession["user"]; expiresAt: number };
    const updated: AuthSession = {
      ...stored,
      user: data.user,
      expiresAt: data.expiresAt,
    };
    saveSession(updated);
    return updated;
  } catch {
    // If offline temporarily, allow cached unexpired JWT until next check
    return stored;
  }
}

export async function logoutSession(session: AuthSession | null): Promise<void> {
  if (session && session.mode === "worker") {
    try {
      await fetch(`${getAuthApiUrl()}/api/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.token}` },
      });
    } catch {
      // Ignore network errors on logout
    }
  }
  clearSession();
}

export function loginDevLocal(): AuthSession {
  const session: AuthSession = {
    token: "dev-local-session",
    expiresAt: Math.floor(Date.now() / 1000) + 86400 * 7,
    user: {
      id: "dev-admin",
      email: "admin@zhero.local",
      displayName: "Oscar (Dev Local)",
      role: "admin",
      allowedModels: ["*"],
    },
    mode: "dev-local",
  };
  saveSession(session);
  return session;
}

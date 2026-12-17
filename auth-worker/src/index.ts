export interface Env {
  DB: D1Database;
  JWT_SECRET: string; // wrangler secret put JWT_SECRET
  ADMIN_API_KEY: string; // wrangler secret put ADMIN_API_KEY
  TOKEN_TTL_SECONDS?: string;
}

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  password_hash: string;
  role: string;
  is_active: number;
  max_devices: number;
  allowed_models?: string;
  notes: string;
  created_at: string;
}

function parseAllowedModels(raw: string | null | undefined, role: string): string[] {
  if (role === "admin") return ["*"];
  if (!raw) return ["*"];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((x) => String(x));
    }
  } catch {
    // fallback
  }
  return ["*"];
}

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Admin-Key",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
    },
  });
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 },
    key,
    256
  );
  return `pbkdf2_sha256$100000$${toBase64Url(salt)}$${toBase64Url(new Uint8Array(bits))}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = Number(parts[1]);
  const salt = fromBase64Url(parts[2]);
  const expected = fromBase64Url(parts[3]);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    256
  );
  return timingSafeEqual(new Uint8Array(bits), expected);
}

async function signJwt(payload: Record<string, unknown>, secret: string): Promise<string> {
  const header = toBase64Url(new TextEncoder().encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const body = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const data = `${header}.${body}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return `${data}.${toBase64Url(new Uint8Array(sig))}`;
}

async function verifyJwt(token: string, secret: string): Promise<Record<string, unknown> | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const ok = await crypto.subtle.verify(
    "HMAC",
    key,
    fromBase64Url(sig),
    new TextEncoder().encode(`${header}.${body}`)
  );
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as Record<string, unknown>;
  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp < now) return null;
  return payload;
}

function isAdminAuthorized(request: Request, env: Env): boolean {
  const provided = request.headers.get("X-Admin-Key") || "";
  if (!env.ADMIN_API_KEY || !provided) return false;
  return timingSafeEqual(new TextEncoder().encode(provided), new TextEncoder().encode(env.ADMIN_API_KEY));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const jwtSecret = env.JWT_SECRET || "dev-only-insecure-secret-change-me";
    const ttlSeconds = Number(env.TOKEN_TTL_SECONDS || "604800"); // 7 days

    try {
      // Health check
      if (path === "/api/health" && request.method === "GET") {
        return json({ ok: true, service: "zhero-studio-auth", signupEnabled: false });
      }

      // POST /api/login — Invite-only login (NO public signup endpoint exists)
      if (path === "/api/login" && request.method === "POST") {
        const body = (await request.json()) as {
          email?: string;
          password?: string;
          deviceId?: string;
          deviceLabel?: string;
        };
        const email = (body.email || "").trim().toLowerCase();
        const password = body.password || "";
        const deviceId = (body.deviceId || "unknown-device").slice(0, 128);
        const deviceLabel = (body.deviceLabel || "Zhero Studio Desktop").slice(0, 128);

        if (!email || !password) {
          return json({ error: "Ingresa tu correo y contraseña." }, 400);
        }

        const user = await env.DB.prepare("SELECT * FROM users WHERE email = ? LIMIT 1")
          .bind(email)
          .first<UserRow>();

        if (!user || !(await verifyPassword(password, user.password_hash))) {
          return json({ error: "Credenciales inválidas." }, 401);
        }

        if (user.is_active !== 1) {
          return json({ error: "Tu acceso ha sido desactivado por el administrador." }, 403);
        }

        const now = Math.floor(Date.now() / 1000);
        // Clean expired sessions for this user
        await env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND expires_at < ?")
          .bind(user.id, now)
          .run();

        // Enforce max_devices by replacing oldest active session if needed
        const activeSessions = await env.DB.prepare(
          "SELECT id, device_id FROM sessions WHERE user_id = ? AND revoked = 0 ORDER BY created_at ASC"
        )
          .bind(user.id)
          .all<{ id: string; device_id: string }>();

        const existingSameDevice = activeSessions.results.find((s) => s.device_id === deviceId);
        if (existingSameDevice) {
          await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(existingSameDevice.id).run();
        } else if (activeSessions.results.length >= user.max_devices) {
          const oldest = activeSessions.results[0];
          await env.DB.prepare("UPDATE sessions SET revoked = 1 WHERE id = ?").bind(oldest.id).run();
        }

        const sessionId = crypto.randomUUID();
        const exp = now + ttlSeconds;
        await env.DB.prepare(
          "INSERT INTO sessions (id, user_id, device_id, device_label, expires_at) VALUES (?, ?, ?, ?, ?)"
        )
          .bind(sessionId, user.id, deviceId, deviceLabel, exp)
          .run();

        const token = await signJwt(
          {
            sub: user.id,
            sid: sessionId,
            email: user.email,
            role: user.role,
            iat: now,
            exp,
          },
          jwtSecret
        );

        return json({
          token,
          expiresAt: exp,
          user: {
            id: user.id,
            email: user.email,
            displayName: user.display_name,
            role: user.role,
            allowedModels: parseAllowedModels(user.allowed_models, user.role),
          },
        });
      }

      // GET /api/me — Verify active token + session + user active status
      if (path === "/api/me" && request.method === "GET") {
        const authHeader = request.headers.get("Authorization") || "";
        const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
        if (!token) return json({ error: "Token requerido." }, 401);

        const payload = await verifyJwt(token, jwtSecret);
        if (!payload || typeof payload.sid !== "string" || typeof payload.sub !== "string") {
          return json({ error: "Sesión expirada o inválida." }, 401);
        }

        const row = await env.DB.prepare(
          `SELECT u.id, u.email, u.display_name, u.role, u.is_active, u.allowed_models, s.revoked, s.expires_at
           FROM sessions s
           JOIN users u ON u.id = s.user_id
           WHERE s.id = ? AND u.id = ? LIMIT 1`
        )
          .bind(payload.sid, payload.sub)
          .first<{
            id: string;
            email: string;
            display_name: string;
            role: string;
            is_active: number;
            allowed_models?: string;
            revoked: number;
            expires_at: number;
          }>();

        const now = Math.floor(Date.now() / 1000);
        if (!row || row.revoked === 1 || row.is_active !== 1 || row.expires_at < now) {
          return json({ error: "Tu sesión fue revocada o tu cuenta está desactivada." }, 401);
        }

        return json({
          user: {
            id: row.id,
            email: row.email,
            displayName: row.display_name,
            role: row.role,
            allowedModels: parseAllowedModels(row.allowed_models, row.role),
          },
          expiresAt: row.expires_at,
        });
      }

      // POST /api/logout
      if (path === "/api/logout" && request.method === "POST") {
        const authHeader = request.headers.get("Authorization") || "";
        const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
        const payload = token ? await verifyJwt(token, jwtSecret) : null;
        if (payload && typeof payload.sid === "string") {
          await env.DB.prepare("UPDATE sessions SET revoked = 1 WHERE id = ?").bind(payload.sid).run();
        }
        return json({ ok: true });
      }

      // ============================================================
      // ADMIN ENDPOINTS (Protected by X-Admin-Key)
      // ============================================================
      if (path.startsWith("/api/admin/")) {
        if (!isAdminAuthorized(request, env)) {
          return json({ error: "No autorizado (X-Admin-Key inválida)." }, 403);
        }

        // GET /api/admin/users
        if (path === "/api/admin/users" && request.method === "GET") {
          const res = await env.DB.prepare(
            "SELECT id, email, display_name, role, is_active, max_devices, allowed_models, notes, created_at FROM users ORDER BY created_at DESC"
          ).all();
          return json({ users: res.results });
        }

        // POST /api/admin/users — Create a new invited user
        if (path === "/api/admin/users" && request.method === "POST") {
          const body = (await request.json()) as {
            email?: string;
            password?: string;
            displayName?: string;
            role?: string;
            maxDevices?: number;
            allowedModels?: string[];
            notes?: string;
          };
          const email = (body.email || "").trim().toLowerCase();
          const password = body.password || "";
          const displayName = (body.displayName || email.split("@")[0] || "Usuario").trim();
          const role = body.role === "admin" ? "admin" : "user";
          const maxDevices = Math.max(1, Math.min(10, Number(body.maxDevices || 2)));
          const allowedModels =
            Array.isArray(body.allowedModels) && body.allowedModels.length > 0
              ? body.allowedModels.map((m) => String(m).trim()).filter(Boolean)
              : ["*"];
          const notes = (body.notes || "").trim();

          if (!email || password.length < 6) {
            return json({ error: "Se requiere email válido y password de al menos 6 caracteres." }, 400);
          }

          const id = crypto.randomUUID();
          const passwordHash = await hashPassword(password);

          try {
            await env.DB.prepare(
              "INSERT INTO users (id, email, display_name, password_hash, role, max_devices, allowed_models, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
            )
              .bind(id, email, displayName, passwordHash, role, maxDevices, JSON.stringify(allowedModels), notes)
              .run();
          } catch {
            return json({ error: "Ya existe un usuario con ese correo." }, 409);
          }

          return json({ ok: true, id, email, displayName, role, maxDevices, allowedModels }, 201);
        }

        // PATCH /api/admin/users — Toggle active status, reset password, update allowedModels, or revoke sessions
        if (path === "/api/admin/users" && request.method === "PATCH") {
          const body = (await request.json()) as {
            email?: string;
            isActive?: boolean;
            newPassword?: string;
            maxDevices?: number;
            allowedModels?: string[];
            revokeSessions?: boolean;
          };
          const email = (body.email || "").trim().toLowerCase();
          if (!email) return json({ error: "Se requiere email." }, 400);

          const user = await env.DB.prepare("SELECT id FROM users WHERE email = ? LIMIT 1")
            .bind(email)
            .first<{ id: string }>();
          if (!user) return json({ error: "Usuario no encontrado." }, 404);

          if (typeof body.isActive === "boolean") {
            await env.DB.prepare("UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?")
              .bind(body.isActive ? 1 : 0, user.id)
              .run();
            if (!body.isActive) {
              await env.DB.prepare("UPDATE sessions SET revoked = 1 WHERE user_id = ?").bind(user.id).run();
            }
          }

          if (body.newPassword && body.newPassword.length >= 6) {
            const passwordHash = await hashPassword(body.newPassword);
            await env.DB.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?")
              .bind(passwordHash, user.id)
              .run();
          }

          if (typeof body.maxDevices === "number") {
            await env.DB.prepare("UPDATE users SET max_devices = ?, updated_at = datetime('now') WHERE id = ?")
              .bind(Math.max(1, Math.min(10, body.maxDevices)), user.id)
              .run();
          }

          if (Array.isArray(body.allowedModels) && body.allowedModels.length > 0) {
            const cleanModels = body.allowedModels.map((m) => String(m).trim()).filter(Boolean);
            await env.DB.prepare("UPDATE users SET allowed_models = ?, updated_at = datetime('now') WHERE id = ?")
              .bind(JSON.stringify(cleanModels), user.id)
              .run();
          }

          if (body.revokeSessions) {
            await env.DB.prepare("UPDATE sessions SET revoked = 1 WHERE user_id = ?").bind(user.id).run();
          }

          return json({ ok: true, email });
        }

        // DELETE /api/admin/users
        if (path === "/api/admin/users" && request.method === "DELETE") {
          const email = (url.searchParams.get("email") || "").trim().toLowerCase();
          if (!email) return json({ error: "Se requiere ?email=..." }, 400);
          await env.DB.prepare("DELETE FROM users WHERE email = ?").bind(email).run();
          return json({ ok: true, deleted: email });
        }
      }

      return json({ error: "Ruta no encontrada." }, 404);
    } catch (err) {
      return json({ error: err instanceof Error ? err.message : "Error interno del servidor" }, 500);
    }
  },
};

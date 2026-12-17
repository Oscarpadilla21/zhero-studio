#!/usr/bin/env node
/**
 * CLI de administración de usuarios para Zhero Studio 2.5D (Cloudflare Workers + D1)
 *
 * Variables de entorno requeridas:
 *   AUTH_API_URL  (default: http://127.0.0.1:8787)
 *   ADMIN_API_KEY (tu secreto configurado con `wrangler secret put ADMIN_API_KEY`)
 *
 * Ejemplos:
 *   node scripts/manage-users.mjs list
 *   node scripts/manage-users.mjs create correo@cliente.com ClaveSegura123 "Nombre Cliente"
 *   node scripts/manage-users.mjs disable correo@cliente.com
 *   node scripts/manage-users.mjs enable correo@cliente.com
 *   node scripts/manage-users.mjs reset correo@cliente.com NuevaClave456
 *   node scripts/manage-users.mjs revoke correo@cliente.com
 *   node scripts/manage-users.mjs delete correo@cliente.com
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Auto-load .env.admin if present (gitignored)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envAdminPath = path.resolve(__dirname, "../.env.admin");
if (fs.existsSync(envAdminPath)) {
  const lines = fs.readFileSync(envAdminPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const baseUrl = (process.env.AUTH_API_URL || "http://127.0.0.1:8787").replace(/\/$/, "");
const adminKey = process.env.ADMIN_API_KEY || "";

if (!adminKey) {
  console.error("ERROR: Define ADMIN_API_KEY en tu entorno antes de usar este CLI.");
  console.error("Ejemplo PowerShell: $env:ADMIN_API_KEY='tu-clave-admin'; node scripts/manage-users.mjs list");
  process.exit(1);
}

const [cmd, ...args] = process.argv.slice(2);

async function api(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Admin-Key": adminKey,
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(`Error ${res.status}:`, data.error || data);
    process.exit(1);
  }
  return data;
}

switch (cmd) {
  case "list": {
    const data = await api("/api/admin/users");
    console.table(data.users);
    break;
  }
  case "create": {
    const [email, password, displayName = "", maxDevices = "2", role = "user", modelsCsv = "*"] = args;
    if (!email || !password) {
      console.error("Uso: create <email> <password> [displayName] [maxDevices] [role:user|admin] [models:janima_short,janima_v10|*]");
      process.exit(1);
    }
    const allowedModels = modelsCsv.split(",").map((s) => s.trim()).filter(Boolean);
    const data = await api("/api/admin/users", {
      method: "POST",
      body: JSON.stringify({ email, password, displayName, maxDevices: Number(maxDevices), role, allowedModels }),
    });
    console.log("Usuario creado:", data);
    break;
  }
  case "models": {
    const [email, modelsCsv] = args;
    if (!email || !modelsCsv) {
      console.error("Uso: models <email> <janima_short,janima_v10,zhero_v3|*>");
      process.exit(1);
    }
    const allowedModels = modelsCsv.split(",").map((s) => s.trim()).filter(Boolean);
    const data = await api("/api/admin/users", {
      method: "PATCH",
      body: JSON.stringify({ email, allowedModels }),
    });
    console.log("Modelos asignados al usuario:", data, allowedModels);
    break;
  }
  case "disable":
  case "enable": {
    const [email] = args;
    if (!email) process.exit(1);
    const data = await api("/api/admin/users", {
      method: "PATCH",
      body: JSON.stringify({ email, isActive: cmd === "enable" }),
    });
    console.log(`Usuario ${cmd === "enable" ? "activado" : "desactivado"}:`, data);
    break;
  }
  case "reset": {
    const [email, newPassword] = args;
    if (!email || !newPassword) {
      console.error("Uso: reset <email> <newPassword>");
      process.exit(1);
    }
    const data = await api("/api/admin/users", {
      method: "PATCH",
      body: JSON.stringify({ email, newPassword, revokeSessions: true }),
    });
    console.log("Contraseña actualizada y sesiones previas revocadas:", data);
    break;
  }
  case "revoke": {
    const [email] = args;
    if (!email) process.exit(1);
    const data = await api("/api/admin/users", {
      method: "PATCH",
      body: JSON.stringify({ email, revokeSessions: true }),
    });
    console.log("Sesiones revocadas:", data);
    break;
  }
  case "delete": {
    const [email] = args;
    if (!email) process.exit(1);
    const data = await api(`/api/admin/users?email=${encodeURIComponent(email)}`, { method: "DELETE" });
    console.log("Usuario eliminado:", data);
    break;
  }
  default:
    console.log("Comandos: list | create | models | disable | enable | reset | revoke | delete");
}

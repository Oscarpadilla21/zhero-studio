# Zhero Studio 2.5D

Aplicación de escritorio profesional (**Tauri v2 + React + TypeScript + WebGL2**) para animar y editar personajes 2.5D estilo Live2D, con **login privado por invitación** (Cloudflare Workers + D1, 100% gratis) y **actualizaciones automáticas firmadas vía GitHub Releases**.

## Las 16 técnicas Live2D integradas en el motor
1. **Separación de partes** — Importador nativo de `layers_manifest.json` (como `vtuber_zhero_keshin2d`) o PNGs sueltos.
2. **Inpainting / Draw-behind** — Compatible con capas extendidas sin huecos al girar.
3. **Art Mesh** — Subdivisión configurable de malla triangular WebGL2 por capa + vista wireframe.
4. **Warp Deformer** — Jaula de deformación 3×3 con perspectiva esférica 2.5D.
5. **Rotation Deformer** — Pivotes por capa, jerarquía y paralaje X/Y.
6. **Parámetros Live2D** — `ParamAngleX/Y/Z`, ojos, pupilas, cejas, boca, cuerpo y respiración.
7. **Keyforms** — Interpolación suave entre posiciones Izquierda / Centro / Derecha / Arriba / Abajo.
8. **Autogeneración de 4 esquinas** — Botón de 1 clic que sintetiza bilinealmente las 4 diagonales.
9. **Físicas de péndulo** — Simulación con inercia, rigidez y amortiguación para cabello y accesorios.
10. **Glue** — Anclaje de costuras (ej. cabeza/cuello sobre torso) para evitar cortes.
11. **Clipping Mask** — Recorte real por *WebGL2 Stencil Buffer* (ej. pupilas dentro de esclerótica).
12. **Orden de dibujo (Z-Order)** — Reordenamiento de capas y Z dinámico.
13. **Parpadeo (Blinking)** — Auto-parpadeo natural + disparador manual (`Espacio`).
14. **Lip-Sync** — Análisis de micrófono en tiempo real (volumen + formantes para vocales A/O).
15. **Expresiones** — Presets rápidos con atajos `1`–`5`.
16. **Multiply & Screen Color** — Shaders WebGL2 por capa y globales para iluminación y tintes.

---

## 1. Ejecutar en modo desarrollo local

```powershell
cd zhero-studio
npm install
npm run tauri:dev
```
*(En desarrollo puedes usar el botón **"Entrar en modo Dev Local"** o conectar tu Cloudflare Worker local).*

---

## 2. Desplegar tu Login Cerrado Gratis (Cloudflare Workers + D1)

No existe registro público: **solo los usuarios que tú crees** pueden iniciar sesión.

```powershell
cd zhero-studio/auth-worker
npm install
npx wrangler login
npx wrangler d1 create zhero-auth-db
```
1. Copia el `database_id` generado en `auth-worker/wrangler.toml`.
2. Inicializa las tablas y secretos:
```powershell
npm run db:init:remote
npx wrangler secret put JWT_SECRET       # pon una cadena aleatoria larga
npx wrangler secret put ADMIN_API_KEY    # tu llave privada para crear/revocar usuarios
npm run deploy
```
3. Crea y gestiona usuarios desde tu terminal:
```powershell
$env:AUTH_API_URL="https://zhero-studio-auth.TU-SUBDOMINIO.workers.dev"
$env:ADMIN_API_KEY="tu-llave-admin"

# Crear usuario autorizado (máximo 2 dispositivos)
node scripts/manage-users.mjs create cliente@correo.com ClaveSegura123 "Nombre Cliente" 2

# Listar usuarios
node scripts/manage-users.mjs list

# Desactivar acceso inmediatamente (revoca todas sus sesiones)
node scripts/manage-users.mjs disable cliente@correo.com

# Cambiar contraseña
node scripts/manage-users.mjs reset cliente@correo.com NuevaClave456
```

---

## 3. Configurar Actualizaciones Automáticas (GitHub Releases)

1. Genera tu par de llaves de firma de Tauri:
```powershell
npx tauri signer generate -w ~/.tauri/zhero-studio.key
```
2. Pega la **llave pública** en `src-tauri/tauri.conf.json` -> `plugins.updater.pubkey` y actualiza `OWNER/zhero-studio` con tu usuario/repo de GitHub.
3. En tu repositorio de GitHub -> **Settings → Secrets → Actions**, añade:
   - `TAURI_SIGNING_PRIVATE_KEY`
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`
   - `VITE_AUTH_API_URL` (la URL de tu Cloudflare Worker)
4. Cuando quieras lanzar una nueva versión, sube la versión en `package.json`, `src-tauri/tauri.conf.json` y `src-tauri/Cargo.toml`, y haz push de un tag:
```powershell
git tag v0.2.0
git push origin v0.2.0
```
GitHub Actions compilará los instaladores firmados, subirá `latest.json` y **todos tus usuarios verán el aviso de actualización con 1 clic dentro de la app**.

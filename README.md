# DUELO 2027 — Tú vs Tu Bro (Minimal Noir × Arcade VS)

Aplicación web pública con **Supabase + Vercel** para competir durante 2027 por quién genera más **ingresos extra fuera del trabajo 9-5**, combinada con un **control privado de sueldo base y gastos personales**.

## Seguridad incluida

- **Cero contraseñas ni llaves en el código:** las credenciales van únicamente en `.env` (ignorado por Git) y en las **Environment Variables de Vercel**.
- **Solo se guarda el hash en el servidor:**
  - En **Supabase** (`supabase/schema.sql`), cada contraseña se pre-hashea con **HMAC-SHA256 + un pepper aleatorio secreto guardado en el esquema privado `private_security`** (inaccesible por la API pública) y luego se cifra con **bcrypt costo 12 + salt único** (`pgcrypto`).
  - En modo local (`server/auth.js`), usa **HMAC-SHA256 + pepper** + **scrypt** con salt aleatorio.
- **Contraseña robusta obligatoria (cliente y servidor):** mínimo 8 caracteres, mayúscula, minúscula, número y **al menos 1 carácter especial** (`!@#$%&*_-...`).
- **Tokens de sesión hasheados (SHA-256)**, **bloqueo anti fuerza bruta** (tras 8 intentos fallidos) y **cabeceras HTTP de seguridad** en `vercel.json` (HSTS, `X-Frame-Options: DENY`, `nosniff`, `no-referrer`).
- **RLS bloqueado en Supabase:** las tablas no tienen acceso directo público; toda operación pasa por funciones `RPC SECURITY DEFINER` validadas.

---

## Cómo publicarla gratis con Supabase + GitHub + Vercel

### Paso 1: Configura Supabase
1. Crea un proyecto gratis en [supabase.com](https://supabase.com).
2. Ve a **SQL Editor → New Query**, pega el contenido completo de [`supabase/schema.sql`](./supabase/schema.sql) y presiona **Run**.
3. Ve a **Project Settings → API** y copia:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **anon / publishable key** (`VITE_SUPABASE_ANON_KEY`)

> **Importante:** Nunca copies ni subas la `service_role` key al frontend ni a GitHub.

### Paso 2: Sube el código a GitHub (puede ser repositorio privado)
1. Crea un repositorio vacío en GitHub (ej. `duelo-2027`, público o privado).
2. Conecta tu proyecto local y haz push:
   ```powershell
   git remote add origin https://github.com/TU_USUARIO/duelo-2027.git
   git push -u origin main
   ```

### Paso 3: Publica en Vercel
1. Entra a [vercel.com](https://vercel.com) con tu cuenta de GitHub.
2. Haz clic en **Add New → Project** y selecciona tu repositorio `duelo-2027`.
3. Vercel detectará **Vite** automáticamente (`vercel.json` ya configura build, rutas SPA y headers de seguridad).
4. Antes de desplegar, abre **Environment Variables** y agrega:
   - `VITE_SUPABASE_URL` = tu Project URL de Supabase
   - `VITE_SUPABASE_ANON_KEY` = tu anon/publishable key de Supabase
5. Presiona **Deploy**. En ~30 segundos tendrás tu URL pública (ej. `https://duelo-2027.vercel.app`) y cada futuro `git push` actualizará la web automáticamente.

---

## Cómo probar en local

### Conectado a Supabase (con `.env`)
1. Copia `.env.example` a `.env` y llena `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
2. Ejecuta `npm.cmd run dev:client`.

### Sin Supabase (modo local SQLite)
```powershell
npm.cmd install
npm.cmd run build
node server/index.js
```
Abre `http://localhost:3000`.

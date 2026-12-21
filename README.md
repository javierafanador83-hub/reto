# DUELO 2027 — Tú vs Tu Bro (Minimal Noir × Arcade VS)

Aplicación web pública con **Supabase** y **GitHub Pages** para competir durante 2027 por quién genera más **ingresos extra fuera del trabajo 9-5**, combinada con un **control privado de sueldo base y gastos personales**.

## Seguridad incluida

- **Cero contraseñas ni llaves en el código:** las variables sensibles van únicamente en `.env` (ignorado por Git) y en **GitHub Repository Secrets**.
- **Solo se guarda el hash en el servidor:**
  - En **Supabase** (`supabase/schema.sql`), cada contraseña se pre-hashea con **HMAC-SHA256 + un pepper aleatorio secreto guardado en el esquema privado `private_security`** (inaccesible por la API pública) y luego se cifra con **bcrypt costo 12 + salt único** (`pgcrypto`).
  - En modo local (`server/auth.js`), usa **HMAC-SHA256 + pepper** + **scrypt** con salt aleatorio.
- **Contraseña robusta obligatoria (cliente y servidor):** mínimo 8 caracteres, mayúscula, minúscula, número y **al menos 1 carácter especial** (`!@#$%&*_-...`).
- **Tokens de sesión hasheados (SHA-256)** y **bloqueo anti fuerza bruta** tras 8 intentos fallidos.
- **RLS bloqueado en Supabase:** las tablas no tienen acceso directo público; todo pasa por funciones `RPC SECURITY DEFINER` validadas.

---

## Cómo publicarla gratis con Supabase + GitHub Pages

### 1. Configura la base de datos en Supabase
1. Crea un proyecto gratis en [supabase.com](https://supabase.com).
2. Ve a **SQL Editor → New Query**, pega el contenido completo de [`supabase/schema.sql`](./supabase/schema.sql) y presiona **Run**.
3. Ve a **Project Settings → API** y copia:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **anon / publishable key** (`VITE_SUPABASE_ANON_KEY`)

> **Nota:** Nunca uses ni compartas la `service_role` key en el frontend ni en GitHub.

### 2. Sube el proyecto a GitHub y agrega los Secrets
1. Crea un repositorio en GitHub (por ejemplo `duelo-2027`).
2. Conecta tu repo local y haz push:
   ```bash
   git remote add origin https://github.com/TU_USUARIO/duelo-2027.git
   git push -u origin main
   ```
3. En tu repositorio de GitHub ve a **Settings → Secrets and variables → Actions → New repository secret** y crea estos 2 secrets:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Ve a **Settings → Pages → Build and deployment → Source** y selecciona **GitHub Actions**.
5. Cada push a `main` ejecutará `.github/workflows/deploy.yml` y publicará la web automáticamente en `https://TU_USUARIO.github.io/duelo-2027/`.

---

## Cómo probar en local

### Con Supabase local (usando tu `.env`)
1. Copia `.env.example` a `.env` y llena `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
2. Ejecuta:
   ```bash
   npm install
   npm run dev:client
   ```

### Sin Supabase (modo servidor local SQLite)
```bash
npm install
npm run build
npm start
```
Luego abre `http://localhost:3000`.

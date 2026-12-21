-- ============================================================================
-- DUELO 2027 — Esquema seguro para Supabase (PostgreSQL)
-- Ejecuta este archivo completo en: Supabase Dashboard -> SQL Editor -> New Query
--
-- Seguridad incluida:
--  1. Ninguna contraseña en texto plano: HMAC-SHA256(password, server_pepper)
--     + bcrypt costo 12 con salt aleatorio único por usuario (pgcrypto).
--  2. Pepper criptográfico aleatorio guardado en esquema privado inaccesible
--     desde la API pública (private_security).
--  3. Validación estricta de contraseña en el servidor: mínimo 8 caracteres,
--     mayúscula, minúscula, número y carácter especial obligatorio.
--  4. Tokens de sesión almacenados únicamente como hash SHA-256.
--  5. Protección anti fuerza bruta (límite de intentos fallidos por usuario).
--  6. RLS activado y acceso directo revocado en todas las tablas; toda lectura
--     y escritura pasa por funciones RPC SECURITY DEFINER validadas.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
SET search_path TO public, extensions;

-- ----------------------------------------------------------------------------
-- 1. ESQUEMA PRIVADO DE SEGURIDAD (inaccesible por API pública / PostgREST)
-- ----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private_security;
REVOKE ALL ON SCHEMA private_security FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS private_security.app_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Genera automáticamente un pepper secreto único dentro de tu base Supabase
INSERT INTO private_security.app_config (key, value)
VALUES ('password_pepper', encode(gen_random_bytes(32), 'hex'))
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS private_security.login_attempts (
  username TEXT PRIMARY KEY,
  failed_count INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. TABLAS PRINCIPALES (con RLS bloqueado para acceso directo)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  base_salary_monthly NUMERIC(14, 2) NOT NULL DEFAULT 0,
  daily_mantra TEXT NOT NULL DEFAULT 'Cada dólar extra cuenta. El 9-5 no suma.',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sessions (
  token_hash TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS public.duels (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL DEFAULT 'TÚ VS TU BRO 2027',
  currency TEXT NOT NULL DEFAULT 'USD',
  currency_symbol TEXT NOT NULL DEFAULT '$',
  yearly_goal NUMERIC(14, 2) NOT NULL DEFAULT 20800,
  stake TEXT NOT NULL DEFAULT '',
  year INTEGER NOT NULL DEFAULT 2027,
  player1_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  player2_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'waiting',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.transactions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  duel_id BIGINT REFERENCES public.duels(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('extra', 'base', 'expense')),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  breakdown TEXT NOT NULL DEFAULT '',
  paid_from TEXT NOT NULL DEFAULT 'base' CHECK (paid_from IN ('base', 'extra', 'mixed')),
  share_in_duel BOOLEAN NOT NULL DEFAULT TRUE,
  tx_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reactions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  transaction_id BIGINT NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (transaction_id, user_id, emoji)
);

CREATE INDEX IF NOT EXISTS idx_tx_user_type ON public.transactions(user_id, type);
CREATE INDEX IF NOT EXISTS idx_tx_duel ON public.transactions(duel_id, type);
CREATE INDEX IF NOT EXISTS idx_duels_players ON public.duels(player1_id, player2_id);

-- Bloqueo estricto RLS: nadie desde el cliente puede leer/escribir tablas directo
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.duels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.users, public.sessions, public.duels, public.transactions, public.reactions
FROM anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. FUNCIONES INTERNAS DE CRIPTOGRAFÍA Y VALIDACIÓN (private_security)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private_security.get_pepper()
RETURNS TEXT
LANGUAGE SQL
SECURITY DEFINER
SET search_path = private_security, public, extensions
AS $$
  SELECT value FROM private_security.app_config WHERE key = 'password_pepper' LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private_security.validate_password_strength(p_password TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private_security, public, extensions
AS $$
BEGIN
  IF p_password IS NULL OR char_length(p_password) < 8 THEN
    RAISE EXCEPTION 'La contraseña debe tener al menos 8 caracteres.';
  END IF;
  IF char_length(p_password) > 128 THEN
    RAISE EXCEPTION 'La contraseña no puede superar los 128 caracteres.';
  END IF;
  IF p_password !~ '[a-z]' THEN
    RAISE EXCEPTION 'La contraseña debe incluir al menos una letra minúscula.';
  END IF;
  IF p_password !~ '[A-Z]' THEN
    RAISE EXCEPTION 'La contraseña debe incluir al menos una letra mayúscula.';
  END IF;
  IF p_password !~ '[0-9]' THEN
    RAISE EXCEPTION 'La contraseña debe incluir al menos un número.';
  END IF;
  IF p_password !~ '[^A-Za-z0-9[:space:]]' THEN
    RAISE EXCEPTION USING MESSAGE = 'La contraseña debe incluir al menos un carácter especial (ej. !@#$%&*_-).';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private_security.hash_password(p_password TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private_security, public, extensions
AS $$
DECLARE
  v_pepper TEXT;
  v_prehash TEXT;
BEGIN
  v_pepper := private_security.get_pepper();
  v_prehash := encode(hmac(convert_to(p_password, 'UTF8'), convert_to(v_pepper, 'UTF8'), 'sha256'), 'hex');
  RETURN crypt(v_prehash, gen_salt('bf', 12));
END;
$$;

CREATE OR REPLACE FUNCTION private_security.verify_password(p_password TEXT, p_stored_hash TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private_security, public, extensions
AS $$
DECLARE
  v_pepper TEXT;
  v_prehash TEXT;
BEGIN
  IF p_password IS NULL OR p_stored_hash IS NULL THEN
    RETURN FALSE;
  END IF;
  v_pepper := private_security.get_pepper();
  v_prehash := encode(hmac(convert_to(p_password, 'UTF8'), convert_to(v_pepper, 'UTF8'), 'sha256'), 'hex');
  RETURN crypt(v_prehash, p_stored_hash) = p_stored_hash;
END;
$$;

CREATE OR REPLACE FUNCTION private_security.hash_token(p_token TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
SET search_path = private_security, public, extensions
AS $$
  SELECT encode(digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex');
$$;

CREATE OR REPLACE FUNCTION private_security.require_session_user(p_token TEXT)
RETURNS public.users
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private_security, public, extensions
AS $$
DECLARE
  v_hash TEXT;
  v_user public.users;
BEGIN
  IF p_token IS NULL OR length(trim(p_token)) < 16 THEN
    RAISE EXCEPTION 'Debes iniciar sesión para continuar.';
  END IF;

  v_hash := private_security.hash_token(p_token);

  SELECT u.* INTO v_user
  FROM public.sessions s
  JOIN public.users u ON u.id = s.user_id
  WHERE s.token_hash = v_hash AND s.expires_at > NOW()
  LIMIT 1;

  IF v_user.id IS NULL THEN
    DELETE FROM public.sessions WHERE token_hash = v_hash;
    RAISE EXCEPTION 'Sesión inválida o expirada. Inicia sesión nuevamente.';
  END IF;

  RETURN v_user;
END;
$$;

CREATE OR REPLACE FUNCTION private_security.currency_symbol_for(p_code TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT CASE upper(COALESCE(p_code, 'USD'))
    WHEN 'USD' THEN '$'
    WHEN 'MXN' THEN '$'
    WHEN 'COP' THEN '$'
    WHEN 'ARS' THEN '$'
    WHEN 'CLP' THEN '$'
    WHEN 'PEN' THEN 'S/'
    WHEN 'DOP' THEN 'RD$'
    WHEN 'EUR' THEN '€'
    WHEN 'CRC' THEN '₡'
    WHEN 'GTQ' THEN 'Q'
    ELSE '$'
  END;
$$;

CREATE OR REPLACE FUNCTION private_security.build_user_json(u public.users)
RETURNS JSONB
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'id', u.id,
    'username', u.username,
    'displayName', u.display_name,
    'baseSalaryMonthly', u.base_salary_monthly::float8,
    'dailyMantra', u.daily_mantra
  );
$$;

CREATE OR REPLACE FUNCTION private_security.build_duel_json(p_duel_id BIGINT, p_current_user_id BIGINT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private_security, public, extensions
AS $$
DECLARE
  v_duel public.duels;
  v_p1 public.users;
  v_p2 public.users;
  v_p1_total NUMERIC := 0;
  v_p2_total NUMERIC := 0;
  v_p1_count INT := 0;
  v_p2_count INT := 0;
  v_p1_weeks INT := 0;
  v_p2_weeks INT := 0;
  v_combined NUMERIC := 0;
  v_p1_pct NUMERIC := 50;
  v_p2_pct NUMERIC := 50;
  v_is_p1 BOOLEAN;
  v_me_total NUMERIC;
  v_rival_total NUMERIC;
  v_diff NUMERIC;
  v_headline TEXT;
  v_sub TEXT;
  v_series JSONB := '[]'::jsonb;
  v_strategies JSONB := '[]'::jsonb;
  v_current_week INT;
BEGIN
  IF p_duel_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_duel FROM public.duels WHERE id = p_duel_id;
  IF v_duel.id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_p1 FROM public.users WHERE id = v_duel.player1_id;
  IF v_duel.player2_id IS NOT NULL THEN
    SELECT * INTO v_p2 FROM public.users WHERE id = v_duel.player2_id;
  END IF;

  SELECT
    COALESCE(SUM(CASE WHEN user_id = v_duel.player1_id THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN user_id = v_duel.player2_id THEN amount ELSE 0 END), 0),
    COALESCE(COUNT(*) FILTER (WHERE user_id = v_duel.player1_id), 0),
    COALESCE(COUNT(*) FILTER (WHERE user_id = v_duel.player2_id), 0),
    COALESCE(COUNT(DISTINCT to_char(tx_date, 'IYYY-IW')) FILTER (WHERE user_id = v_duel.player1_id), 0),
    COALESCE(COUNT(DISTINCT to_char(tx_date, 'IYYY-IW')) FILTER (WHERE user_id = v_duel.player2_id), 0)
  INTO v_p1_total, v_p2_total, v_p1_count, v_p2_count, v_p1_weeks, v_p2_weeks
  FROM public.transactions
  WHERE duel_id = v_duel.id AND type = 'extra';

  v_combined := v_p1_total + v_p2_total;
  IF v_combined > 0 THEN
    v_p1_pct := ROUND((v_p1_total / v_combined) * 100, 1);
    v_p2_pct := ROUND(100 - v_p1_pct, 1);
  END IF;

  v_is_p1 := (p_current_user_id = v_duel.player1_id);
  v_me_total := CASE WHEN v_is_p1 THEN v_p1_total ELSE v_p2_total END;
  v_rival_total := CASE WHEN v_is_p1 THEN v_p2_total ELSE v_p1_total END;
  v_diff := v_me_total - v_rival_total;

  IF v_p2.id IS NULL THEN
    v_headline := 'ESPERANDO A TU RIVAL EN LA ARENA';
    v_sub := format('Comparte el ID %s con tu compañero. Ya puedes sumar ingresos extra para tomar ventaja.', v_duel.code);
  ELSIF v_me_total = 0 AND v_rival_total = 0 THEN
    v_headline := 'ROUND 2027 INICIADO · MARCADOR 0 - 0';
    v_sub := 'El primero en registrar un ingreso extra fuera del 9-5 toma la corona.';
  ELSIF v_diff > 0 THEN
    v_headline := format('VAS GANANDO POR %s%s', v_duel.currency_symbol, trim(trailing '.' from trim(trailing '0' from to_char(ABS(v_diff), 'FM999,999,990.00'))));
    v_sub := 'No bajes el ritmo: cada domingo tu compañero buscará remontarte.';
  ELSIF v_diff < 0 THEN
    v_headline := format('ESTÁS A %s%s DE EMPATAR', v_duel.currency_symbol, trim(trailing '.' from trim(trailing '0' from to_char(ABS(v_diff), 'FM999,999,990.00'))));
    v_sub := 'Aunque vayas 2.º, igual estás ganando dinero extra y experiencia real. ¡A remontar!';
  ELSE
    v_headline := 'EMPATE TÉCNICO EN LA ARENA';
    v_sub := 'El próximo ingreso extra decide quién lidera esta semana.';
  END IF;

  -- Serie semanal acumulada
  WITH weekly AS (
    SELECT
      'S' || lpad(LEAST(52, GREATEST(1, EXTRACT(WEEK FROM tx_date)::int))::text, 2, '0') AS week_key,
      SUM(CASE WHEN user_id = v_duel.player1_id THEN amount ELSE 0 END) AS p1_sum,
      SUM(CASE WHEN user_id = v_duel.player2_id THEN amount ELSE 0 END) AS p2_sum
    FROM public.transactions
    WHERE duel_id = v_duel.id AND type = 'extra'
    GROUP BY 1
  ),
  cumulative AS (
    SELECT
      week_key,
      SUM(p1_sum) OVER (ORDER BY week_key) AS p1_cum,
      SUM(p2_sum) OVER (ORDER BY week_key) AS p2_cum
    FROM weekly
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'week', week_key,
        'p1', ROUND(p1_cum, 2)::float8,
        'p2', ROUND(p2_cum, 2)::float8
      )
      ORDER BY week_key
    ),
    '[]'::jsonb
  ) INTO v_series
  FROM cumulative;

  -- Estrategias compartidas (solo ingresos extra)
  SELECT COALESCE(
    jsonb_agg(item ORDER BY tx_date DESC, tx_id DESC),
    '[]'::jsonb
  ) INTO v_strategies
  FROM (
    SELECT
      t.id AS tx_id,
      t.tx_date,
      jsonb_build_object(
        'id', t.id,
        'userId', t.user_id,
        'isMe', t.user_id = p_current_user_id,
        'side', CASE WHEN t.user_id = v_duel.player1_id THEN 'p1' ELSE 'p2' END,
        'displayName', u.display_name,
        'username', u.username,
        'amount', ROUND(t.amount, 2)::float8,
        'title', t.title,
        'category', t.category,
        'breakdown', t.breakdown,
        'txDate', to_char(t.tx_date, 'YYYY-MM-DD'),
        'reactions', COALESCE((
          SELECT jsonb_object_agg(emoji, cnt)
          FROM (
            SELECT r.emoji, COUNT(*)::int AS cnt
            FROM public.reactions r
            WHERE r.transaction_id = t.id
            GROUP BY r.emoji
          ) rc
        ), '{}'::jsonb),
        'myReactions', COALESCE((
          SELECT jsonb_agg(r.emoji)
          FROM public.reactions r
          WHERE r.transaction_id = t.id AND r.user_id = p_current_user_id
        ), '[]'::jsonb)
      ) AS item
    FROM public.transactions t
    JOIN public.users u ON u.id = t.user_id
    WHERE t.duel_id = v_duel.id
      AND t.type = 'extra'
      AND (t.share_in_duel = TRUE OR t.user_id = p_current_user_id)
    ORDER BY t.tx_date DESC, t.id DESC
    LIMIT 50
  ) s;

  v_current_week := LEAST(52, GREATEST(1, EXTRACT(WEEK FROM CURRENT_DATE)::int));

  RETURN jsonb_build_object(
    'id', v_duel.id,
    'code', v_duel.code,
    'title', v_duel.title,
    'currency', v_duel.currency,
    'currencySymbol', v_duel.currency_symbol,
    'yearlyGoal', v_duel.yearly_goal::float8,
    'stake', v_duel.stake,
    'year', v_duel.year,
    'status', v_duel.status,
    'currentWeek', v_current_week,
    'mySide', CASE WHEN v_is_p1 THEN 'p1' ELSE 'p2' END,
    'combinedExtra', ROUND(v_combined, 2)::float8,
    'goalProgressPct', LEAST(100, ROUND((v_combined / GREATEST(v_duel.yearly_goal, 1)) * 100, 1))::float8,
    'motivationHeadline', v_headline,
    'motivationSub', v_sub,
    'player1', jsonb_build_object(
      'id', v_p1.id,
      'username', v_p1.username,
      'displayName', v_p1.display_name,
      'dailyMantra', v_p1.daily_mantra,
      'extraTotal', ROUND(v_p1_total, 2)::float8,
      'extraCount', v_p1_count,
      'pct', v_p1_pct::float8,
      'activeWeeks', v_p1_weeks,
      'isMe', v_p1.id = p_current_user_id
    ),
    'player2', CASE WHEN v_p2.id IS NOT NULL THEN jsonb_build_object(
      'id', v_p2.id,
      'username', v_p2.username,
      'displayName', v_p2.display_name,
      'dailyMantra', v_p2.daily_mantra,
      'extraTotal', ROUND(v_p2_total, 2)::float8,
      'extraCount', v_p2_count,
      'pct', v_p2_pct::float8,
      'activeWeeks', v_p2_weeks,
      'isMe', v_p2.id = p_current_user_id
    ) ELSE NULL END,
    'series', v_series,
    'strategies', v_strategies
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. FUNCIONES RPC PÚBLICAS (Única puerta de entrada desde el frontend)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.rpc_auth_register(
  p_username TEXT,
  p_display_name TEXT,
  p_password TEXT,
  p_base_salary_monthly NUMERIC DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_security, extensions
AS $$
DECLARE
  v_username TEXT := lower(trim(COALESCE(p_username, '')));
  v_display TEXT := trim(COALESCE(p_display_name, ''));
  v_user public.users;
  v_token TEXT;
BEGIN
  IF v_username !~ '^[a-z0-9_.-]{3,24}$' THEN
    RAISE EXCEPTION 'El usuario debe tener entre 3 y 24 caracteres (letras, números, . _ -).';
  END IF;
  IF char_length(v_display) < 2 OR char_length(v_display) > 32 THEN
    RAISE EXCEPTION 'Ingresa un nombre visible de entre 2 y 32 caracteres.';
  END IF;

  PERFORM private_security.validate_password_strength(p_password);

  IF EXISTS (SELECT 1 FROM public.users WHERE username = v_username) THEN
    RAISE EXCEPTION 'Ese nombre de usuario ya está en uso. Prueba con otro.';
  END IF;

  INSERT INTO public.users (username, display_name, password_hash, base_salary_monthly)
  VALUES (
    v_username,
    v_display,
    private_security.hash_password(p_password),
    GREATEST(0, COALESCE(p_base_salary_monthly, 0))
  )
  RETURNING * INTO v_user;

  v_token := encode(gen_random_bytes(32), 'hex');
  INSERT INTO public.sessions (token_hash, user_id, expires_at)
  VALUES (private_security.hash_token(v_token), v_user.id, NOW() + INTERVAL '30 days');

  RETURN jsonb_build_object(
    'token', v_token,
    'user', private_security.build_user_json(v_user),
    'duel', NULL
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_auth_login(
  p_username TEXT,
  p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_security, extensions
AS $$
DECLARE
  v_username TEXT := lower(trim(COALESCE(p_username, '')));
  v_attempt private_security.login_attempts;
  v_user public.users;
  v_token TEXT;
  v_duel_id BIGINT;
BEGIN
  SELECT * INTO v_attempt FROM private_security.login_attempts WHERE username = v_username;
  IF v_attempt.locked_until IS NOT NULL AND v_attempt.locked_until > NOW() THEN
    RAISE EXCEPTION 'Demasiados intentos fallidos. Espera unos minutos antes de reintentar.';
  END IF;

  SELECT * INTO v_user FROM public.users WHERE username = v_username;
  IF v_user.id IS NULL OR NOT private_security.verify_password(p_password, v_user.password_hash) THEN
    INSERT INTO private_security.login_attempts (username, failed_count, locked_until, updated_at)
    VALUES (v_username, 1, NULL, NOW())
    ON CONFLICT (username) DO UPDATE SET
      failed_count = CASE
        WHEN private_security.login_attempts.updated_at < NOW() - INTERVAL '15 minutes' THEN 1
        ELSE private_security.login_attempts.failed_count + 1
      END,
      locked_until = CASE
        WHEN private_security.login_attempts.failed_count + 1 >= 8 THEN NOW() + INTERVAL '15 minutes'
        ELSE NULL
      END,
      updated_at = NOW();

    RAISE EXCEPTION 'Usuario o contraseña incorrectos.';
  END IF;

  DELETE FROM private_security.login_attempts WHERE username = v_username;

  v_token := encode(gen_random_bytes(32), 'hex');
  INSERT INTO public.sessions (token_hash, user_id, expires_at)
  VALUES (private_security.hash_token(v_token), v_user.id, NOW() + INTERVAL '30 days');

  SELECT id INTO v_duel_id
  FROM public.duels
  WHERE player1_id = v_user.id OR player2_id = v_user.id
  ORDER BY id DESC LIMIT 1;

  RETURN jsonb_build_object(
    'token', v_token,
    'user', private_security.build_user_json(v_user),
    'duel', private_security.build_duel_json(v_duel_id, v_user.id)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_auth_me(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_security, extensions
AS $$
DECLARE
  v_user public.users;
  v_duel_id BIGINT;
BEGIN
  IF p_token IS NULL OR length(trim(p_token)) < 16 THEN
    RETURN jsonb_build_object('user', NULL, 'duel', NULL);
  END IF;

  BEGIN
    v_user := private_security.require_session_user(p_token);
  EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('user', NULL, 'duel', NULL);
  END;

  SELECT id INTO v_duel_id
  FROM public.duels
  WHERE player1_id = v_user.id OR player2_id = v_user.id
  ORDER BY id DESC LIMIT 1;

  RETURN jsonb_build_object(
    'user', private_security.build_user_json(v_user),
    'duel', private_security.build_duel_json(v_duel_id, v_user.id)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_auth_logout(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_security, extensions
AS $$
BEGIN
  IF p_token IS NOT NULL AND length(trim(p_token)) > 0 THEN
    DELETE FROM public.sessions WHERE token_hash = private_security.hash_token(p_token);
  END IF;
  RETURN jsonb_build_object('ok', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_user_update_profile(
  p_token TEXT,
  p_display_name TEXT,
  p_base_salary_monthly NUMERIC,
  p_daily_mantra TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_security, extensions
AS $$
DECLARE
  v_user public.users;
  v_display TEXT := trim(COALESCE(p_display_name, ''));
  v_mantra TEXT := left(trim(COALESCE(p_daily_mantra, '')), 140);
BEGIN
  v_user := private_security.require_session_user(p_token);
  IF char_length(v_display) < 2 OR char_length(v_display) > 32 THEN
    RAISE EXCEPTION 'El nombre debe tener entre 2 y 32 caracteres.';
  END IF;
  IF COALESCE(p_base_salary_monthly, 0) < 0 THEN
    RAISE EXCEPTION 'El sueldo base mensual no es válido.';
  END IF;

  UPDATE public.users
  SET display_name = v_display,
      base_salary_monthly = COALESCE(p_base_salary_monthly, 0),
      daily_mantra = v_mantra
  WHERE id = v_user.id
  RETURNING * INTO v_user;

  RETURN jsonb_build_object('user', private_security.build_user_json(v_user));
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_duel_create(
  p_token TEXT,
  p_title TEXT DEFAULT 'TÚ VS TU BRO 2027',
  p_currency TEXT DEFAULT 'USD',
  p_yearly_goal NUMERIC DEFAULT 20800,
  p_stake TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_security, extensions
AS $$
DECLARE
  v_user public.users;
  v_existing_id BIGINT;
  v_code TEXT;
  v_chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_duel_id BIGINT;
  v_currency TEXT := upper(COALESCE(NULLIF(trim(p_currency), ''), 'USD'));
BEGIN
  v_user := private_security.require_session_user(p_token);

  SELECT id INTO v_existing_id FROM public.duels
  WHERE player1_id = v_user.id OR player2_id = v_user.id
  ORDER BY id DESC LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    RAISE EXCEPTION 'Ya participas en un duelo activo.';
  END IF;

  LOOP
    v_code := 'VS27-' ||
      substr(v_chars, (get_byte(gen_random_bytes(1), 0) % length(v_chars)) + 1, 1) ||
      substr(v_chars, (get_byte(gen_random_bytes(1), 0) % length(v_chars)) + 1, 1) ||
      substr(v_chars, (get_byte(gen_random_bytes(1), 0) % length(v_chars)) + 1, 1) ||
      substr(v_chars, (get_byte(gen_random_bytes(1), 0) % length(v_chars)) + 1, 1);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.duels WHERE code = v_code);
  END LOOP;

  INSERT INTO public.duels (code, title, currency, currency_symbol, yearly_goal, stake, year, player1_id, status)
  VALUES (
    v_code,
    COALESCE(NULLIF(left(trim(p_title), 60), ''), 'TÚ VS TU BRO 2027'),
    v_currency,
    private_security.currency_symbol_for(v_currency),
    GREATEST(100, COALESCE(p_yearly_goal, 20800)),
    left(trim(COALESCE(p_stake, '')), 120),
    2027,
    v_user.id,
    'waiting'
  )
  RETURNING id INTO v_duel_id;

  UPDATE public.transactions SET duel_id = v_duel_id WHERE user_id = v_user.id AND duel_id IS NULL;

  RETURN jsonb_build_object('duel', private_security.build_duel_json(v_duel_id, v_user.id));
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_duel_join(p_token TEXT, p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_security, extensions
AS $$
DECLARE
  v_user public.users;
  v_code TEXT := upper(trim(COALESCE(p_code, '')));
  v_duel public.duels;
BEGIN
  v_user := private_security.require_session_user(p_token);

  IF EXISTS (SELECT 1 FROM public.duels WHERE player1_id = v_user.id OR player2_id = v_user.id) THEN
    RAISE EXCEPTION 'Ya estás dentro de un duelo activo.';
  END IF;

  SELECT * INTO v_duel FROM public.duels WHERE code = v_code;
  IF v_duel.id IS NULL THEN
    RAISE EXCEPTION 'No existe ningún duelo con el ID "%". Verifica con tu compañero.', v_code;
  END IF;
  IF v_duel.player1_id = v_user.id THEN
    RAISE EXCEPTION 'No puedes unirte a tu propio duelo como rival.';
  END IF;
  IF v_duel.player2_id IS NOT NULL THEN
    RAISE EXCEPTION 'Este duelo ya tiene 2 jugadores activos.';
  END IF;

  UPDATE public.duels SET player2_id = v_user.id, status = 'active' WHERE id = v_duel.id;
  UPDATE public.transactions SET duel_id = v_duel.id WHERE user_id = v_user.id AND duel_id IS NULL;

  RETURN jsonb_build_object('duel', private_security.build_duel_json(v_duel.id, v_user.id));
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_duel_get_active(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_security, extensions
AS $$
DECLARE
  v_user public.users;
  v_duel_id BIGINT;
BEGIN
  v_user := private_security.require_session_user(p_token);
  SELECT id INTO v_duel_id FROM public.duels
  WHERE player1_id = v_user.id OR player2_id = v_user.id
  ORDER BY id DESC LIMIT 1;

  RETURN jsonb_build_object('duel', private_security.build_duel_json(v_duel_id, v_user.id));
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_duel_update(
  p_token TEXT,
  p_title TEXT,
  p_yearly_goal NUMERIC,
  p_stake TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_security, extensions
AS $$
DECLARE
  v_user public.users;
  v_duel_id BIGINT;
BEGIN
  v_user := private_security.require_session_user(p_token);
  SELECT id INTO v_duel_id FROM public.duels
  WHERE player1_id = v_user.id OR player2_id = v_user.id
  ORDER BY id DESC LIMIT 1;

  IF v_duel_id IS NULL THEN
    RAISE EXCEPTION 'No tienes un duelo activo.';
  END IF;

  UPDATE public.duels
  SET title = COALESCE(NULLIF(left(trim(p_title), 60), ''), title),
      yearly_goal = GREATEST(100, COALESCE(p_yearly_goal, yearly_goal)),
      stake = left(trim(COALESCE(p_stake, '')), 120)
  WHERE id = v_duel_id;

  RETURN jsonb_build_object('duel', private_security.build_duel_json(v_duel_id, v_user.id));
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_finance_summary(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_security, extensions
AS $$
DECLARE
  v_user public.users;
  v_base NUMERIC := 0;
  v_extra NUMERIC := 0;
  v_expense NUMERIC := 0;
  v_exp_base NUMERIC := 0;
  v_exp_extra NUMERIC := 0;
  v_income NUMERIC := 0;
  v_net NUMERIC := 0;
  v_rate NUMERIC := 0;
  v_exp_cats JSONB := '[]'::jsonb;
  v_extra_cats JSONB := '[]'::jsonb;
  v_txs JSONB := '[]'::jsonb;
BEGIN
  v_user := private_security.require_session_user(p_token);

  SELECT
    COALESCE(SUM(CASE WHEN type = 'base' THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN type = 'extra' THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN type = 'expense' AND paid_from <> 'extra' THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN type = 'expense' AND paid_from = 'extra' THEN amount ELSE 0 END), 0)
  INTO v_base, v_extra, v_expense, v_exp_base, v_exp_extra
  FROM public.transactions
  WHERE user_id = v_user.id;

  v_income := v_base + v_extra;
  v_net := v_income - v_expense;
  IF v_income > 0 THEN
    v_rate := ROUND((v_net / v_income) * 100, 1);
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'category', category,
      'amount', ROUND(total, 2)::float8,
      'pct', CASE WHEN v_expense > 0 THEN ROUND((total / v_expense) * 100, 1)::float8 ELSE 0 END
    ) ORDER BY total DESC
  ), '[]'::jsonb)
  INTO v_exp_cats
  FROM (
    SELECT category, SUM(amount) AS total
    FROM public.transactions
    WHERE user_id = v_user.id AND type = 'expense'
    GROUP BY category
  ) e;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'category', category,
      'amount', ROUND(total, 2)::float8,
      'pct', CASE WHEN v_extra > 0 THEN ROUND((total / v_extra) * 100, 1)::float8 ELSE 0 END
    ) ORDER BY total DESC
  ), '[]'::jsonb)
  INTO v_extra_cats
  FROM (
    SELECT category, SUM(amount) AS total
    FROM public.transactions
    WHERE user_id = v_user.id AND type = 'extra'
    GROUP BY category
  ) x;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', id,
      'type', type,
      'amount', ROUND(amount, 2)::float8,
      'title', title,
      'category', category,
      'breakdown', breakdown,
      'paidFrom', paid_from,
      'shareInDuel', share_in_duel,
      'txDate', to_char(tx_date, 'YYYY-MM-DD'),
      'createdAt', created_at
    ) ORDER BY tx_date DESC, id DESC
  ), '[]'::jsonb)
  INTO v_txs
  FROM public.transactions
  WHERE user_id = v_user.id;

  RETURN jsonb_build_object(
    'summary', jsonb_build_object(
      'baseSalaryMonthly', v_user.base_salary_monthly::float8,
      'totalBase', ROUND(v_base, 2)::float8,
      'totalExtra', ROUND(v_extra, 2)::float8,
      'totalIncome', ROUND(v_income, 2)::float8,
      'totalExpense', ROUND(v_expense, 2)::float8,
      'expenseFromBase', ROUND(v_exp_base, 2)::float8,
      'expenseFromExtra', ROUND(v_exp_extra, 2)::float8,
      'netBalance', ROUND(v_net, 2)::float8,
      'savingsRate', v_rate::float8,
      'expenseBreakdown', v_exp_cats,
      'extraBreakdown', v_extra_cats
    ),
    'transactions', v_txs
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_tx_create(
  p_token TEXT,
  p_type TEXT,
  p_amount NUMERIC,
  p_title TEXT,
  p_category TEXT DEFAULT 'Otros',
  p_breakdown TEXT DEFAULT '',
  p_paid_from TEXT DEFAULT 'base',
  p_share_in_duel BOOLEAN DEFAULT TRUE,
  p_tx_date DATE DEFAULT CURRENT_DATE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_security, extensions
AS $$
DECLARE
  v_user public.users;
  v_duel_id BIGINT;
  v_tx_id BIGINT;
  v_title TEXT := left(trim(COALESCE(p_title, '')), 80);
  v_breakdown TEXT := left(trim(COALESCE(p_breakdown, '')), 400);
  v_paid_from TEXT := CASE WHEN p_paid_from IN ('base', 'extra', 'mixed') THEN p_paid_from ELSE 'base' END;
BEGIN
  v_user := private_security.require_session_user(p_token);

  IF p_type NOT IN ('extra', 'base', 'expense') THEN
    RAISE EXCEPTION 'Tipo de movimiento no válido.';
  END IF;
  IF COALESCE(p_amount, 0) <= 0 THEN
    RAISE EXCEPTION 'El monto debe ser mayor a 0.';
  END IF;
  IF char_length(v_title) < 1 THEN
    RAISE EXCEPTION 'Agrega un concepto o título para este registro.';
  END IF;
  IF p_type = 'extra' AND char_length(v_breakdown) < 3 THEN
    RAISE EXCEPTION 'Explica brevemente cómo te ganaste este ingreso extra.';
  END IF;
  IF p_type = 'expense' AND char_length(v_breakdown) < 2 THEN
    RAISE EXCEPTION 'Indica en qué te lo gastaste para llevar un buen control.';
  END IF;

  SELECT id INTO v_duel_id FROM public.duels
  WHERE player1_id = v_user.id OR player2_id = v_user.id
  ORDER BY id DESC LIMIT 1;

  INSERT INTO public.transactions (
    user_id, duel_id, type, amount, title, category, breakdown, paid_from, share_in_duel, tx_date
  )
  VALUES (
    v_user.id,
    v_duel_id,
    p_type,
    ROUND(p_amount, 2),
    v_title,
    left(COALESCE(NULLIF(trim(p_category), ''), 'Otros'), 40),
    v_breakdown,
    v_paid_from,
    CASE WHEN p_type = 'extra' THEN COALESCE(p_share_in_duel, TRUE) ELSE FALSE END,
    COALESCE(p_tx_date, CURRENT_DATE)
  )
  RETURNING id INTO v_tx_id;

  RETURN jsonb_build_object(
    'id', v_tx_id,
    'duel', private_security.build_duel_json(v_duel_id, v_user.id)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_tx_delete(p_token TEXT, p_tx_id BIGINT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_security, extensions
AS $$
DECLARE
  v_user public.users;
  v_duel_id BIGINT;
BEGIN
  v_user := private_security.require_session_user(p_token);

  DELETE FROM public.transactions
  WHERE id = p_tx_id AND user_id = v_user.id
  RETURNING duel_id INTO v_duel_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Movimiento no encontrado.';
  END IF;

  IF v_duel_id IS NULL THEN
    SELECT id INTO v_duel_id FROM public.duels
    WHERE player1_id = v_user.id OR player2_id = v_user.id
    ORDER BY id DESC LIMIT 1;
  END IF;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'duel', private_security.build_duel_json(v_duel_id, v_user.id)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_strategy_react(
  p_token TEXT,
  p_tx_id BIGINT,
  p_emoji TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_security, extensions
AS $$
DECLARE
  v_user public.users;
  v_duel_id BIGINT;
  v_existing BIGINT;
BEGIN
  v_user := private_security.require_session_user(p_token);

  IF p_emoji NOT IN ('🔥', '💡', '💰', '⚡') THEN
    RAISE EXCEPTION 'Reacción no válida.';
  END IF;

  SELECT id INTO v_duel_id FROM public.duels
  WHERE player1_id = v_user.id OR player2_id = v_user.id
  ORDER BY id DESC LIMIT 1;

  IF v_duel_id IS NULL THEN
    RAISE EXCEPTION 'No tienes duelo activo.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.transactions
    WHERE id = p_tx_id AND duel_id = v_duel_id AND type = 'extra'
  ) THEN
    RAISE EXCEPTION 'Movimiento no encontrado en tu duelo.';
  END IF;

  SELECT id INTO v_existing FROM public.reactions
  WHERE transaction_id = p_tx_id AND user_id = v_user.id AND emoji = p_emoji;

  IF v_existing IS NOT NULL THEN
    DELETE FROM public.reactions WHERE id = v_existing;
  ELSE
    INSERT INTO public.reactions (transaction_id, user_id, emoji)
    VALUES (p_tx_id, v_user.id, p_emoji);
  END IF;

  RETURN jsonb_build_object('duel', private_security.build_duel_json(v_duel_id, v_user.id));
END;
$$;

-- Permisos de ejecución únicamente para las funciones RPC públicas
GRANT EXECUTE ON FUNCTION
  public.rpc_auth_register(TEXT, TEXT, TEXT, NUMERIC),
  public.rpc_auth_login(TEXT, TEXT),
  public.rpc_auth_me(TEXT),
  public.rpc_auth_logout(TEXT),
  public.rpc_user_update_profile(TEXT, TEXT, NUMERIC, TEXT),
  public.rpc_duel_create(TEXT, TEXT, TEXT, NUMERIC, TEXT),
  public.rpc_duel_join(TEXT, TEXT),
  public.rpc_duel_get_active(TEXT),
  public.rpc_duel_update(TEXT, TEXT, NUMERIC, TEXT),
  public.rpc_finance_summary(TEXT),
  public.rpc_tx_create(TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT, BOOLEAN, DATE),
  public.rpc_tx_delete(TEXT, BIGINT),
  public.rpc_strategy_react(TEXT, BIGINT, TEXT)
TO anon, authenticated;

-- Extensiones para la búsqueda de la tienda (disponibles en Neon, Supabase y PostgreSQL 16 estándar).
-- unaccent: buscar "cafe" encuentra "Café". pg_trgm: búsqueda tolerante a erratas y autocompletado.
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA public;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;--> statement-breakpoint
-- unaccent() no es IMMUTABLE y no se puede usar en columnas generadas ni índices.
-- Este envoltorio fija el diccionario y el esquema, así que sí es seguro marcarlo IMMUTABLE.
CREATE OR REPLACE FUNCTION public.immutable_unaccent(text)
  RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$;

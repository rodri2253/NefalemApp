// Configuración de Supabase (clips del gremio).
// Estos dos valores son PÚBLICOS por diseño: la seguridad la ponen las reglas de la base de datos
// (supabase/schema.sql). NUNCA pongas aquí la clave "service_role" ni el "secret" de Discord.
//
// Los encuentras en Supabase → Project Settings → API:
//   - Project URL                          → SUPABASE_URL
//   - publishable key (sb_publishable_…)   → SUPABASE_ANON_KEY
export const SUPABASE_URL = 'https://dwvfcqpoiptjzkgnkkvs.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_PN5u8UyOkv-07mO0Ns2Tog_aFqWOz_7';

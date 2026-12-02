// Configuración de Supabase (clips del gremio).
// Estos dos valores son PÚBLICOS por diseño: la seguridad la ponen las reglas de la base de datos
// (supabase/schema.sql). NUNCA pongas aquí la clave "service_role" ni el "secret" de Discord.
//
// Los encuentras en Supabase → Project Settings → API:
//   - Project URL           → SUPABASE_URL
//   - anon / public key     → SUPABASE_ANON_KEY
export const SUPABASE_URL = '';
export const SUPABASE_ANON_KEY = '';

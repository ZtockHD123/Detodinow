import "server-only"

import { createClient } from "@supabase/supabase-js"

import { supabaseUrl } from "@/lib/supabase/config"

/**
 * Cliente con la clave SECRETA: salta RLS. Solo para escrituras del servidor
 * (por ejemplo, actualizar un precio web). Nunca importarlo desde un componente cliente.
 * Devuelve null si la clave no está configurada.
 */
export function crearClienteAdmin() {
  const clave = process.env.SUPABASE_SECRET_KEY
  if (!supabaseUrl || !clave) return null
  return createClient(supabaseUrl, clave, { auth: { persistSession: false, autoRefreshToken: false } })
}

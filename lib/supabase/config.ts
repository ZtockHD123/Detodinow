// Solo la URL y la clave PUBLICABLE pueden ir al navegador (prefijo NEXT_PUBLIC_).
// La clave secreta / service_role jamás debe llevar ese prefijo ni usarse en componentes cliente.

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export function supabaseConfigurado(): boolean {
  return Boolean(supabaseUrl && supabasePublishableKey);
}

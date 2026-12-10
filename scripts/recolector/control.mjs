// Reglas de visita compartidas por el recolector (GitHub Actions) y la actualización al abrir una ficha (Next).
//
// La tabla control_recoleccion coordina a todos los procesos:
//   - Turno: como máximo UNA visita por cadena cada `pausa_ms` (mínimo 5 s), sumando todos los procesos.
//   - Detención: si un sitio responde 401/403/429/503, nadie lo vuelve a visitar en HORAS_DETENCION.
//   - robots.txt: el recolector lo guarda; la ficha lo usa sin volver a pedirlo.
// Nunca se saltan bloqueos técnicos (Ley 21.459 de delitos informáticos).

export const PAUSA_MINIMA_MS = 5000
export const CODIGOS_DE_ALTO = new Set([401, 403, 429, 503])
export const HORAS_DETENCION = 24

/** User-Agent honesto, con un contacto para que el sitio pueda escribirnos. */
export function userAgent(contacto) {
  return `DetodinowBot/0.3 (comparador de precios; ${contacto})`
}

export class SitioPidioParar extends Error {}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

/** Crea la fila de control de la cadena si no existe. */
export async function asegurarControl(supabase, cadenaId) {
  const { error } = await supabase
    .from("control_recoleccion")
    .upsert({ cadena_id: cadenaId }, { onConflict: "cadena_id", ignoreDuplicates: true })
  if (error) throw error
}

/**
 * @returns {Promise<{ ultima_visita: string, pausa_ms: number, detenida_hasta: string | null,
 *   motivo_detencion: string | null, robots_txt: string | null, robots_leido_en: string | null } | null>}
 */
export async function leerControl(supabase, cadenaId) {
  const { data, error } = await supabase
    .from("control_recoleccion")
    .select("ultima_visita, pausa_ms, detenida_hasta, motivo_detencion, robots_txt, robots_leido_en")
    .eq("cadena_id", cadenaId)
    .maybeSingle()
  if (error) throw error
  return data
}

export function estaDetenida(control, ahora = Date.now()) {
  return Boolean(control?.detenida_hasta && Date.parse(control.detenida_hasta) > ahora)
}

/**
 * Pide turno para visitar la cadena, esperando como máximo `esperaMaxMs`.
 * El turno se toma con una actualización condicional sobre el valor leído (compare-and-swap),
 * así dos procesos nunca obtienen el mismo turno.
 * @returns {Promise<"ok" | "ocupado" | "detenida">}
 */
export async function pedirTurno(supabase, cadenaId, { esperaMaxMs = Number.POSITIVE_INFINITY } = {}) {
  const limite = Date.now() + esperaMaxMs
  for (;;) {
    const control = await leerControl(supabase, cadenaId)
    if (!control) throw new Error(`La cadena ${cadenaId} no tiene fila en control_recoleccion`)
    const ahora = Date.now()
    if (estaDetenida(control, ahora)) return "detenida"

    const ultima = Date.parse(control.ultima_visita) // "-infinity" da NaN: nunca se ha visitado
    const pausa = Math.max(PAUSA_MINIMA_MS, control.pausa_ms)
    const libreDesde = Number.isFinite(ultima) ? ultima + pausa : 0

    if (ahora >= libreDesde) {
      const { data, error } = await supabase
        .from("control_recoleccion")
        .update({ ultima_visita: new Date(ahora).toISOString() })
        .eq("cadena_id", cadenaId)
        .eq("ultima_visita", control.ultima_visita)
        .select("cadena_id")
      if (error) throw error
      if (data.length === 1) return "ok"
      continue // otro proceso tomó el turno justo antes: volver a leer
    }

    const espera = Math.max(200, libreDesde - ahora)
    if (Date.now() + espera > limite) return "ocupado"
    await esperar(espera)
  }
}

/** Ningún proceso visitará la cadena durante HORAS_DETENCION. */
export async function detenerCadena(supabase, cadenaId, motivo) {
  const hasta = new Date(Date.now() + HORAS_DETENCION * 3600_000).toISOString()
  const { error } = await supabase
    .from("control_recoleccion")
    .update({ detenida_hasta: hasta, motivo_detencion: String(motivo).slice(0, 500) })
    .eq("cadena_id", cadenaId)
  if (error) throw error
}

/** Guarda el robots.txt recién leído y la pausa que corresponde según su Crawl-delay. */
export async function guardarRobots(supabase, cadenaId, texto, pausaMs) {
  const { error } = await supabase
    .from("control_recoleccion")
    .update({
      robots_txt: texto,
      robots_leido_en: new Date().toISOString(),
      pausa_ms: Math.max(PAUSA_MINIMA_MS, Math.round(pausaMs)),
    })
    .eq("cadena_id", cadenaId)
  if (error) throw error
}

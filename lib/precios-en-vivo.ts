import "server-only"

import robotsParser from "robots-parser"

import { CADENAS } from "@/scripts/recolector/cadenas.mjs"
import {
  CODIGOS_DE_ALTO,
  detenerCadena,
  estaDetenida,
  leerControl,
  pedirTurno,
  userAgent,
} from "@/scripts/recolector/control.mjs"
import { extraerProducto } from "@/scripts/recolector/extraer.mjs"
import { crearClienteAdmin } from "@/lib/supabase/admin"

// Al abrir una ficha, los precios web con más de una hora se vuelven a leer de la ficha de la cadena.
// Mismas reglas que el recolector: robots.txt, User-Agent honesto, turno compartido (1 visita cada 5 s
// por cadena entre todos los procesos) y detención total si el sitio responde con un bloqueo.

export const ANTIGUEDAD_MAXIMA_MS = 60 * 60 * 1000
/** Cuánto se espera un turno libre; si el recolector está usando la cadena, se deja para otra visita. */
const ESPERA_MAXIMA_TURNO_MS = 8000
/** El recolector relee robots.txt en cada ejecución (4 al día); si es más viejo que esto, no se visita. */
const VIGENCIA_ROBOTS_MS = 26 * 60 * 60 * 1000

type Admin = NonNullable<ReturnType<typeof crearClienteAdmin>>

type FilaPrecioWeb = {
  id: number
  cadena_id: number
  url: string
  cadena: { slug: string } | { slug: string }[] | null
}

/** La actualización en vivo solo funciona si el servidor tiene la clave secreta y el contacto del bot. */
export function actualizacionEnVivoActiva(): boolean {
  return Boolean(process.env.SUPABASE_SECRET_KEY && process.env.BOT_CONTACTO?.trim())
}

export function precioDesactualizado(capturadoEn: string, ahora = Date.now()): boolean {
  return ahora - Date.parse(capturadoEn) > ANTIGUEDAD_MAXIMA_MS
}

/**
 * Relee de la ficha de cada cadena los precios web desactualizados de un producto.
 * @returns cuántos precios se actualizaron
 */
export async function actualizarPreciosWeb(productoId: number): Promise<number> {
  const contacto = process.env.BOT_CONTACTO?.trim()
  const supabase = crearClienteAdmin()
  if (!supabase || !contacto) return 0

  const { data: producto, error } = await supabase
    .from("productos")
    .select("ean")
    .eq("id", productoId)
    .maybeSingle()
  if (error) throw error
  if (!producto?.ean) return 0

  const { data: filas, error: errorFilas } = await supabase
    .from("precios_web")
    .select("id, cadena_id, url, cadena:cadenas(slug)")
    .eq("producto_id", productoId)
    .lt("capturado_en", new Date(Date.now() - ANTIGUEDAD_MAXIMA_MS).toISOString())
  if (errorFilas) throw errorFilas

  // Cada fila es de una cadena distinta (unique cadena_id, producto_id): se pueden visitar en paralelo
  const resultados = await Promise.all(
    (filas as FilaPrecioWeb[]).map((fila) =>
      actualizarFila(supabase, fila, producto.ean, userAgent(contacto)).catch((e) => {
        console.error(`No se pudo actualizar el precio web ${fila.id}:`, e)
        return false
      }),
    ),
  )
  return resultados.filter(Boolean).length
}

async function actualizarFila(supabase: Admin, fila: FilaPrecioWeb, ean: string, agente: string): Promise<boolean> {
  const slug = Array.isArray(fila.cadena) ? fila.cadena[0]?.slug : fila.cadena?.slug
  const cadena = CADENAS.find((c) => c.slug === slug)
  if (!cadena || !cadena.esFichaProducto(fila.url)) return false

  const control = await leerControl(supabase, fila.cadena_id)
  if (!control?.robots_leido_en || estaDetenida(control)) return false
  if (Date.now() - Date.parse(control.robots_leido_en) > VIGENCIA_ROBOTS_MS) return false
  const robots = robotsParser(`${cadena.sitio}/robots.txt`, control.robots_txt ?? "")
  if (robots.isAllowed(fila.url, agente) === false) return false

  if ((await pedirTurno(supabase, fila.cadena_id, { esperaMaxMs: ESPERA_MAXIMA_TURNO_MS })) !== "ok") return false

  const respuesta = await fetch(fila.url, {
    headers: { "User-Agent": agente, Accept: "text/html,*/*;q=0.8" },
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  })

  if (CODIGOS_DE_ALTO.has(respuesta.status)) {
    await detenerCadena(supabase, fila.cadena_id, `respondió ${respuesta.status} en ${fila.url}`)
    return false
  }

  const ahora = new Date().toISOString()
  if (respuesta.status === 404 || respuesta.status === 410) {
    // La ficha ya no existe: el producto dejó de venderse en esa cadena
    const { error } = await supabase
      .from("precios_web")
      .update({ disponible: false, capturado_en: ahora })
      .eq("id", fila.id)
    if (error) throw error
    return true
  }
  if (!respuesta.ok) return false

  const datos = extraerProducto(await respuesta.text())
  // Si la ficha ahora muestra otro código de barras, no es el mismo producto: no se toca
  if (!datos || datos.ean !== ean) return false

  const { error } = await supabase
    .from("precios_web")
    .update({
      precio: datos.precio,
      precio_normal: datos.precioNormal,
      disponible: datos.disponible,
      capturado_en: ahora,
    })
    .eq("id", fila.id)
  if (error) throw error
  return true
}

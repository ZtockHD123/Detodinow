// Busca fotos de productos en Open Food Facts (OFF) por código de barras.
//
// Uso:
//   npm run imagenes -- --prueba --max 5     # consulta OFF pero no escribe en la base
//   npm run imagenes -- --max 300            # guarda hasta 300 productos revisados
//
// Condiciones de OFF que se respetan (https://world.openfoodfacts.org/terms-of-use):
//   - Fotos con licencia CC BY-SA 3.0: se guarda el enlace a la ficha de OFF para mostrar la atribución.
//   - Límite de su API: 15 consultas de producto por minuto. Aquí: una cada 5 s (12 por minuto).
//   - User-Agent que identifica la aplicación y un contacto.
//   - Se usa la foto mediana (400 px), no la original.
//   - Si OFF responde 429 o 5xx, se detiene y lo intenta al día siguiente.
// Un producto sin foto en OFF se vuelve a consultar recién después de 30 días.

import { parseArgs } from "node:util"
import { createClient } from "@supabase/supabase-js"

const { values: opciones } = parseArgs({
  options: {
    max: { type: "string", default: "300" },
    prueba: { type: "boolean", default: false },
  },
})

const MAX = Math.min(Math.max(Number(opciones.max) || 300, 1), 2000)
const PAUSA_MS = 5000
const DIAS_PARA_REINTENTAR = 30
const FOTO_PERMITIDA = /^https:\/\/images\.openfoodfacts\.org\/images\/products\/[\w./-]+\.(jpg|png|webp)$/

const contacto = process.env.BOT_CONTACTO?.trim()
if (!opciones.prueba && !contacto) salir("Falta BOT_CONTACTO en .env.local.")
const USER_AGENT = `Detodinow/0.2 (${contacto || "modo prueba"})`

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

function salir(mensaje) {
  console.error(`✖ ${mensaje}`)
  process.exit(1)
}

class OffPidioParar extends Error {}

/** Foto frontal de OFF (400 px), o null si el producto no está o no tiene foto. */
async function buscarFoto(ean) {
  const url = `https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=code,image_front_url`
  const respuesta = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(30_000),
  })
  if (respuesta.status === 429 || respuesta.status >= 500) {
    throw new OffPidioParar(`Open Food Facts respondió ${respuesta.status}`)
  }
  if (respuesta.status === 404) return null
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`)

  const datos = await respuesta.json()
  const foto = datos?.product?.image_front_url
  const esElMismo = datos?.status === 1 && String(datos.code).replace(/^0+/, "") === ean.replace(/^0+/, "")
  return esElMismo && typeof foto === "string" && FOTO_PERMITIDA.test(foto) ? foto : null
}

function crearClienteSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  // En modo prueba basta la clave pública (solo lee)
  const clave = opciones.prueba
    ? process.env.SUPABASE_SECRET_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    : process.env.SUPABASE_SECRET_KEY
  if (!url || !clave) salir("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY")
  return createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } })
}

async function productosPendientes(supabase) {
  const limite = new Date(Date.now() - DIAS_PARA_REINTENTAR * 86_400_000).toISOString()
  const { data, error } = await supabase
    .from("productos")
    .select("id, ean, nombre")
    .not("ean", "is", null)
    // Los códigos que empiezan con 2 son de uso interno de cada tienda (granel, pesables):
    // en OFF corresponden a otros productos, así que no se buscan.
    .not("ean", "like", "2%")
    .is("imagen_url", null)
    .or(`imagen_revisada_en.is.null,imagen_revisada_en.lt.${limite}`)
    .order("imagen_revisada_en", { ascending: true, nullsFirst: true })
    .order("id")
    .limit(MAX)
  if (error) throw new Error(`No se pudieron leer los productos: ${error.message}`)
  return data
}

async function main() {
  console.log(`Fotos Open Food Facts · ${opciones.prueba ? "MODO PRUEBA (no guarda nada)" : "guardando en Supabase"}`)
  const supabase = crearClienteSupabase()
  const productos = await productosPendientes(supabase)
  console.log(`${productos.length} productos por revisar`)

  const r = { conFoto: 0, sinFoto: 0, errores: 0 }
  for (const [i, producto] of productos.entries()) {
    if (i > 0) await esperar(PAUSA_MS)

    let foto
    try {
      foto = await buscarFoto(producto.ean)
    } catch (error) {
      if (error instanceof OffPidioParar) {
        console.warn(`⏸ ${error.message}: se detiene hasta la próxima ejecución.`)
        break
      }
      r.errores++
      console.warn(`  ! ${producto.nombre}: ${error.message}`)
      continue
    }

    if (foto) r.conFoto++
    else r.sinFoto++
    console.log(`  ${foto ? "✓" : "·"} ${producto.nombre}`)
    if (opciones.prueba) continue

    const cambios = foto
      ? {
          imagen_url: foto,
          imagen_fuente: "open_food_facts",
          imagen_fuente_url: `https://world.openfoodfacts.org/product/${producto.ean}`,
          imagen_revisada_en: new Date().toISOString(),
        }
      : { imagen_revisada_en: new Date().toISOString() }
    const { error } = await supabase.from("productos").update(cambios).eq("id", producto.id)
    if (error) {
      r.errores++
      console.warn(`  ! No se pudo guardar ${producto.nombre}: ${error.message}`)
    }
  }

  console.log(`\nCon foto ${r.conFoto} · sin foto en OFF ${r.sinFoto} · errores ${r.errores}`)
  if (r.errores > 0 && r.conFoto + r.sinFoto === 0) process.exit(1)
}

main().catch((error) => salir(error.message))

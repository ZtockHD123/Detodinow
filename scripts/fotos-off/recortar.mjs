// Quita el fondo a las fotos de Open Food Facts para que se vea solo el producto, sobre fondo blanco.
//
// Uso:
//   npm run recortar-fotos -- --prueba            # recorta en una carpeta local y arma hojas para revisar
//   npm run recortar-fotos -- --prueba --rehacer  # lo mismo, incluyendo las fotos ya recortadas
//   npm run recortar-fotos -- --max 60            # recorta y publica hasta 60 fotos
//
// Licencia: las fotos de OFF son CC BY-SA 3.0, que permite obras derivadas si se indica el cambio
// ("fondo eliminado", visible en la ficha) y se mantiene la licencia. La original queda guardada
// en imagen_original_url. Las fotos de las cadenas nunca se usan.
//
// Si el recorte no pasa los controles automáticos (scripts/fotos-off/recorte.mjs) o está en
// scripts/fotos-off/descartadas.mjs, el producto sigue mostrando la foto original.

import { createHash } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { parseArgs } from "node:util"
import { createClient } from "@supabase/supabase-js"
import sharp from "sharp"

import { DESCARTADAS } from "./descartadas.mjs"
import { recortarProducto } from "./recorte.mjs"

const { values: opciones } = parseArgs({
  options: {
    max: { type: "string", default: "60" },
    prueba: { type: "boolean", default: false },
    rehacer: { type: "boolean", default: false },
    carpeta: { type: "string", default: path.join(os.tmpdir(), "detodinow-recortes") },
  },
})

const MAX = Math.min(Math.max(Number(opciones.max) || 60, 1), 1000)
const BUCKET = "fotos-productos"
const PAUSA_OFF_MS = 2000
const FOTO_OFF = /^https:\/\/images\.openfoodfacts\.org\/images\/products\/[\w./-]+\.(jpg|png|webp)$/

const contacto = process.env.BOT_CONTACTO?.trim()
if (!opciones.prueba && !contacto) salir("Falta BOT_CONTACTO en .env.local.")
const USER_AGENT = `Detodinow/0.2 (${contacto || "modo prueba"})`

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

function salir(mensaje) {
  console.error(`✖ ${mensaje}`)
  process.exit(1)
}

class OffPidioParar extends Error {}

function crearClienteSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  // En modo prueba basta la clave pública (solo lee)
  const clave = opciones.prueba
    ? process.env.SUPABASE_SECRET_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    : process.env.SUPABASE_SECRET_KEY
  if (!url || !clave) salir("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY")
  return createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } })
}

/** front_es.12.400.jpg → front_es.12.full.jpg (la foto en tamaño completo recorta mejor) */
function urlCompleta(url) {
  return url.replace(/\.(\d+)\.\d+\.(jpg|png|webp)$/, ".$1.full.$2")
}

let ultimaDescarga = 0

async function descargarDeOff(url) {
  // Una descarga cada 2 s como máximo
  await esperar(Math.max(0, ultimaDescarga + PAUSA_OFF_MS - Date.now()))
  ultimaDescarga = Date.now()
  const respuesta = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(30_000),
  })
  if (respuesta.status === 429 || respuesta.status >= 500) {
    throw new OffPidioParar(`Open Food Facts respondió ${respuesta.status}`)
  }
  if (!respuesta.ok) return null
  return Buffer.from(await respuesta.arrayBuffer())
}

async function fotoOriginal(url, ean) {
  // En modo prueba se guardan las originales para no volver a pedírselas a OFF en cada revisión
  const enCache = opciones.prueba ? path.join(opciones.carpeta, "originales", `${ean}-${huellaDe(url)}.jpg`) : null
  if (enCache && fs.existsSync(enCache)) return fs.readFileSync(enCache)
  const foto = await descargarFotoOriginal(url)
  if (enCache) {
    fs.mkdirSync(path.dirname(enCache), { recursive: true })
    fs.writeFileSync(enCache, foto)
  }
  return foto
}

const huellaDe = (url) => createHash("sha1").update(url).digest("hex").slice(0, 10)

async function descargarFotoOriginal(url) {
  const completa = urlCompleta(url)
  if (completa !== url) {
    const foto = await descargarDeOff(completa)
    if (foto) return foto
  }
  const foto = await descargarDeOff(url)
  if (!foto) throw new Error("no se pudo descargar la foto de Open Food Facts")
  return foto
}

function rutaEnStorage(ean, urlOriginal) {
  return `off/${ean}-${huellaDe(urlOriginal)}.webp`
}

/** Ruta dentro del bucket a partir de la URL pública, o null si no es nuestra. */
function rutaDesdeUrl(url) {
  const marca = `/storage/v1/object/public/${BUCKET}/`
  const i = url?.indexOf(marca) ?? -1
  return i >= 0 ? decodeURIComponent(url.slice(i + marca.length)) : null
}

async function leerProductos(supabase) {
  let consulta = supabase
    .from("productos")
    .select("id, ean, nombre, imagen_url, imagen_original_url, imagen_recorte")
    .eq("imagen_fuente", "open_food_facts")
    .not("ean", "is", null)
    .order("id")
  if (!opciones.rehacer) consulta = consulta.is("imagen_recorte", null)
  const { data, error } = await consulta.limit(2000)
  // Antes de aplicar la migración de fotos recortadas, el modo prueba igual puede revisar las fotos
  if (error?.code === "42703" && opciones.prueba) {
    const anterior = await supabase
      .from("productos")
      .select("id, ean, nombre, imagen_url")
      .eq("imagen_fuente", "open_food_facts")
      .not("ean", "is", null)
      .order("id")
      .limit(2000)
    if (anterior.error) throw new Error(`No se pudieron leer los productos: ${anterior.error.message}`)
    return anterior.data.map((p) => ({ ...p, imagen_original_url: null, imagen_recorte: null }))
  }
  if (error) throw new Error(`No se pudieron leer los productos: ${error.message}`)
  return data
}

/** Vuelve a la foto original de OFF y borra la recortada. */
async function volverALaOriginal(supabase, producto) {
  const original = producto.imagen_original_url ?? producto.imagen_url
  const { error } = await supabase
    .from("productos")
    .update({
      imagen_url: original,
      imagen_original_url: original,
      imagen_recorte: "descartada",
      imagen_recortada_en: new Date().toISOString(),
    })
    .eq("id", producto.id)
    .eq("imagen_url", producto.imagen_url) // no pisa una foto que haya cambiado mientras tanto
  if (error) throw new Error(error.message)
  const ruta = producto.imagen_recorte === "recortada" ? rutaDesdeUrl(producto.imagen_url) : null
  if (ruta) await supabase.storage.from(BUCKET).remove([ruta])
}

async function publicarRecorte(supabase, producto, original, webp) {
  const ruta = rutaEnStorage(producto.ean, original)
  const subida = await supabase.storage.from(BUCKET).upload(ruta, webp, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: true,
  })
  if (subida.error) throw new Error(`Storage: ${subida.error.message}`)
  const { publicUrl } = supabase.storage.from(BUCKET).getPublicUrl(ruta).data

  const { error } = await supabase
    .from("productos")
    .update({
      imagen_url: publicUrl,
      imagen_original_url: original,
      imagen_recorte: "recortada",
      imagen_recortada_en: new Date().toISOString(),
    })
    .eq("id", producto.id)
    .eq("imagen_url", producto.imagen_url)
  if (error) throw new Error(error.message)

  const anterior = producto.imagen_recorte === "recortada" ? rutaDesdeUrl(producto.imagen_url) : null
  if (anterior && anterior !== ruta) await supabase.storage.from(BUCKET).remove([anterior])
}

const escaparXml = (texto) =>
  texto.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c])

/** Hojas de contacto para revisar a ojo: original a la izquierda, recorte a la derecha. */
async function armarHojas(revisadas) {
  const C = 200
  const COLUMNAS = 4
  const POR_HOJA = 20
  const ANCHO_CELDA = 2 * C + 24
  const ALTO_CELDA = C + 44
  const hojas = []
  for (let h = 0; h * POR_HOJA < revisadas.length; h++) {
    const grupo = revisadas.slice(h * POR_HOJA, (h + 1) * POR_HOJA)
    const capas = []
    for (const [i, r] of grupo.entries()) {
      const x = (i % COLUMNAS) * ANCHO_CELDA
      const y = Math.floor(i / COLUMNAS) * ALTO_CELDA
      capas.push({ input: r.miniatura, left: x, top: y + 40 })
      if (r.webp) capas.push({ input: await sharp(r.webp).resize(C, C).toBuffer(), left: x + C, top: y + 40 })
      const color = r.webp ? "#111" : "#b91c1c"
      const estado = r.webp ? "recortada" : `descartada: ${r.motivo}`
      const texto = Buffer.from(
        `<svg width="${2 * C}" height="40"><text x="2" y="15" font-size="13" font-family="Arial" fill="#111">${escaparXml(`${r.ean} ${r.nombre}`.slice(0, 58))}</text>` +
          `<text x="2" y="33" font-size="13" font-family="Arial" fill="${color}">${escaparXml(estado)}</text></svg>`,
      )
      capas.push({ input: texto, left: x, top: y })
    }
    const archivo = path.join(opciones.carpeta, `hoja-${h + 1}.jpg`)
    await sharp({
      create: {
        width: COLUMNAS * ANCHO_CELDA,
        height: Math.ceil(grupo.length / COLUMNAS) * ALTO_CELDA,
        channels: 3,
        background: "#e5e7eb",
      },
    })
      .composite(capas)
      .jpeg({ quality: 80 })
      .toFile(archivo)
    hojas.push(archivo)
  }
  return hojas
}

async function main() {
  console.log(`Recorte de fotos OFF · ${opciones.prueba ? `MODO PRUEBA (guarda en ${opciones.carpeta})` : "publicando en Supabase"}`)
  const supabase = crearClienteSupabase()
  const productos = await leerProductos(supabase)
  const r = { recortadas: 0, descartadas: 0, errores: 0 }

  // 1. Descartes manuales: vuelven a la foto original
  const manuales = productos.filter((p) => DESCARTADAS.has(p.ean))
  if (!opciones.prueba) {
    for (const producto of manuales.filter((p) => p.imagen_recorte !== "descartada")) {
      try {
        await volverALaOriginal(supabase, producto)
        r.descartadas++
        console.log(`  ✗ ${producto.nombre}: ${DESCARTADAS.get(producto.ean)} (revisión manual)`)
      } catch (error) {
        r.errores++
        console.warn(`  ! ${producto.nombre}: ${error.message}`)
      }
    }
  }

  // 2. Recortes nuevos
  const pendientes = productos.filter((p) => !DESCARTADAS.has(p.ean)).slice(0, MAX)
  console.log(`${pendientes.length} fotos por recortar`)
  if (opciones.prueba) fs.mkdirSync(opciones.carpeta, { recursive: true })
  const revisadas = []

  for (const producto of pendientes) {
    const original = producto.imagen_original_url ?? producto.imagen_url
    if (!FOTO_OFF.test(original ?? "")) {
      console.warn(`  ! ${producto.nombre}: la foto no es de Open Food Facts, se omite`)
      continue
    }
    try {
      const foto = await fotoOriginal(original, producto.ean)
      const resultado = await recortarProducto(foto)

      if (opciones.prueba) {
        const miniatura = await sharp(foto).rotate().resize(200, 200, { fit: "contain", background: "#9ca3af" }).toBuffer()
        revisadas.push({ ...producto, miniatura, webp: resultado.ok ? resultado.webp : null, motivo: resultado.motivo })
        if (resultado.ok) fs.writeFileSync(path.join(opciones.carpeta, `${producto.ean}.webp`), resultado.webp)
      } else if (resultado.ok) {
        await publicarRecorte(supabase, producto, original, resultado.webp)
      } else {
        await volverALaOriginal(supabase, producto)
      }

      if (resultado.ok) r.recortadas++
      else r.descartadas++
      console.log(`  ${resultado.ok ? "✓" : "✗"} ${producto.nombre}${resultado.ok ? "" : `: ${resultado.motivo}`}`)
    } catch (error) {
      if (error instanceof OffPidioParar) {
        console.warn(`⏸ ${error.message}: se detiene hasta la próxima ejecución.`)
        break
      }
      r.errores++
      console.warn(`  ! ${producto.nombre}: ${error.message}`)
    }
  }

  if (opciones.prueba && revisadas.length > 0) {
    const hojas = await armarHojas(revisadas)
    console.log(`\nHojas para revisar:\n${hojas.map((h) => `  ${h}`).join("\n")}`)
  }
  console.log(`\nRecortadas ${r.recortadas} · descartadas ${r.descartadas} · errores ${r.errores}`)
  if (r.errores > 0 && r.recortadas + r.descartadas === 0) process.exit(1)
}

main().catch((error) => salir(error.message))

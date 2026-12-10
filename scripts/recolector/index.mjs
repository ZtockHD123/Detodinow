// Recolector de precios web de referencia.
//
// Uso:
//   npm run recolectar -- --prueba --max-categorias 2      # no escribe en la base
//   npm run recolectar -- --cadena jumbo                   # recorrido completo de una cadena
//   npm run recolectar -- --max-nuevos 300                 # cuántas fichas nuevas visitar por cadena
//
// Estrategia (para hacer el menor número posible de visitas):
//   1. Las subcategorías de alimentos salen del menú de la portada.
//   2. Cada página de categoría trae ~40 productos con precio (schema.org/ItemList).
//      Los productos ya conocidos se actualizan solo con eso.
//   3. Un producto nuevo se visita UNA vez en su ficha para obtener el código de barras,
//      que permite reconocerlo en otras cadenas. El tope por ejecución es --max-nuevos.
//
// Reglas de buen comportamiento (no relajar sin revisar el aspecto legal):
//   - Lee y respeta robots.txt en cada ejecución.
//   - Mínimo 5 segundos entre visitas (o más si robots.txt pide un Crawl-delay mayor), contando también
//     las visitas que hace la página al abrir una ficha: todos piden turno en control_recoleccion.
//   - Se identifica con un User-Agent honesto y un contacto.
//   - Si el sitio responde 401/403/429/503 se detiene para esa cadena y NO reintenta; además la marca
//     como detenida 24 h para que ningún otro proceso la visite.
//   - Solo guarda datos de hecho (precio, código de barras, nombre, marca); nunca fotos ni textos.

import { parseArgs } from "node:util"
import robotsParser from "robots-parser"
import { createClient } from "@supabase/supabase-js"

import { CADENAS } from "./cadenas.mjs"
import {
  asegurarControl,
  CODIGOS_DE_ALTO,
  detenerCadena,
  estaDetenida,
  guardarRobots,
  leerControl,
  PAUSA_MINIMA_MS,
  pedirTurno,
  SitioPidioParar,
  userAgent,
} from "./control.mjs"
import {
  crearSlug,
  extraerContenido,
  extraerListado,
  extraerProducto,
  extraerSubcategorias,
} from "./extraer.mjs"

const { values: opciones } = parseArgs({
  options: {
    cadena: { type: "string", default: "todas" },
    "max-nuevos": { type: "string", default: "150" },
    "max-categorias": { type: "string" },
    prueba: { type: "boolean", default: false },
  },
})

const entero = (valor, min, max, porDefecto) => Math.min(Math.max(Number(valor) || porDefecto, min), max)
const MAX_NUEVOS = entero(opciones["max-nuevos"], 0, 5000, 150)
const MAX_CATEGORIAS = opciones["max-categorias"] ? entero(opciones["max-categorias"], 1, 1000, 1000) : null
const MAX_PAGINAS_POR_CATEGORIA = 30
const PRODUCTOS_POR_PAGINA = 40

const contacto = process.env.BOT_CONTACTO?.trim()
if (!opciones.prueba && !contacto) {
  salir("Falta BOT_CONTACTO en .env.local (un correo o URL donde los sitios puedan escribirnos).")
}
const USER_AGENT = userAgent(contacto || "modo prueba")

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

function salir(mensaje) {
  console.error(`✖ ${mensaje}`)
  process.exit(1)
}

/**
 * Descarga respetando la pausa: TODA visita al sitio pasa por aquí.
 * Con base de datos, además pide turno en control_recoleccion (compartido con la página web).
 */
function crearVisitante(pausaMs, turno) {
  let ultima = 0
  return async function visitar(url) {
    const espera = ultima + pausaMs - Date.now()
    if (espera > 0) await esperar(espera)
    if (turno && (await turno()) === "detenida") throw new SitioPidioParar("fue detenida por otro proceso")
    ultima = Date.now()

    const respuesta = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,*/*;q=0.8" },
      redirect: "follow",
      signal: AbortSignal.timeout(30_000),
    })
    ultima = Date.now()
    if (CODIGOS_DE_ALTO.has(respuesta.status)) throw new SitioPidioParar(`respondió ${respuesta.status} en ${url}`)
    return respuesta.ok ? respuesta.text() : null
  }
}

/** url de ficha -> producto_id, de los precios que ya tenemos de esta cadena. */
async function productosConocidos(supabase, cadenaId) {
  const conocidos = new Map()
  if (!supabase) return conocidos
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabase
      .from("precios_web")
      .select("url, producto_id")
      .eq("cadena_id", cadenaId)
      .range(desde, desde + 999)
    if (error) throw error
    for (const fila of data) conocidos.set(fila.url, fila.producto_id)
    if (data.length < 1000) return conocidos
  }
}

async function asegurarCadena(supabase, cadena) {
  const { data, error } = await supabase.from("cadenas").select("id").eq("slug", cadena.slug).maybeSingle()
  if (error) throw error
  if (data) return data.id
  const { data: nueva, error: errorInsert } = await supabase
    .from("cadenas")
    .insert({ nombre: cadena.nombre, slug: cadena.slug, sitio_web: cadena.sitio })
    .select("id")
    .single()
  if (errorInsert) throw errorInsert
  return nueva.id
}

/** slug de categoría -> id (tabla categorias). */
async function leerCategorias(supabase) {
  if (!supabase) return new Map()
  const { data, error } = await supabase.from("categorias").select("id, slug")
  if (error) throw error
  return new Map(data.map((c) => [c.slug, c.id]))
}

/** Asigna la categoría a los productos que todavía no tienen (no pisa una asignada antes). */
async function completarCategoria(supabase, productoIds, categoriaId) {
  if (!supabase || !categoriaId || productoIds.length === 0) return
  for (let i = 0; i < productoIds.length; i += 200) {
    const { error } = await supabase
      .from("productos")
      .update({ categoria_id: categoriaId })
      .in("id", productoIds.slice(i, i + 200))
      .is("categoria_id", null)
    if (error) throw error
  }
}

/** Busca el producto por código de barras o lo crea con los datos mínimos. */
async function productoPorEan(supabase, datos, categoriaId) {
  const { data, error } = await supabase.from("productos").select("id").eq("ean", datos.ean).maybeSingle()
  if (error) throw error
  if (data) {
    await completarCategoria(supabase, [data.id], categoriaId)
    return data.id
  }

  const { contenido, unidad } = extraerContenido(datos.nombre)
  const { data: nuevo, error: errorInsert } = await supabase
    .from("productos")
    .insert({
      ean: datos.ean,
      nombre: datos.nombre,
      marca: datos.marca,
      contenido,
      unidad,
      categoria_id: categoriaId ?? null,
      slug: crearSlug(datos.nombre, datos.ean),
    })
    .select("id")
    .single()
  if (errorInsert) throw errorInsert
  return nuevo.id
}

async function guardarPrecios(supabase, filas) {
  for (let i = 0; i < filas.length; i += 200) {
    const { error } = await supabase
      .from("precios_web")
      .upsert(filas.slice(i, i + 200), { onConflict: "cadena_id,producto_id" })
    if (error) throw error
  }
}

async function recolectar(cadena, supabase) {
  const inicio = new Date().toISOString()
  const r = { paginas: 0, enListados: 0, actualizados: 0, nuevos: 0, sinCodigo: 0, errores: 0, detenida: null }
  console.log(`\n▶ ${cadena.nombre}`)

  const cadenaId = supabase ? await asegurarCadena(supabase, cadena) : null
  const turno = supabase ? () => pedirTurno(supabase, cadenaId) : null
  if (supabase) {
    await asegurarControl(supabase, cadenaId)
    const control = await leerControl(supabase, cadenaId)
    if (estaDetenida(control)) {
      console.warn(
        `  ⏹ Detenida hasta ${control.detenida_hasta} (${control.motivo_detencion ?? "sin motivo"}). No se visita.`,
      )
      return
    }
  }

  // robots.txt se lee antes que cualquier otra cosa
  if (turno && (await turno()) === "detenida") return
  const respuestaRobots = await fetch(`${cadena.sitio}/robots.txt`, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(30_000),
  })
  if (CODIGOS_DE_ALTO.has(respuestaRobots.status)) {
    console.warn(`  ⏹ robots.txt respondió ${respuestaRobots.status}. No se visita esta cadena.`)
    if (supabase) await detenerCadena(supabase, cadenaId, `robots.txt respondió ${respuestaRobots.status}`)
    return
  }
  const textoRobots = respuestaRobots.ok ? await respuestaRobots.text() : ""
  const robots = robotsParser(`${cadena.sitio}/robots.txt`, textoRobots)
  const permitido = (url) => robots.isAllowed(url, USER_AGENT) !== false
  const pausa = Math.max(PAUSA_MINIMA_MS, (robots.getCrawlDelay(USER_AGENT) ?? 0) * 1000)
  if (supabase) await guardarRobots(supabase, cadenaId, textoRobots, pausa)
  const visitar = crearVisitante(pausa, turno)
  console.log(`  robots.txt leído · pausa entre visitas: ${pausa / 1000} s`)
  const conocidos = await productosConocidos(supabase, cadenaId)
  console.log(`  productos ya conocidos en esta cadena: ${conocidos.size}`)
  const categorias = await leerCategorias(supabase)
  /** Categoría nuestra que corresponde a una URL de subcategoría de la cadena. */
  const categoriaDe = (urlSubcategoria) =>
    categorias.get(cadena.departamentos[new URL(urlSubcategoria).pathname.split("/")[1]]) ?? null

  const vistos = new Set() // fichas ya procesadas en esta ejecución
  const nuevos = [] // { url, categoriaId }: fichas a visitar para obtener el código de barras
  let completa = true

  try {
    const portada = await visitar(`${cadena.sitio}/`)
    let subcategorias = extraerSubcategorias(portada ?? "", cadena.sitio, Object.keys(cadena.departamentos)).filter(permitido)
    if (MAX_CATEGORIAS && subcategorias.length > MAX_CATEGORIAS) {
      subcategorias = subcategorias.slice(0, MAX_CATEGORIAS)
      completa = false
    }
    console.log(`  ${subcategorias.length} subcategorías de alimentos`)

    // 1. Listados de categorías: actualizan precios de lo conocido y descubren lo nuevo
    for (const subcategoria of subcategorias) {
      const actualizaciones = []
      const categoriaId = categoriaDe(subcategoria)
      for (let pagina = 1; pagina <= MAX_PAGINAS_POR_CATEGORIA; pagina++) {
        const url = pagina === 1 ? subcategoria : `${subcategoria}?page=${pagina}`
        if (!permitido(url)) break
        const html = await visitar(url)
        r.paginas++
        const items = html ? extraerListado(html, cadena.sitio) : []
        let nuevosEnPagina = 0

        for (const item of items) {
          if (!cadena.esFichaProducto(item.url) || vistos.has(item.url)) continue
          vistos.add(item.url)
          nuevosEnPagina++
          r.enListados++
          const productoId = conocidos.get(item.url)
          if (productoId) {
            actualizaciones.push({
              cadena_id: cadenaId,
              producto_id: productoId,
              precio: item.precio,
              precio_normal: item.precioNormal,
              disponible: item.disponible,
              url: item.url,
              capturado_en: new Date().toISOString(),
            })
          } else if (nuevos.length < MAX_NUEVOS && permitido(item.url)) {
            nuevos.push({ url: item.url, categoriaId })
          }
        }
        // Última página, o el sitio repite productos ya vistos (evita recorrer en círculos)
        if (items.length < PRODUCTOS_POR_PAGINA || nuevosEnPagina === 0) break
      }
      if (supabase && actualizaciones.length > 0) {
        await guardarPrecios(supabase, actualizaciones)
        r.actualizados += actualizaciones.length
        await completarCategoria(supabase, actualizaciones.map((a) => a.producto_id), categoriaId)
      }
      process.stdout.write(`  · ${subcategoria.replace(cadena.sitio, "")}: ${r.enListados} productos vistos\n`)
    }

    // 2. Fichas nuevas: una visita por producto para obtener su código de barras
    if (nuevos.length > 0) console.log(`  visitando ${nuevos.length} fichas nuevas…`)
    let erroresSeguidos = 0
    for (const { url, categoriaId } of nuevos) {
      try {
        const datos = extraerProducto((await visitar(url)) ?? "")
        if (!datos) {
          r.sinCodigo++
        } else if (supabase) {
          const productoId = await productoPorEan(supabase, datos, categoriaId)
          await guardarPrecios(supabase, [
            {
              cadena_id: cadenaId,
              producto_id: productoId,
              precio: datos.precio,
              precio_normal: datos.precioNormal,
              disponible: datos.disponible,
              url,
              capturado_en: new Date().toISOString(),
            },
          ])
          r.nuevos++
        } else {
          r.nuevos++
          if (r.nuevos <= 5) console.log(`    ${datos.nombre} · $${datos.precio}${datos.precioNormal ? ` (normal $${datos.precioNormal})` : ""}`)
        }
        erroresSeguidos = 0
      } catch (error) {
        if (error instanceof SitioPidioParar) throw error
        r.errores++
        console.warn(`    ! ${url}: ${error.message}`)
        if (++erroresSeguidos >= 5) throw new Error("5 errores seguidos")
      }
    }
  } catch (error) {
    completa = false
    r.detenida = error.message
    if (supabase && error instanceof SitioPidioParar && !error.message.startsWith("fue detenida")) {
      await detenerCadena(supabase, cadenaId, error.message).catch((e) => console.warn(`  ! ${e.message}`))
    }
    console.warn(
      error instanceof SitioPidioParar
        ? `  ⏹ El sitio ${error.message}. Se detiene esta cadena sin reintentar.`
        : `  ⏹ Se detiene esta cadena: ${error.message}`,
    )
  }

  // 3. Si el recorrido fue completo, lo que ya no aparece en los listados queda como no disponible
  if (supabase && completa && r.enListados > 0) {
    const { error, count } = await supabase
      .from("precios_web")
      .update({ disponible: false }, { count: "exact" })
      .eq("cadena_id", cadenaId)
      .eq("disponible", true)
      .lt("capturado_en", inicio)
    if (error) console.warn(`  ! no se pudo marcar lo no disponible: ${error.message}`)
    else if (count) console.log(`  ${count} productos ya no aparecen en la web: marcados como no disponibles`)
  }

  console.log(
    `  ✔ páginas ${r.paginas} · productos en listados ${r.enListados} · precios actualizados ${r.actualizados} · ` +
      `${opciones.prueba ? "nuevos encontrados" : "nuevos guardados"} ${r.nuevos} · sin código ${r.sinCodigo} · errores ${r.errores}`,
  )
}

async function principal() {
  const elegidas = opciones.cadena === "todas" ? CADENAS : CADENAS.filter((c) => c.slug === opciones.cadena)
  if (elegidas.length === 0) {
    salir(`Cadena desconocida: ${opciones.cadena}. Opciones: ${CADENAS.map((c) => c.slug).join(", ")}, todas`)
  }

  let supabase = null
  if (!opciones.prueba) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const clave = process.env.SUPABASE_SECRET_KEY
    if (!url || !clave) salir("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY")
    supabase = createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } })
  }

  console.log(`Recolector Detodinow · ${opciones.prueba ? "MODO PRUEBA (no guarda nada)" : "guardando en Supabase"}`)
  console.log(
    `User-Agent: ${USER_AGENT} · fichas nuevas por cadena: ${MAX_NUEVOS}` +
      (MAX_CATEGORIAS ? ` · categorías por cadena: ${MAX_CATEGORIAS}` : ""),
  )

  // Las cadenas se recorren una tras otra (nunca en paralelo contra el mismo sitio)
  for (const cadena of elegidas) await recolectar(cadena, supabase)
}

principal().catch((error) => salir(error.message ?? String(error)))

// Extrae SOLO datos de hecho publicados en schema.org:
// precio, precio normal, disponibilidad, nombre, marca y código de barras.
// No se guardan fotos, descripciones ni opiniones (tienen derechos de sus autores).

/** Devuelve todos los objetos JSON-LD de la página (tolerando listas y @graph). */
function objetosJsonLd(html) {
  const objetos = []
  const bloques = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)
  for (const [, texto] of bloques) {
    try {
      const dato = JSON.parse(texto)
      const lista = Array.isArray(dato) ? dato : dato["@graph"] ? dato["@graph"] : [dato]
      objetos.push(...lista)
    } catch {
      // bloque mal formado: se ignora
    }
  }
  return objetos
}

const esTipo = (o, tipo) => o?.["@type"] === tipo || (Array.isArray(o?.["@type"]) && o["@type"].includes(tipo))

function aEntero(valor) {
  const n = typeof valor === "number" ? valor : Number(String(valor ?? "").replace(/[^\d.]/g, ""))
  return Number.isFinite(n) && n > 0 && n < 10_000_000 ? Math.round(n) : null
}

/** Precio actual, precio normal (tachado) y disponibilidad desde un schema.org/Offer. */
function leerOferta(offers) {
  const oferta = Array.isArray(offers) ? offers[0] : offers
  if (!oferta || (oferta.priceCurrency && oferta.priceCurrency !== "CLP")) return null

  const precio = aEntero(oferta.price ?? oferta.lowPrice)
  if (!precio) return null

  const especificaciones = [oferta.priceSpecification ?? []].flat()
  const tachado = especificaciones.find((e) => String(e?.priceType ?? "").endsWith("StrikethroughPrice"))
  const normal = aEntero(tachado?.price)

  return {
    precio,
    precioNormal: normal && normal > precio ? normal : null,
    disponible: !/OutOfStock|Discontinued|SoldOut/i.test(String(oferta.availability ?? "")),
  }
}

const textoLimpio = (valor, max) => {
  const texto = String(valor ?? "").trim()
  return texto ? texto.slice(0, max) : null
}

/** URL absoluta, sin parámetros ni fragmento. */
function normalizarUrl(url, base) {
  try {
    const u = new URL(url, base)
    return `${u.origin}${u.pathname}`
  } catch {
    return null
  }
}

/**
 * Ficha de producto (schema.org/Product). Es la única fuente del código de barras.
 * @returns {{ ean: string, nombre: string, marca: string|null, precio: number,
 *            precioNormal: number|null, disponible: boolean } | null}
 */
export function extraerProducto(html) {
  const producto = objetosJsonLd(html).find((o) => esTipo(o, "Product"))
  if (!producto) return null

  const ean = String(producto.gtin13 ?? producto.gtin ?? producto.gtin14 ?? producto.gtin8 ?? "").trim()
  if (!/^\d{8,14}$/.test(ean)) return null

  const nombre = textoLimpio(producto.name, 200)
  const oferta = leerOferta(producto.offers)
  if (!nombre || !oferta) return null

  const marca = typeof producto.brand === "string" ? producto.brand : producto.brand?.name
  return { ean, nombre, marca: textoLimpio(marca, 100), ...oferta }
}

/**
 * Página de categoría (schema.org/ItemList): hasta 40 productos con precio, sin código de barras.
 * @returns {{ url: string, precio: number, precioNormal: number|null, disponible: boolean }[]}
 */
export function extraerListado(html, base) {
  const lista = objetosJsonLd(html).find((o) => esTipo(o, "ItemList"))
  if (!Array.isArray(lista?.itemListElement)) return []

  return lista.itemListElement.flatMap((elemento) => {
    const item = elemento.item ?? elemento
    const url = normalizarUrl(item.url ?? elemento.url, base)
    const oferta = leerOferta(item.offers)
    return url && oferta ? [{ url, ...oferta }] : []
  })
}

/** Subcategorías del menú de la portada: enlaces "/departamento/subcategoria" de los departamentos elegidos. */
export function extraerSubcategorias(html, base, departamentos) {
  const permitidos = new Set(departamentos)
  const urls = new Set()
  for (const [, ruta] of html.matchAll(/href="(\/[a-z0-9-]+\/[a-z0-9-]+)"/g)) {
    const [, departamento, sub] = ruta.split("/")
    if (permitidos.has(departamento) && sub !== "p") urls.add(new URL(ruta, base).href)
  }
  return [...urls]
}

const UNIDADES = {
  g: "g", gr: "g", grs: "g", gramos: "g",
  kg: "kg", kilo: "kg", kilos: "kg",
  ml: "ml", cc: "ml",
  l: "l", lt: "l", lts: "l", litro: "l", litros: "l",
  un: "unidad", und: "unidad", unidades: "unidad",
}

/** "Arroz Grado 1 Banquete 1 kg" -> { contenido: 1, unidad: "kg" }. Toma la última medida del nombre. */
export function extraerContenido(nombre) {
  const coincidencias = [
    ...nombre.matchAll(/(\d+(?:[.,]\d+)?)\s*(kg|kilos?|grs?|gramos|g|ml|cc|lts?|litros?|l|unidades|und|un)\b/gi),
  ]
  const ultima = coincidencias.at(-1)
  if (!ultima) return { contenido: null, unidad: null }
  const contenido = Number(ultima[1].replace(",", "."))
  const unidad = UNIDADES[ultima[2].toLowerCase()]
  return contenido > 0 && unidad ? { contenido, unidad } : { contenido: null, unidad: null }
}

/** Slug único y estable: nombre normalizado + código de barras. */
export function crearSlug(nombre, ean) {
  const base = nombre
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "")
  return base ? `${base}-${ean}` : ean
}

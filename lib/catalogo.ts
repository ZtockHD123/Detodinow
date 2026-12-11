import "server-only"

import { cache } from "react"

import { createClient } from "@/lib/supabase/server"
import type { Unidad } from "@/lib/formato"

export type ProductoCercano = {
  producto_id: number
  slug: string
  nombre: string
  marca: string | null
  imagen_url: string | null
  contenido: number | null
  unidad: Unidad | null
  sellos: string[]
  precio_min: number
  precio_max: number
  cantidad_locales: number
  /** null si no hay locales físicos cercanos (solo precio web) */
  distancia_min_m: number | null
  cantidad_web: number
  /** slug de la categoría, para el ícono cuando no hay foto */
  categoria_slug: string | null
}

export type Busqueda = {
  lat: number
  lng: number
  radioM: number
  texto?: string
}

export type Producto = {
  id: number
  slug: string
  ean: string | null
  nombre: string
  marca: string | null
  contenido: number | null
  unidad: Unidad | null
  imagen_url: string | null
  /**
   * Origen de la foto cuando no es propia; su licencia exige mostrar la atribución.
   * "referencial": foto genérica con licencia libre (granel y pesables), con su crédito en imagen_credito.
   */
  imagen_fuente: "open_food_facts" | "referencial" | null
  imagen_fuente_url: string | null
  imagen_credito: string | null
  imagen_licencia_url: string | null
  /** "recortada": foto de OFF con el fondo eliminado por nosotros (obra derivada, se indica en la ficha) */
  imagen_recorte: "recortada" | "descartada" | null
  sellos: string[]
  categoria: { nombre: string; slug: string } | null
}

export type OfertaLocal = {
  oferta_id: number
  local_id: number
  local_nombre: string
  direccion: string
  comuna: string
  cadena_nombre: string | null
  cadena_slug: string | null
  precio: number
  precio_normal: number | null
  promocion: string | null
  promocion_hasta: string | null
  actualizado_en: string
  local_lat: number
  local_lng: number
  distancia_m: number
}

export type PrecioWeb = {
  precio: number
  precio_normal: number | null
  disponible: boolean
  url: string
  capturado_en: string
  cadena: { nombre: string; slug: string }
}

export type PuntoHistorial = { dia: string; precio_min: number }

const aNumero = (v: unknown): number | null => (v == null ? null : Number(v))

export async function buscarProductosCercanos(busqueda: Busqueda): Promise<ProductoCercano[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("productos_cercanos", {
    lat: busqueda.lat,
    lng: busqueda.lng,
    radio_m: busqueda.radioM,
    texto: busqueda.texto || null,
  })
  if (error) throw new Error(`No se pudo buscar productos cercanos: ${error.message}`)

  return (data ?? []).map((fila: ProductoCercano) => ({ ...fila, contenido: aNumero(fila.contenido) }))
}

/** Producto por su URL. `cache` evita consultarlo dos veces (metadata + página). */
export const obtenerProducto = cache(async (slug: string): Promise<Producto | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("productos")
    .select(
      "id, slug, ean, nombre, marca, contenido, unidad, imagen_url, imagen_fuente, imagen_fuente_url, imagen_credito, imagen_licencia_url, imagen_recorte, sellos, categoria:categorias(nombre, slug)",
    )
    .eq("slug", slug)
    .maybeSingle()
  if (error) throw new Error(`No se pudo cargar el producto: ${error.message}`)
  if (!data) return null

  return {
    ...data,
    contenido: aNumero(data.contenido),
    unidad: data.unidad as Unidad | null,
    imagen_fuente: data.imagen_fuente as Producto["imagen_fuente"],
    imagen_recorte: data.imagen_recorte as Producto["imagen_recorte"],
    categoria: Array.isArray(data.categoria) ? (data.categoria[0] ?? null) : data.categoria,
  }
})

export async function ofertasDeProducto(slug: string, lat: number, lng: number): Promise<OfertaLocal[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("ofertas_de_producto", { p_slug: slug, lat, lng })
  if (error) throw new Error(`No se pudieron cargar los precios: ${error.message}`)
  return data ?? []
}

export async function historialDeProducto(slug: string, dias = 90): Promise<PuntoHistorial[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("historial_producto", { p_slug: slug, dias })
  if (error) throw new Error(`No se pudo cargar el historial: ${error.message}`)
  return data ?? []
}

/** Precio que cada cadena publica en su tienda online (referencial, no es el precio de la sala). */
export async function preciosWebDeProducto(productoId: number): Promise<PrecioWeb[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("precios_web")
    .select("precio, precio_normal, disponible, url, capturado_en, cadena:cadenas(nombre, slug)")
    .eq("producto_id", productoId)
    .order("disponible", { ascending: false })
    .order("precio", { ascending: true })
  if (error) throw new Error(`No se pudieron cargar los precios web: ${error.message}`)

  return (data ?? []).flatMap((fila) => {
    const cadena = Array.isArray(fila.cadena) ? fila.cadena[0] : fila.cadena
    return cadena ? [{ ...fila, cadena }] : []
  })
}

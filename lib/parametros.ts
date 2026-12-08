// Lee y valida los filtros que vienen en la URL (?q=&lat=&lng=&radio=).
// El estado vive en la URL para que se pueda compartir, recargar y volver atrás.

export const RADIOS_M = [1000, 3000, 5000, 10000] as const
export const RADIO_POR_DEFECTO = 3000

// Si la persona no comparte su ubicación usamos un punto de ejemplo
export const UBICACION_EJEMPLO = { lat: -33.4263, lng: -70.6115, nombre: "Providencia, Santiago" }

type Parametros = Record<string, string | string[] | undefined>

function primero(valor: string | string[] | undefined): string | undefined {
  return Array.isArray(valor) ? valor[0] : valor
}

function numeroEnRango(valor: string | undefined, min: number, max: number): number | null {
  if (valor == null || valor.trim() === "") return null
  const n = Number(valor)
  return Number.isFinite(n) && n >= min && n <= max ? n : null
}

export type Filtros = {
  texto: string
  lat: number
  lng: number
  radioM: number
  ubicacionReal: boolean
}

export function leerFiltros(params: Parametros): Filtros {
  const texto = (primero(params.q) ?? "").trim().slice(0, 100)
  const lat = numeroEnRango(primero(params.lat), -90, 90)
  const lng = numeroEnRango(primero(params.lng), -180, 180)
  const radio = Number(primero(params.radio))
  const radioM = (RADIOS_M as readonly number[]).includes(radio) ? radio : RADIO_POR_DEFECTO
  const ubicacionReal = lat != null && lng != null

  return {
    texto,
    lat: ubicacionReal ? lat : UBICACION_EJEMPLO.lat,
    lng: ubicacionReal ? lng : UBICACION_EJEMPLO.lng,
    radioM,
    ubicacionReal,
  }
}

/** Construye la URL de inicio cambiando solo algunos filtros. */
export function urlCon(filtros: Filtros, cambios: Partial<Record<"q" | "radio", string>>): string {
  const p = new URLSearchParams()
  const q = cambios.q ?? filtros.texto
  if (q) p.set("q", q)
  if (filtros.ubicacionReal) {
    p.set("lat", filtros.lat.toFixed(5))
    p.set("lng", filtros.lng.toFixed(5))
  }
  p.set("radio", cambios.radio ?? String(filtros.radioM))
  return `/?${p.toString()}`
}

/** Enlace a la ficha del producto, conservando la ubicación para calcular distancias. */
export function urlProducto(slug: string, filtros: Pick<Filtros, "lat" | "lng" | "ubicacionReal">): string {
  if (!filtros.ubicacionReal) return `/producto/${slug}`
  const p = new URLSearchParams({ lat: filtros.lat.toFixed(5), lng: filtros.lng.toFixed(5) })
  return `/producto/${slug}?${p.toString()}`
}

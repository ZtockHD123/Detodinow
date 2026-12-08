const formatoCLP = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

export function formatearPrecio(pesos: number): string {
  return formatoCLP.format(pesos);
}

export type Unidad = "g" | "kg" | "ml" | "l" | "unidad";

/** "1 l", "900 ml", "1,5 l" */
export function formatearContenido(contenido: number | null, unidad: Unidad | null): string | null {
  if (contenido == null || unidad == null) return null;
  const numero = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 3 }).format(contenido);
  return unidad === "unidad" ? `${numero} un.` : `${numero} ${unidad}`;
}

/**
 * Precio por kilo o por litro: la forma justa de comparar envases de distinto tamaño.
 * Devuelve null si el producto no tiene contenido o se vende por unidad.
 */
export function precioPorUnidad(
  precio: number,
  contenido: number | null,
  unidad: Unidad | null,
): { valor: number; etiqueta: "kg" | "l" } | null {
  if (contenido == null || unidad == null || contenido <= 0) return null;
  switch (unidad) {
    case "g":
      return { valor: (precio / contenido) * 1000, etiqueta: "kg" };
    case "kg":
      return { valor: precio / contenido, etiqueta: "kg" };
    case "ml":
      return { valor: (precio / contenido) * 1000, etiqueta: "l" };
    case "l":
      return { valor: precio / contenido, etiqueta: "l" };
    default:
      return null;
  }
}

export function formatearDistancia(metros: number): string {
  if (metros < 100) return "menos de 100 m";
  if (metros < 1000) return `${Math.round(metros / 10) * 10} m`;
  return `${new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 }).format(metros / 1000)} km`;
}

const nombresSellos: Record<string, string> = {
  alto_en_azucares: "Alto en azúcares",
  alto_en_sodio: "Alto en sodio",
  alto_en_grasas_saturadas: "Alto en grasas saturadas",
  alto_en_calorias: "Alto en calorías",
  sin_gluten: "Sin gluten",
  vegano: "Vegano",
};

export function nombreSello(sello: string): string {
  return nombresSellos[sello] ?? sello.replaceAll("_", " ");
}

export function esSelloAdvertencia(sello: string): boolean {
  return sello.startsWith("alto_en_");
}

const tiempoRelativo = new Intl.RelativeTimeFormat("es-CL", { numeric: "auto" });

/** "hace 5 minutos", "ayer", "hace 3 días" */
export function formatearHaceCuanto(fechaIso: string, ahora: Date = new Date()): string {
  const segundos = Math.round((new Date(fechaIso).getTime() - ahora.getTime()) / 1000);
  const unidades: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unidad, tamano] of unidades) {
    if (Math.abs(segundos) >= tamano) return tiempoRelativo.format(Math.round(segundos / tamano), unidad);
  }
  return "recién";
}

/** Abre la ruta en Google Maps (app o web) hacia el local. */
export function urlComoLlegar(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

/** % de descuento respecto del precio normal, o null si no hay descuento real. */
export function porcentajeDescuento(precio: number, precioNormal: number | null): number | null {
  if (precioNormal == null || precioNormal <= precio) return null;
  const pct = Math.round(((precioNormal - precio) / precioNormal) * 100);
  return pct >= 1 ? pct : null;
}

import "server-only";

import type { Busqueda, ProductoCercano } from "@/lib/catalogo";
import type { Unidad } from "@/lib/formato";

// Datos FICTICIOS para ver la interfaz sin base de datos.
// Son los mismos de supabase/seed.sql; al configurar Supabase se dejan de usar.

type LocalDemo = { id: number; lat: number; lng: number };
type ProductoDemo = Omit<
  ProductoCercano,
  "precio_min" | "precio_max" | "cantidad_locales" | "distancia_min_m"
>;

const locales: LocalDemo[] = [
  { id: 1, lat: -33.4263, lng: -70.6115 },
  { id: 2, lat: -33.454, lng: -70.5986 },
  { id: 3, lat: -33.422, lng: -70.6005 },
  { id: 4, lat: -33.4378, lng: -70.6483 },
  { id: 5, lat: -33.43, lng: -70.617 },
];

const p = (
  producto_id: number,
  nombre: string,
  marca: string,
  contenido: number,
  unidad: Unidad,
  sellos: string[],
  slug: string,
): ProductoDemo => ({ producto_id, nombre, marca, contenido, unidad, sellos, slug, imagen_url: null });

const productos: ProductoDemo[] = [
  p(1, "Leche entera", "Marca Demo", 1, "l", [], "leche-entera-marca-demo-1-l"),
  p(2, "Yogur natural", "Marca Demo", 125, "g", ["alto_en_azucares"], "yogur-natural-marca-demo-125-g"),
  p(3, "Arroz grado 1", "Granos Ejemplo", 1, "kg", [], "arroz-grado-1-granos-ejemplo-1-kg"),
  p(4, "Aceite vegetal", "Granos Ejemplo", 900, "ml", [], "aceite-vegetal-granos-ejemplo-900-ml"),
  p(5, "Azúcar granulada", "Dulce Prueba", 1, "kg", [], "azucar-granulada-dulce-prueba-1-kg"),
  p(6, "Pan de molde integral", "Horno Demo", 600, "g", ["alto_en_sodio"], "pan-de-molde-integral-horno-demo-600-g"),
  p(7, "Bebida cola", "Refresco Ejemplo", 1.5, "l", ["alto_en_azucares", "alto_en_calorias"], "bebida-cola-refresco-ejemplo-1-5-l"),
  p(8, "Agua mineral sin gas", "Fuente Demo", 1.6, "l", [], "agua-mineral-sin-gas-fuente-demo-1-6-l"),
];

// [local_id, producto_id, precio]
const ofertas: [number, number, number][] = [
  [1, 1, 1090], [2, 1, 1150], [3, 1, 990], [5, 1, 1250],
  [1, 2, 390], [3, 2, 350],
  [1, 3, 1690], [2, 3, 1590], [4, 3, 1490], [5, 3, 1890],
  [1, 4, 2490], [3, 4, 2290],
  [2, 5, 1290], [3, 5, 1190], [4, 5, 1150],
  [1, 6, 2190], [5, 6, 2390],
  [1, 7, 1890], [2, 7, 1990], [3, 7, 1790],
  [3, 8, 790], [5, 8, 850],
];

function distanciaMetros(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function buscarEnDemo({ lat, lng, radioM, texto }: Busqueda): ProductoCercano[] {
  const cercanos = new Map(
    locales
      .map((l) => [l.id, distanciaMetros(lat, lng, l.lat, l.lng)] as const)
      .filter(([, d]) => d <= radioM),
  );
  const terminos = texto ? normalizar(texto).split(/\s+/).filter(Boolean) : [];

  return productos
    .filter((prod) => {
      const enTexto = normalizar(`${prod.nombre} ${prod.marca ?? ""}`);
      return terminos.every((t) => enTexto.includes(t));
    })
    .flatMap((prod) => {
      const suyas = ofertas.filter(([localId, prodId]) => prodId === prod.producto_id && cercanos.has(localId));
      if (suyas.length === 0) return [];
      const precios = suyas.map(([, , precio]) => precio);
      return [
        {
          ...prod,
          precio_min: Math.min(...precios),
          precio_max: Math.max(...precios),
          cantidad_locales: suyas.length,
          distancia_min_m: Math.round(Math.min(...suyas.map(([localId]) => cercanos.get(localId)!))),
        },
      ];
    })
    .sort((a, b) => a.precio_min - b.precio_min);
}

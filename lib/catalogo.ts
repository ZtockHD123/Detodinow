import "server-only";

import { createClient } from "@/lib/supabase/server";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { buscarEnDemo } from "@/lib/datos-demo";
import type { Unidad } from "@/lib/formato";

export type ProductoCercano = {
  producto_id: number;
  slug: string;
  nombre: string;
  marca: string | null;
  imagen_url: string | null;
  contenido: number | null;
  unidad: Unidad | null;
  sellos: string[];
  precio_min: number;
  precio_max: number;
  cantidad_locales: number;
  distancia_min_m: number;
};

export type Busqueda = {
  lat: number;
  lng: number;
  radioM: number;
  texto?: string;
};

export type ResultadoBusqueda = {
  productos: ProductoCercano[];
  origen: "supabase" | "demo";
};

export async function buscarProductosCercanos(busqueda: Busqueda): Promise<ResultadoBusqueda> {
  if (!supabaseConfigurado()) {
    return { productos: buscarEnDemo(busqueda), origen: "demo" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("productos_cercanos", {
    lat: busqueda.lat,
    lng: busqueda.lng,
    radio_m: busqueda.radioM,
    texto: busqueda.texto ?? null,
  });

  if (error) {
    throw new Error(`No se pudo buscar productos cercanos: ${error.message}`);
  }

  return {
    productos: (data ?? []).map((fila: ProductoCercano) => ({
      ...fila,
      contenido: fila.contenido == null ? null : Number(fila.contenido),
    })),
    origen: "supabase",
  };
}

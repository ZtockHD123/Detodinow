// Cadenas habilitadas para recolectar precios web.
//
// Criterios para agregar una cadena (revisar ANTES de habilitarla):
//   1. Su robots.txt permite visitar las páginas de categoría y de producto.
//   2. Sus términos de uso no prohíben el acceso automatizado (leídos y fechados abajo).
//   3. Sus páginas responden a un bot que se identifica honestamente (sin bloqueos 403/429).
//   4. Publican datos estructurados schema.org (ItemList en categorías, Product en fichas).
// Nunca se saltan bloqueos técnicos (Ley 21.459 de delitos informáticos).
//
// `departamentos`: departamento de alimentos de la cadena (primer segmento de la URL de categoría)
// -> slug de nuestra categoría (tabla categorias). Solo se recorren los departamentos listados.
//
// Excluidas a propósito (revisado 2026-12-08):
//   - Lider: su robots.txt prohíbe /supermercado y las fichas de producto a todo bot salvo Google.
//   - aCuenta: en pausa hasta poder leer sus términos de uso (no cargaron).
//   - Unimarc y Mayorista 10: bloquean el acceso automatizado ("Access Denied").
//   - Tottus: su robots.txt lo permite, pero las fichas responden 403 a bots identificados.

export const CADENAS = [
  {
    slug: "jumbo",
    nombre: "Jumbo",
    sitio: "https://www.jumbo.cl",
    // Solo departamentos de alimentos y bebidas (el menú de la portada lista las subcategorías)
    departamentos: {
      "lacteos-huevos-y-congelados": "lacteos",
      despensa: "despensa",
      "carnes-y-pescados": "carnes-y-pescados",
      "licores-bebidas-y-aguas": "bebidas",
      "chocolates-galletas-y-snacks": "snacks-y-dulces",
      "quesos-y-fiambres": "quesos-y-fiambres",
      "panaderia-y-pasteleria": "panaderia",
      "frutas-y-verduras": "frutas-y-verduras",
    },
    esFichaProducto: (url) => /^https:\/\/www\.jumbo\.cl\/[^?#]+\/p$/.test(url),
    // Términos y condiciones, actualización 03-08-2026: sin cláusulas sobre acceso automatizado.
    terminosRevisados: "2026-12-08",
  },
  {
    slug: "santa-isabel",
    nombre: "Santa Isabel",
    sitio: "https://www.santaisabel.cl",
    departamentos: {
      "lacteos-huevos-y-congelados": "lacteos",
      despensa: "despensa",
      "carnes-y-pescados": "carnes-y-pescados",
      botilleria: "bebidas",
      "chocolates-galletas-y-snacks": "snacks-y-dulces",
      "quesos-y-fiambres": "quesos-y-fiambres",
      "panaderia-y-pasteleria": "panaderia",
      "frutas-y-verduras": "frutas-y-verduras",
      "comidas-preparadas": "comidas-preparadas",
    },
    esFichaProducto: (url) => /^https:\/\/www\.santaisabel\.cl\/[^?#]+\/p$/.test(url),
    // Términos y condiciones, actualización 09-12-2025: sin cláusulas sobre acceso automatizado.
    terminosRevisados: "2026-12-08",
  },
]

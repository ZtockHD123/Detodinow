// Catálogo de fotos referenciales: fotos genéricas con licencia libre (Wikimedia Commons) para productos
// de granel y pesables. Cada archivo está en public/fotos-referenciales/<clave>.jpg (reducido a 600 px).
//
// Para agregar una foto:
//   1. Elegir en Wikimedia Commons una foto con licencia CC0, dominio público, CC BY o CC BY-SA.
//   2. Guardarla como public/fotos-referenciales/<clave>.jpg (600 px de lado mayor).
//   3. Agregar la entrada aquí con su autor, licencia y enlaces (la licencia exige mostrar el crédito).
//   4. npm run fotos-referenciales -- --prueba   para ver a qué productos se asigna.
//
// `patron` se busca en el nombre del producto. Si calzan varias fotos, gana la palabra que aparece
// primero en el nombre ("Pera Danjou" → pera); a igual posición, la coincidencia más larga
// ("Manzana Verde" → manzana-verde). Las entradas con `prioridad` ganan siempre (mezclas de fruta).

/**
 * @typedef {{ clave: string, patron: RegExp, prioridad?: boolean, autor: string, licencia: string,
 *   licenciaUrl: string, fuenteUrl: string }} FotoReferencial
 */

/** @type {FotoReferencial[]} */
export const FOTOS = [
  {
    clave: "mix-fruta",
    patron: /^mix\b|\bmacedonia\b|\bfruta picada\b/i,
    prioridad: true,
    autor: "Tomwsulcer",
    licencia: "CC0",
    licenciaUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Honeydew_melon_and_blueberries_and_strawberries_in_bowl.JPG",
  },
  {
    clave: "arandano",
    patron: /ar[aá]ndano/i,
    autor: "Mx. Granger",
    licencia: "CC0",
    licenciaUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Aberdeenshire_blueberries.jpg",
  },
  {
    clave: "cereza",
    patron: /\bcerezas?\b/i,
    autor: "Benjamint444, edited by Fir0002",
    licencia: "CC BY-SA 3.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/3.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Cherry_Stella444.jpg",
  },
  {
    clave: "damasco",
    patron: /\bdamascos?\b/i,
    autor: "Benjamint444",
    licencia: "CC BY-SA 3.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/3.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Apricot_whole444.jpg",
  },
  {
    clave: "durazno",
    patron: /\bduraznos?\b/i,
    autor: "Jack Dykinga, USDA",
    licencia: "Dominio público",
    licenciaUrl: "https://creativecommons.org/publicdomain/mark/1.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Autumn_Red_peaches.jpg",
  },
  {
    clave: "nectarin",
    patron: /\bnectar[ií]n/i,
    autor: "Rhododendrites",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Nectarine_on_white.jpg",
  },
  {
    clave: "frutilla",
    patron: /\bfrutillas?\b/i,
    autor: "Ivar Leidus",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Garden_strawberry_(Fragaria_%C3%97_ananassa)_single2.jpg",
  },
  {
    clave: "kiwi",
    patron: /\bkiwis?\b/i,
    autor: "Tiia Monto",
    licencia: "CC BY-SA 3.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/3.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Kiwifruit_halved.jpg",
  },
  {
    clave: "mango",
    patron: /\bmangos?\b/i,
    autor: "Ivar Leidus",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Mangos_-_single_and_halved.jpg",
  },
  {
    clave: "manzana",
    patron: /\bmanzanas?\b/i,
    autor: "Abhijit Tembhekar from Mumbai, India",
    licencia: "CC BY 2.0",
    licenciaUrl: "https://creativecommons.org/licenses/by/2.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Red_Apple.jpg",
  },
  {
    clave: "manzana-verde",
    patron: /\bmanzanas? verdes?\b/i,
    autor: "Krzysztof Golik",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Green_apple_02.jpg",
  },
  {
    clave: "naranja",
    patron: /\bnaranjas?\b/i,
    autor: "Ivar Leidus",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Oranges_-_whole-halved-segment.jpg",
  },
  {
    clave: "palta",
    patron: /\bpaltas?\b/i,
    autor: "Ivar Leidus",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Avocado_Hass_-_single_and_halved.jpg",
  },
  {
    clave: "pera",
    patron: /\bperas?\b/i,
    autor: "Rhododendrites",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:D%27anjou_pear.jpg",
  },
  {
    clave: "pina",
    patron: /\bpi[ñn]as?\b/i,
    autor: "Wilfredo Rodríguez (Wilfredor)",
    licencia: "CC0",
    licenciaUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Pineapple_fruit_2.jpg",
  },
  {
    clave: "platano",
    patron: /\bpl[aá]tanos?\b/i,
    autor: "Wilfredo Rodríguez (Wilfredor)",
    licencia: "CC0",
    licenciaUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Bunch_of_bananas_on_sale.jpg",
  },
  {
    clave: "pomelo",
    patron: /\bpomelos?\b/i,
    autor: "א (Aleph), obra derivada de raeky",
    licencia: "CC BY-SA 2.5",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/2.5/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Citrus_paradisi_(Grapefruit,_pink)_white_bg.jpg",
  },
  {
    clave: "sandia",
    patron: /\bsand[ií]as?\b/i,
    autor: "John Phelan",
    licencia: "CC BY-SA 3.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/3.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Slice_of_Watermelon_from_Wilson_Farm,_Lexington_MA.jpg",
  },
  {
    clave: "uva-roja",
    patron: /\buvas?\b/i,
    autor: "Scott Bauer, U.S. Department of Agriculture",
    licencia: "Dominio público",
    licenciaUrl: "https://creativecommons.org/publicdomain/mark/1.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Red_grapes_(1).jpg",
  },
  {
    clave: "uva-verde",
    patron: /\buvas? (verdes?|blancas?)\b/i,
    autor: "Martin Kozák",
    licencia: "Dominio público",
    licenciaUrl: "https://creativecommons.org/publicdomain/mark/1.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Green_Grape_3.jpg",
  },
  {
    clave: "limon",
    patron: /\blim[oó]n(es)?\b/i,
    autor: "André Karwath aka Aka",
    licencia: "CC BY-SA 2.5",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/2.5/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Lemon.jpg",
  },
  {
    clave: "tomate",
    patron: /\btomates?\b/i,
    autor: "Softeis",
    licencia: "CC BY-SA 3.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/3.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Tomato_je.jpg",
  },
  {
    clave: "papa",
    patron: /\bpapas?\b/i,
    autor: "Bff",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Solanum_tuberosum_Red_Scarlett20170523_7825.jpg",
  },
  {
    clave: "cebolla",
    patron: /\bcebollas?\b/i,
    autor: "Colin",
    licencia: "CC BY-SA 3.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/3.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Mixed_onions.jpg",
  },
  {
    clave: "zanahoria",
    patron: /\bzanahorias?\b/i,
    autor: "domdomegg",
    licencia: "CC BY 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by/4.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Carrots_at_Ljubljana_Central_Market.JPG",
  },
  {
    clave: "lechuga",
    patron: /\blechugas?\b/i,
    autor: "Jeffery Martin",
    licencia: "CC0",
    licenciaUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Lettuce_stack_wide.jpg",
  },
  {
    clave: "hallulla",
    patron: /\bhallullas?\b/i,
    autor: "man77",
    licencia: "CC BY-SA 3.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/3.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Panes_chilenos.JPG",
  },
  {
    clave: "marraqueta",
    patron: /\bmarraquetas?\b|\bpan batido\b|\bpan franc[eé]s\b/i,
    autor: "Meibit",
    licencia: "CC BY-SA 3.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/3.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Marraqueta_pace%C3%B1a.jpg",
  },
  {
    clave: "ciabatta",
    patron: /\bciabattas?\b/i,
    autor: "Key West Wedding Photography",
    licencia: "CC BY 2.0",
    licenciaUrl: "https://creativecommons.org/licenses/by/2.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Ciabatta_Bread.jpg",
  },
  {
    clave: "torta",
    patron: /\b(torta|tarta|kuchen)\b/i,
    autor: "Andy Li",
    licencia: "CC0",
    licenciaUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Raspberry_and_gin_cake_-_Spring_Cafe_2026-11-16.jpg",
  },
  {
    clave: "jamon",
    patron: /\bjam[oó]n\b/i,
    autor: "Michael Coté from Austin, Texas, Texas",
    licencia: "CC BY 2.0",
    licenciaUrl: "https://creativecommons.org/licenses/by/2.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Glazed_and_sliced_ham.jpg",
  },
  {
    clave: "queso",
    patron: /\bquesos?\b/i,
    autor: "CNEcija12345",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:White_cheddar_cheese_sliced_CNE.jpg",
  },
  {
    clave: "pollo",
    patron: /\bpollos?\b/i,
    autor: "kakyusei",
    licencia: "CC0",
    licenciaUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:Raw_chicken_slices.jpg",
  },
  {
    clave: "cerdo",
    patron: /\bcerdo\b/i,
    autor: "Presixlla MOON",
    licencia: "CC BY-SA 4.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
    fuenteUrl: "https://commons.wikimedia.org/wiki/File:HK_food_ingredient_red_meat_frozen_pork_chop_raw_butt_steak_October_2021_SS2_013.jpg",
  },
]

export const rutaDe = (foto) => `/fotos-referenciales/${foto.clave}.jpg`

/** Crédito que exige la licencia: autor, licencia y origen. */
export const creditoDe = (foto) => `${foto.autor} · ${foto.licencia} · Wikimedia Commons`

/** Foto referencial que corresponde al nombre del producto, o null. */
export function elegirFoto(nombre) {
  let mejor = null
  for (const foto of FOTOS) {
    const m = foto.patron.exec(nombre)
    if (!m) continue
    const candidata = { foto, prioridad: foto.prioridad ? 1 : 0, indice: m.index, largo: m[0].length }
    if (
      !mejor ||
      candidata.prioridad > mejor.prioridad ||
      (candidata.prioridad === mejor.prioridad &&
        (candidata.indice < mejor.indice || (candidata.indice === mejor.indice && candidata.largo > mejor.largo)))
    ) {
      mejor = candidata
    }
  }
  return mejor?.foto ?? null
}

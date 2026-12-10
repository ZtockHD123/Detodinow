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
export const FOTOS = []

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

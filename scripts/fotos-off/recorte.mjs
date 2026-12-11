// Quita el fondo de una foto de producto y la deja centrada sobre fondo blanco.
//
// Modelo: BiRefNet lite (licencia MIT), corre en la misma máquina con onnxruntime:
// las fotos no se envían a ningún servicio. La primera vez descarga el modelo (~220 MB)
// desde Hugging Face y lo guarda en .cache/modelos.

import path from "node:path"
import sharp from "sharp"
import { env, pipeline, RawImage } from "@huggingface/transformers"

const MODELO = "onnx-community/BiRefNet_lite-ONNX"
// Versión fija del modelo: no cambia sin que lo decidamos
const REVISION = "de15b22ba131738a16dff04aab8bdf8dc32e3ac1"

export const LADO = 800
const MARGEN = 0.06
// El modelo trabaja a 1024 px: no sirve pasarle fotos mucho más grandes
const LADO_ENTRADA = 1600

// Controles automáticos: si el recorte no los pasa, se descarta y se sigue mostrando la original
const AREA_MINIMA = 0.03 // el producto ocupa al menos el 3 % de la foto
const PARTE_PRINCIPAL_MINIMA = 0.85 // la pieza más grande es al menos el 85 % de lo recortado
const INCERTIDUMBRE_MAXIMA = 0.15 // bordes dudosos (alfa intermedio) respecto del producto
const BORDE_MAXIMO = 0.25 // el producto toca menos del 25 % del perímetro (no está cortado)

env.cacheDir = process.env.MODELOS_DIR || path.resolve(".cache/modelos")
env.allowLocalModels = false

let quitarFondo = null

async function cargarModelo() {
  quitarFondo ??= await pipeline("background-removal", MODELO, {
    revision: REVISION,
    dtype: "fp32",
    // Sin arena ni patrón de memoria: más lento por muy poco, pero bastante menos RAM
    session_options: { enableCpuMemArena: false, enableMemPattern: false },
  })
  return quitarFondo
}

/** Etiqueta 4-conexa de la pieza más grande de la máscara; devuelve su tamaño y sus píxeles. */
function piezaPrincipal(mascara, ancho, alto) {
  const etiqueta = new Int32Array(ancho * alto)
  const cola = new Int32Array(ancho * alto)
  let mejor = { id: 0, tamano: 0 }
  let total = 0
  let id = 0
  for (let inicio = 0; inicio < mascara.length; inicio++) {
    if (!mascara[inicio] || etiqueta[inicio]) continue
    id++
    let cabeza = 0
    let fin = 0
    cola[fin++] = inicio
    etiqueta[inicio] = id
    while (cabeza < fin) {
      const p = cola[cabeza++]
      const x = p % ancho
      const vecinos = [x > 0 ? p - 1 : -1, x < ancho - 1 ? p + 1 : -1, p - ancho, p + ancho]
      for (const v of vecinos) {
        if (v < 0 || v >= mascara.length || !mascara[v] || etiqueta[v]) continue
        etiqueta[v] = id
        cola[fin++] = v
      }
    }
    total += fin
    if (fin > mejor.tamano) mejor = { id, tamano: fin }
  }
  return { etiqueta, id: mejor.id, tamano: mejor.tamano, total }
}

/**
 * Recorta el producto de la foto.
 * @param {Buffer} original foto tal como viene de Open Food Facts
 * @returns {Promise<{ ok: true, webp: Buffer, medidas: object } | { ok: false, motivo: string, medidas: object }>}
 */
export async function recortarProducto(original) {
  const modelo = await cargarModelo()
  const entrada = await sharp(original)
    .rotate() // respeta la orientación EXIF de las fotos de celular
    .resize(LADO_ENTRADA, LADO_ENTRADA, { fit: "inside", withoutEnlargement: true })
    .removeAlpha()
    .png()
    .toBuffer()
  const imagen = await RawImage.fromBlob(new Blob([entrada]))
  const resultado = await modelo(imagen)
  const { width: ancho, height: alto } = resultado
  const rgba = resultado.rgba().data
  const n = ancho * alto

  const mascara = new Uint8Array(n)
  let dudosos = 0
  for (let i = 0; i < n; i++) {
    const a = rgba[i * 4 + 3]
    if (a > 128) mascara[i] = 1
    if (a > 24 && a < 232) dudosos++
  }
  const pieza = piezaPrincipal(mascara, ancho, alto)

  // Píxeles de la pieza principal que tocan el borde de la foto
  let enBorde = 0
  let minX = ancho, minY = alto, maxX = -1, maxY = -1
  for (let p = 0; p < n; p++) {
    if (pieza.etiqueta[p] !== pieza.id) continue
    const x = p % ancho
    const y = (p - x) / ancho
    if (x === 0 || y === 0 || x === ancho - 1 || y === alto - 1) enBorde++
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }

  const medidas = {
    area: pieza.tamano / n,
    partePrincipal: pieza.total ? pieza.tamano / pieza.total : 0,
    incertidumbre: pieza.tamano ? dudosos / pieza.tamano : 1,
    borde: enBorde / (2 * (ancho + alto)),
  }
  const redondear = (v) => Math.round(v * 1000) / 1000
  for (const clave of Object.keys(medidas)) medidas[clave] = redondear(medidas[clave])

  if (medidas.area < AREA_MINIMA) return { ok: false, motivo: "no se distingue el producto", medidas }
  if (medidas.partePrincipal < PARTE_PRINCIPAL_MINIMA) return { ok: false, motivo: "recorte en varias piezas", medidas }
  if (medidas.incertidumbre > INCERTIDUMBRE_MAXIMA) return { ok: false, motivo: "bordes poco claros", medidas }
  if (medidas.borde > BORDE_MAXIMO) return { ok: false, motivo: "el producto sale cortado en la foto", medidas }

  // Solo la pieza principal: borra restos sueltos (reflejos, objetos del fondo)
  for (let p = 0; p < n; p++) {
    if (mascara[p] && pieza.etiqueta[p] !== pieza.id) rgba[p * 4 + 3] = 0
  }

  const holgura = 2
  const izquierda = Math.max(0, minX - holgura)
  const arriba = Math.max(0, minY - holgura)
  const recorte = await sharp(Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength), {
    raw: { width: ancho, height: alto, channels: 4 },
  })
    .extract({
      left: izquierda,
      top: arriba,
      width: Math.min(ancho, maxX + holgura + 1) - izquierda,
      height: Math.min(alto, maxY + holgura + 1) - arriba,
    })
    .png()
    .toBuffer()

  const interior = Math.round(LADO * (1 - 2 * MARGEN))
  const ajustado = await sharp(recorte)
    .resize(interior, interior, { fit: "inside", withoutEnlargement: false })
    .toBuffer()
  const webp = await sharp({
    create: { width: LADO, height: LADO, channels: 3, background: "#ffffff" },
  })
    .composite([{ input: ajustado, gravity: "center" }])
    .webp({ quality: 85 })
    .toBuffer()

  return { ok: true, webp, medidas }
}

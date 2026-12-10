// Asigna fotos referenciales (genéricas, con licencia libre) a productos de granel y pesables.
//
// Uso:
//   npm run fotos-referenciales -- --prueba     # muestra qué foto le tocaría a cada producto, sin escribir
//   npm run fotos-referenciales                 # guarda en la base
//
// Solo productos con código interno de la tienda (empieza con 2): granel, pesables y envasados en la tienda.
// Esos productos no están en Open Food Facts, y un "plátano" es el mismo en todas las cadenas.
// Los productos de marca NO reciben foto referencial: se vería como si fuera el envase real.
// No hace consultas a sitios externos: las fotos están en public/fotos-referenciales/.

import { parseArgs } from "node:util"
import { createClient } from "@supabase/supabase-js"

import { creditoDe, elegirFoto, rutaDe } from "./catalogo.mjs"

const { values: opciones } = parseArgs({ options: { prueba: { type: "boolean", default: false } } })

function salir(mensaje) {
  console.error(`✖ ${mensaje}`)
  process.exit(1)
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const clave = process.env.SUPABASE_SECRET_KEY
if (!url || !clave) salir("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY")
const supabase = createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } })

async function productosDeGranel() {
  const filas = []
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabase
      .from("productos")
      .select("id, nombre, imagen_url, imagen_fuente")
      .like("ean", "2%")
      .order("id")
      .range(desde, desde + 999)
    if (error) throw error
    filas.push(...data)
    if (data.length < 1000) return filas
  }
}

async function main() {
  console.log(`Fotos referenciales · ${opciones.prueba ? "MODO PRUEBA (no guarda nada)" : "guardando en Supabase"}`)
  const productos = await productosDeGranel()
  const r = { asignadas: 0, sinCambios: 0, sinFoto: 0, quitadas: 0, conFotoPropia: 0 }

  for (const producto of productos) {
    // Una foto propia u otra fuente nunca se reemplaza
    if (producto.imagen_url && producto.imagen_fuente !== "referencial") {
      r.conFotoPropia++
      continue
    }

    const foto = elegirFoto(producto.nombre)
    let cambios = null
    if (foto) {
      if (producto.imagen_url === rutaDe(foto)) {
        r.sinCambios++
        continue
      }
      cambios = {
        imagen_url: rutaDe(foto),
        imagen_fuente: "referencial",
        imagen_fuente_url: foto.fuenteUrl,
        imagen_credito: creditoDe(foto),
        imagen_licencia_url: foto.licenciaUrl,
      }
      r.asignadas++
      console.log(`  ✓ ${producto.nombre} → ${foto.clave}`)
    } else if (producto.imagen_fuente === "referencial") {
      // La foto que tenía ya no corresponde según el catálogo actual
      cambios = {
        imagen_url: null,
        imagen_fuente: null,
        imagen_fuente_url: null,
        imagen_credito: null,
        imagen_licencia_url: null,
      }
      r.quitadas++
      console.log(`  ✗ ${producto.nombre}: se quita la foto referencial`)
    } else {
      r.sinFoto++
      console.log(`  · ${producto.nombre}`)
      continue
    }

    if (opciones.prueba) continue
    const { error } = await supabase.from("productos").update(cambios).eq("id", producto.id)
    if (error) throw new Error(`No se pudo guardar ${producto.nombre}: ${error.message}`)
  }

  console.log(
    `\nAsignadas ${r.asignadas} · ya estaban ${r.sinCambios} · sin foto en el catálogo ${r.sinFoto} · ` +
      `quitadas ${r.quitadas} · con foto de otra fuente ${r.conFotoPropia}`,
  )
}

main().catch((error) => salir(error.message ?? String(error)))

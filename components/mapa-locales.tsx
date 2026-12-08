"use client"

import { useEffect, useRef, useState } from "react"
import "maplibre-gl/dist/maplibre-gl.css"

import { formatearPrecio, urlComoLlegar } from "@/lib/formato"

export type PuntoMapa = {
  id: number
  lat: number
  lng: number
  titulo: string
  subtitulo: string
  precio: number
  masBarato: boolean
}

// Mapa base libre y sin clave de API (datos de OpenStreetMap)
const ESTILO_MAPA = "https://tiles.openfreemap.org/styles/liberty"

/** Crea el contenido del popup con textContent (los nombres vienen de la base: nunca innerHTML). */
function contenidoPopup(punto: PuntoMapa): HTMLElement {
  const caja = document.createElement("div")
  caja.className = "flex flex-col gap-1 text-sm text-neutral-900"
  const titulo = document.createElement("strong")
  titulo.textContent = punto.titulo
  const sub = document.createElement("span")
  sub.textContent = punto.subtitulo
  const precio = document.createElement("span")
  precio.className = "font-semibold tabular-nums"
  precio.textContent = formatearPrecio(punto.precio)
  const enlace = document.createElement("a")
  enlace.href = urlComoLlegar(punto.lat, punto.lng)
  enlace.target = "_blank"
  enlace.rel = "noopener noreferrer"
  enlace.className = "underline"
  enlace.textContent = "Cómo llegar"
  caja.append(titulo, sub, precio, enlace)
  return caja
}

export function MapaLocales({
  puntos,
  persona,
}: {
  puntos: PuntoMapa[]
  persona: { lat: number; lng: number; esReal: boolean }
}) {
  const contenedor = useRef<HTMLDivElement>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelado = false
    let destruir: (() => void) | undefined

    // Se carga solo en el navegador y solo cuando hace falta (la librería pesa)
    import("maplibre-gl")
      .then(({ Map, Marker, Popup, NavigationControl, LngLatBounds }) => {
        if (cancelado || !contenedor.current) return

        const mapa = new Map({
          container: contenedor.current,
          style: ESTILO_MAPA,
          center: [persona.lng, persona.lat],
          zoom: 13,
          cooperativeGestures: true, // en el teléfono, mover el mapa requiere dos dedos (no atrapa el scroll)
        })
        mapa.addControl(new NavigationControl({ showCompass: false }), "top-right")

        const limites = new LngLatBounds()
        limites.extend([persona.lng, persona.lat])

        if (persona.esReal) {
          const yo = document.createElement("div")
          yo.className = "size-4 rounded-full border-2 border-white bg-blue-600 shadow"
          yo.setAttribute("aria-label", "Tu ubicación")
          new Marker({ element: yo }).setLngLat([persona.lng, persona.lat]).addTo(mapa)
        }

        for (const punto of puntos) {
          const pin = document.createElement("button")
          pin.type = "button"
          pin.setAttribute("aria-label", `${punto.titulo}: ${formatearPrecio(punto.precio)}`)
          pin.className = [
            "rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums shadow-sm",
            punto.masBarato
              ? "border-transparent bg-primary text-primary-foreground"
              : "border-border bg-background text-foreground",
          ].join(" ")
          pin.textContent = formatearPrecio(punto.precio)

          new Marker({ element: pin, anchor: "bottom" })
            .setLngLat([punto.lng, punto.lat])
            .setPopup(new Popup({ offset: 16, closeButton: true }).setDOMContent(contenidoPopup(punto)))
            .addTo(mapa)
          limites.extend([punto.lng, punto.lat])
        }

        if (puntos.length > 0) {
          mapa.fitBounds(limites, { padding: 48, maxZoom: 15, duration: 0 })
        }

        mapa.on("error", () => setError(true))
        destruir = () => mapa.remove()
      })
      .catch(() => setError(true))

    return () => {
      cancelado = true
      destruir?.()
    }
  }, [puntos, persona])

  return (
    <div className="relative">
      <div
        ref={contenedor}
        role="region"
        aria-label="Mapa de los locales con este producto"
        className="h-72 w-full overflow-hidden rounded-xl border bg-muted sm:h-96"
      />
      {error && (
        <p className="absolute inset-x-0 bottom-2 mx-auto w-fit rounded-md bg-background/90 px-3 py-1 text-sm text-muted-foreground">
          No se pudo cargar el mapa por completo.
        </p>
      )}
    </div>
  )
}

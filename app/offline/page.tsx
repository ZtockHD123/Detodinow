import type { Metadata } from "next"
import { WifiOffIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "Sin conexión" }

// Página estática: el service worker la guarda al instalarse y la muestra si no hay internet.
export const dynamic = "force-static"

export default function SinConexion() {
  return (
    <main
      id="contenido"
      className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center"
    >
      <WifiOffIcon aria-hidden="true" className="size-12 text-muted-foreground" />
      <h1 className="text-2xl font-semibold text-balance">Sin conexión</h1>
      <p className="text-pretty text-muted-foreground">
        No pudimos cargar los precios. Revisa tu conexión a internet e inténtalo de nuevo; no
        mostramos precios guardados para no darte datos desactualizados.
      </p>
      {/* Recarga completa a propósito: sin conexión la navegación del lado del cliente no sirve */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <Button nativeButton={false} render={<a href="/" />}>
        Reintentar
      </Button>
    </main>
  )
}

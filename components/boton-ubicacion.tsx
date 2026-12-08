"use client"

import { useState, useTransition } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { LocateFixedIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

const MENSAJES_ERROR: Record<number, string> = {
  1: "No diste permiso para usar tu ubicación. Puedes activarlo en los ajustes del navegador.",
  2: "No pudimos determinar tu ubicación. Inténtalo de nuevo en un momento.",
  3: "La ubicación tardó demasiado. Inténtalo de nuevo.",
}

export function BotonUbicacion() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [buscando, setBuscando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, startTransition] = useTransition()

  function usarMiUbicacion() {
    if (!("geolocation" in navigator)) {
      setError("Tu navegador no permite compartir la ubicación.")
      return
    }
    setBuscando(true)
    setError(null)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const params = new URLSearchParams(searchParams.toString())
        // 5 decimales ≈ 1 metro: suficiente y no guardamos más precisión de la necesaria
        params.set("lat", coords.latitude.toFixed(5))
        params.set("lng", coords.longitude.toFixed(5))
        setBuscando(false)
        startTransition(() => router.replace(`/?${params.toString()}`))
      },
      (err) => {
        setBuscando(false)
        setError(MENSAJES_ERROR[err.code] ?? MENSAJES_ERROR[2])
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
    )
  }

  const ocupado = buscando || pendiente

  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant="outline" size="sm" onClick={usarMiUbicacion} disabled={ocupado}>
        {ocupado ? <Spinner data-icon="inline-start" /> : <LocateFixedIcon data-icon="inline-start" />}
        {ocupado ? "Buscando ubicación…" : "Usar mi ubicación"}
      </Button>
      <p aria-live="polite" className="text-sm text-destructive">
        {error}
      </p>
    </div>
  )
}

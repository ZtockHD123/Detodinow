"use client"

import { useEffect, useState, useTransition } from "react"
import { CheckIcon } from "lucide-react"

import { actualizarPreciosWebAccion } from "@/app/producto/[slug]/acciones"
import { Spinner } from "@/components/ui/spinner"

/**
 * Al abrir la ficha, pide al servidor releer los precios web con más de una hora.
 * La página se muestra al instante con el último precio guardado; si llega uno más nuevo,
 * la acción devuelve la página re-renderizada y se reemplaza sola.
 * Queda montado después de esa actualización (hayPreciosViejos pasa a false) para mostrar el aviso.
 */
export function ActualizarPreciosWeb({
  productoId,
  hayPreciosViejos,
}: {
  productoId: number
  hayPreciosViejos: boolean
}) {
  const [actualizando, startTransition] = useTransition()
  const [actualizados, setActualizados] = useState<number | null>(null)

  useEffect(() => {
    if (!hayPreciosViejos) return
    startTransition(async () => {
      const resultado = await actualizarPreciosWebAccion(productoId)
      setActualizados(resultado.actualizados)
    })
  }, [productoId, hayPreciosViejos])

  return (
    <p className="flex min-h-5 items-center gap-2 text-sm text-muted-foreground" role="status" aria-live="polite">
      {actualizando ? (
        <>
          <Spinner aria-hidden="true" />
          Consultando el precio actual en las tiendas…
        </>
      ) : actualizados ? (
        <>
          <CheckIcon aria-hidden="true" className="size-4" />
          Precios recién consultados.
        </>
      ) : null}
    </p>
  )
}

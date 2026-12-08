import { MapPinIcon, ShoppingBasketIcon, StoreIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { ProductoCercano } from "@/lib/catalogo"
import {
  esSelloAdvertencia,
  formatearContenido,
  formatearDistancia,
  formatearPrecio,
  nombreSello,
  precioPorUnidad,
} from "@/lib/formato"

export function TarjetaProducto({ producto }: { producto: ProductoCercano }) {
  const contenido = formatearContenido(producto.contenido, producto.unidad)
  const porUnidad = precioPorUnidad(producto.precio_min, producto.contenido, producto.unidad)
  const hayRango = producto.precio_max > producto.precio_min

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start gap-3">
          <div
            aria-hidden="true"
            className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
          >
            <ShoppingBasketIcon />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <CardTitle className="line-clamp-2">{producto.nombre}</CardTitle>
            <CardDescription className="truncate">
              {[producto.marca, contenido].filter(Boolean).join(" · ")}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <p className="text-sm text-muted-foreground">Desde</p>
          <p className="text-2xl font-semibold tabular-nums">{formatearPrecio(producto.precio_min)}</p>
          <p className="text-sm text-muted-foreground tabular-nums">
            {porUnidad && (
              <>
                {formatearPrecio(Math.round(porUnidad.valor))} por {porUnidad.etiqueta}
              </>
            )}
            {porUnidad && hayRango && " · "}
            {hayRango && <>hasta {formatearPrecio(producto.precio_max)}</>}
          </p>
        </div>

        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <li className="flex items-center gap-1">
            <StoreIcon aria-hidden="true" className="size-4" />
            {producto.cantidad_locales === 1 ? "1 local" : `${producto.cantidad_locales} locales`}
          </li>
          <li className="flex items-center gap-1">
            <MapPinIcon aria-hidden="true" className="size-4" />a {formatearDistancia(producto.distancia_min_m)}
          </li>
        </ul>

        {producto.sellos.length > 0 && (
          <ul className="flex flex-wrap gap-1" aria-label="Sellos">
            {producto.sellos.map((sello) => (
              <li key={sello}>
                <Badge variant={esSelloAdvertencia(sello) ? "default" : "secondary"} className={esSelloAdvertencia(sello) ? "bg-foreground text-background" : undefined}>
                  {nombreSello(sello)}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

import Image from "next/image"
import { ShoppingBasketIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/** Foto del producto, o un ícono si todavía no tenemos imagen. */
export function ImagenProducto({
  url,
  nombre,
  tamano,
  prioridad = false,
  className,
}: {
  url: string | null
  nombre: string
  tamano: number
  prioridad?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted text-muted-foreground",
        className,
      )}
      style={{ width: tamano, height: tamano }}
    >
      {url ? (
        <Image
          src={url}
          alt={nombre}
          width={tamano}
          height={tamano}
          loading={prioridad ? "eager" : "lazy"}
          fetchPriority={prioridad ? "high" : "auto"}
          className="size-full object-contain p-1"
        />
      ) : (
        <ShoppingBasketIcon aria-hidden="true" style={{ width: tamano * 0.4, height: tamano * 0.4 }} />
      )}
    </div>
  )
}

import Image from "next/image"
import {
  AppleIcon,
  BeefIcon,
  CookieIcon,
  CroissantIcon,
  CupSodaIcon,
  HamIcon,
  MilkIcon,
  ShoppingBasketIcon,
  SoupIcon,
  WheatIcon,
  type LucideIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"

/** Ícono que reemplaza la foto según la categoría del producto (slug de la tabla categorias). */
const ICONOS_CATEGORIA: Record<string, LucideIcon> = {
  lacteos: MilkIcon,
  despensa: WheatIcon,
  panaderia: CroissantIcon,
  "frutas-y-verduras": AppleIcon,
  bebidas: CupSodaIcon,
  "carnes-y-pescados": BeefIcon,
  "quesos-y-fiambres": HamIcon,
  "snacks-y-dulces": CookieIcon,
  "comidas-preparadas": SoupIcon,
}

/**
 * Foto del producto, o el ícono de su categoría si todavía no tenemos imagen.
 * Las fotos de envases van completas sobre fondo blanco (también en modo oscuro), como en una
 * vitrina; las referenciales (fotos de fruta, pan, etc. con su entorno) llenan el cuadro.
 */
export function ImagenProducto({
  url,
  nombre,
  categoria = null,
  tamano,
  prioridad = false,
  className,
}: {
  url: string | null
  nombre: string
  /** slug de la categoría, para elegir el ícono cuando no hay foto */
  categoria?: string | null
  tamano: number
  prioridad?: boolean
  className?: string
}) {
  const Icono = (categoria && ICONOS_CATEGORIA[categoria]) || ShoppingBasketIcon
  const esReferencial = url?.startsWith("/fotos-referenciales/") ?? false
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg",
        url ? "bg-white ring-1 ring-foreground/10" : "bg-muted text-muted-foreground",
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
          className={cn("size-full", esReferencial ? "object-cover" : "object-contain p-[4%]")}
        />
      ) : (
        <Icono aria-hidden="true" style={{ width: tamano * 0.4, height: tamano * 0.4 }} />
      )}
    </div>
  )
}

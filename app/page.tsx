import Link from "next/link"
import { Suspense } from "react"
import { SearchIcon, SearchXIcon } from "lucide-react"

import { BotonUbicacion } from "@/components/boton-ubicacion"
import { TarjetaProducto } from "@/components/tarjeta-producto"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button, buttonVariants } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { buscarProductosCercanos } from "@/lib/catalogo"
import { formatearDistancia } from "@/lib/formato"
import { leerFiltros, RADIOS_M, UBICACION_EJEMPLO, urlCon, type Filtros } from "@/lib/parametros"
import { cn } from "@/lib/utils"

export default async function Inicio({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const filtros = leerFiltros(await searchParams)
  const { productos, origen } = await buscarProductosCercanos(filtros)

  return (
    <>
      <header className="sticky top-0 z-10 border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
          <Link href="/" className="flex items-center gap-2 font-semibold" translate="no">
            {/* eslint-disable-next-line @next/next/no-img-element -- ícono SVG local, no necesita optimización */}
            <img src="/icon.svg" alt="" width={28} height={28} />
            Detodinow
          </Link>
          <form action="/" role="search" className="flex flex-1 gap-2">
            <label htmlFor="q" className="sr-only">
              Buscar productos
            </label>
            <Input
              id="q"
              name="q"
              type="search"
              defaultValue={filtros.texto}
              placeholder="Leche, arroz, aceite…"
              autoComplete="off"
              enterKeyHint="search"
              maxLength={100}
            />
            {filtros.ubicacionReal && (
              <>
                <input type="hidden" name="lat" value={filtros.lat.toFixed(5)} />
                <input type="hidden" name="lng" value={filtros.lng.toFixed(5)} />
              </>
            )}
            <input type="hidden" name="radio" value={filtros.radioM} />
            <Button type="submit">
              <SearchIcon data-icon="inline-start" />
              Buscar
            </Button>
          </form>
        </div>
      </header>

      <main id="contenido" className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <section aria-labelledby="titulo-zona" className="flex flex-col gap-3">
          <h1 id="titulo-zona" className="text-2xl font-semibold text-balance">
            {filtros.texto ? `“${filtros.texto}” cerca de ti` : "Precios cerca de ti"}
          </h1>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <p className="text-sm text-muted-foreground">
              {filtros.ubicacionReal
                ? "Usando tu ubicación actual."
                : `Mostrando una zona de ejemplo: ${UBICACION_EJEMPLO.nombre}.`}
            </p>
            <Suspense>
              <BotonUbicacion />
            </Suspense>
          </div>
          <SelectorRadio filtros={filtros} />
        </section>

        {origen === "demo" && (
          <Alert>
            <AlertTitle>Datos de demostración</AlertTitle>
            <AlertDescription>
              Los locales y precios que ves son ficticios. Se reemplazarán por datos reales al conectar
              la base de datos.
            </AlertDescription>
          </Alert>
        )}

        <section aria-labelledby="titulo-resultados" className="flex flex-col gap-3">
          <h2 id="titulo-resultados" className="sr-only">
            Resultados
          </h2>
          {productos.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchXIcon />
                </EmptyMedia>
                <EmptyTitle>No encontramos productos</EmptyTitle>
                <EmptyDescription>
                  Prueba con otra palabra o amplía la distancia de búsqueda.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {productos.length === 1 ? "1 producto" : `${productos.length} productos`}, del más
                barato al más caro
              </p>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {productos.map((producto) => (
                  <li key={producto.producto_id}>
                    <TarjetaProducto producto={producto} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </main>
    </>
  )
}

function SelectorRadio({ filtros }: { filtros: Filtros }) {
  return (
    <nav aria-label="Distancia máxima" className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">Hasta</span>
      {RADIOS_M.map((radio) => {
        const activo = radio === filtros.radioM
        return (
          <Link
            key={radio}
            href={urlCon(filtros, { radio: String(radio) })}
            aria-current={activo ? "true" : undefined}
            scroll={false}
            className={cn(buttonVariants({ variant: activo ? "default" : "outline", size: "sm" }))}
          >
            {formatearDistancia(radio)}
          </Link>
        )
      })}
    </nav>
  )
}

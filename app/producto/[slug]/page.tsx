import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeftIcon, ExternalLinkIcon, GlobeIcon, MapPinIcon, StoreIcon } from "lucide-react"

import { ActualizarPreciosWeb } from "@/components/actualizar-precios-web"
import { GraficoHistorial } from "@/components/grafico-historial"
import { ImagenProducto } from "@/components/imagen-producto"
import { MapaLocales, type PuntoMapa } from "@/components/mapa-locales"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import {
  historialDeProducto,
  obtenerProducto,
  ofertasDeProducto,
  preciosWebDeProducto,
  type OfertaLocal,
  type PrecioWeb,
  type Producto,
} from "@/lib/catalogo"
import {
  esSelloAdvertencia,
  formatearContenido,
  formatearDistancia,
  formatearHaceCuanto,
  formatearPrecio,
  nombreSello,
  porcentajeDescuento,
  precioPorUnidad,
  urlComoLlegar,
} from "@/lib/formato"
import { leerFiltros, UBICACION_EJEMPLO } from "@/lib/parametros"
import { actualizacionEnVivoActiva, precioDesactualizado } from "@/lib/precios-en-vivo"
import { cn } from "@/lib/utils"

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const producto = await obtenerProducto(slug)
  if (!producto) return { title: "Producto no encontrado" }
  const detalle = [producto.marca, formatearContenido(producto.contenido, producto.unidad)].filter(Boolean)
  return {
    title: `${producto.nombre}${detalle.length ? ` ${detalle.join(" ")}` : ""}: precios cerca de ti`,
    description: `Compara el precio de ${producto.nombre} en supermercados y almacenes cercanos.`,
    alternates: { canonical: `/producto/${producto.slug}` },
  }
}

export default async function PaginaProducto({ params, searchParams }: Props) {
  const { slug } = await params
  const sp = await searchParams
  const filtros = leerFiltros(sp)
  const orden = sp.orden === "distancia" ? "distancia" : "precio"

  const producto = await obtenerProducto(slug)
  if (!producto) notFound()

  const [ofertas, historial, preciosWeb] = await Promise.all([
    ofertasDeProducto(slug, filtros.lat, filtros.lng),
    historialDeProducto(slug, 90),
    preciosWebDeProducto(producto.id),
  ])

  const ordenadas =
    orden === "distancia" ? [...ofertas].sort((a, b) => a.distancia_m - b.distancia_m) : ofertas
  const webDisponibles = preciosWeb.filter((w) => w.disponible)
  const mejor = mejorPrecio(ofertas, webDisponibles)
  const todosLosPrecios = [...ofertas.map((o) => o.precio), ...webDisponibles.map((w) => w.precio)]
  const precioMasBajoLocal = ofertas[0]?.precio // la función ya las devuelve de menor a mayor precio
  const contenido = formatearContenido(producto.contenido, producto.unidad)
  const enVivo = actualizacionEnVivoActiva()
  const hayPreciosWebViejos = preciosWeb.some((w) => precioDesactualizado(w.capturado_en))

  const puntos: PuntoMapa[] = ofertas.map((o) => ({
    id: o.oferta_id,
    lat: o.local_lat,
    lng: o.local_lng,
    titulo: o.local_nombre,
    subtitulo: `${o.direccion}, ${o.comuna}`,
    precio: o.precio,
    masBarato: o.precio === precioMasBajoLocal,
  }))

  const urlVolver = filtros.ubicacionReal
    ? `/?lat=${filtros.lat.toFixed(5)}&lng=${filtros.lng.toFixed(5)}`
    : "/"
  const urlOrden = (o: "precio" | "distancia") => {
    const p = new URLSearchParams()
    if (filtros.ubicacionReal) {
      p.set("lat", filtros.lat.toFixed(5))
      p.set("lng", filtros.lng.toFixed(5))
    }
    if (o === "distancia") p.set("orden", "distancia")
    const qs = p.toString()
    return `/producto/${producto.slug}${qs ? `?${qs}` : ""}#precios`
  }

  return (
    <main
      id="contenido"
      className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-6 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]"
    >
      <JsonLd producto={producto} precios={todosLosPrecios} />

      <nav aria-label="Navegación">
        <Link href={urlVolver} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2")}>
          <ArrowLeftIcon data-icon="inline-start" />
          Volver a los resultados
        </Link>
      </nav>

      {/* Encabezado del producto */}
      <section className="flex flex-col gap-6 sm:flex-row sm:items-start">
        <figure className="flex flex-col items-center gap-1 self-center sm:self-start">
          <ImagenProducto
            url={producto.imagen_url}
            nombre={producto.nombre}
            categoria={producto.categoria?.slug}
            tamano={208}
            prioridad
          />
          {producto.imagen_fuente === "open_food_facts" && producto.imagen_fuente_url && (
            // Atribución que exige la licencia CC BY-SA 3.0 de las fotos de Open Food Facts
            <figcaption className="max-w-52 text-center text-xs text-pretty text-muted-foreground">
              Foto:{" "}
              <a
                href={producto.imagen_fuente_url}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-foreground"
              >
                Open Food Facts
              </a>{" "}
              ·{" "}
              <a
                href="https://creativecommons.org/licenses/by-sa/3.0/deed.es"
                target="_blank"
                rel="noopener noreferrer license"
                className="underline underline-offset-2 hover:text-foreground"
              >
                CC BY-SA 3.0
              </a>
              {/* La licencia pide indicar los cambios hechos a la foto */}
              {producto.imagen_recorte === "recortada" && " · fondo eliminado por Detodinow"}
            </figcaption>
          )}
          {producto.imagen_fuente === "referencial" && producto.imagen_fuente_url && (
            // Foto genérica (granel y pesables): no es el producto exacto; crédito y licencia obligatorios
            <figcaption className="max-w-52 text-center text-xs text-pretty text-muted-foreground">
              Foto referencial:{" "}
              <a
                href={producto.imagen_fuente_url}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-foreground"
              >
                {producto.imagen_credito}
              </a>
              {producto.imagen_licencia_url && (
                <>
                  {" "}
                  ·{" "}
                  <a
                    href={producto.imagen_licencia_url}
                    target="_blank"
                    rel="noopener noreferrer license"
                    className="underline underline-offset-2 hover:text-foreground"
                  >
                    licencia
                  </a>
                </>
              )}
            </figcaption>
          )}
        </figure>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-col gap-1">
            {producto.categoria && (
              <p className="text-sm text-muted-foreground">{producto.categoria.nombre}</p>
            )}
            <h1 className="text-2xl font-semibold text-balance sm:text-3xl">{producto.nombre}</h1>
            <p className="text-muted-foreground">
              {[producto.marca, contenido].filter(Boolean).join(" · ")}
            </p>
          </div>

          {producto.sellos.length > 0 && (
            <ul className="flex flex-wrap gap-1" aria-label="Sellos">
              {producto.sellos.map((sello) => (
                <li key={sello}>
                  <Badge
                    variant={esSelloAdvertencia(sello) ? "default" : "secondary"}
                    className={esSelloAdvertencia(sello) ? "bg-foreground text-background" : undefined}
                  >
                    {nombreSello(sello)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}

          {mejor ? (
            <Resumen producto={producto} mejor={mejor} precios={todosLosPrecios} />
          ) : (
            <p className="text-muted-foreground">Por ahora no hay precios disponibles para este producto.</p>
          )}

        </div>
      </section>

      {/* Precios por local */}
      <section id="precios" aria-labelledby="titulo-precios" className="flex scroll-mt-4 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titulo-precios" className="text-xl font-semibold">
            Precios por local
          </h2>
          <nav aria-label="Ordenar locales" className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Ordenar por</span>
            {(["precio", "distancia"] as const).map((o) => (
              <Link
                key={o}
                href={urlOrden(o)}
                scroll={false}
                replace
                aria-current={orden === o ? "true" : undefined}
                className={cn(buttonVariants({ variant: orden === o ? "default" : "outline", size: "sm" }))}
              >
                {o === "precio" ? "Precio" : "Distancia"}
              </Link>
            ))}
          </nav>
        </div>
        {!filtros.ubicacionReal && (
          <p className="text-sm text-muted-foreground">
            Distancias calculadas desde una zona de ejemplo ({UBICACION_EJEMPLO.nombre}). Usa tu
            ubicación en la página de inicio para verlas desde donde estás.
          </p>
        )}

        {ordenadas.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Sin precios de locales cercanos</EmptyTitle>
              <EmptyDescription>
                Todavía no tenemos el precio de este producto en locales físicos de tu zona.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col divide-y rounded-xl border">
            {ordenadas.map((oferta) => (
              <FilaOferta
                key={oferta.oferta_id}
                oferta={oferta}
                producto={producto}
                esLaMasBarata={oferta.precio === precioMasBajoLocal}
              />
            ))}
          </ul>
        )}
      </section>

      {preciosWeb.length > 0 && (
        <PreciosWeb
          precios={preciosWeb}
          producto={producto}
          enVivo={enVivo}
          hayPreciosViejos={hayPreciosWebViejos}
        />
      )}

      {ofertas.length > 0 && (
        <section aria-labelledby="titulo-mapa" className="flex flex-col gap-3">
          <h2 id="titulo-mapa" className="text-xl font-semibold">
            Dónde está
          </h2>
          <MapaLocales
            puntos={puntos}
            persona={{ lat: filtros.lat, lng: filtros.lng, esReal: filtros.ubicacionReal }}
          />
        </section>
      )}

      <section aria-labelledby="titulo-historial">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 id="titulo-historial">Historial del precio más bajo</h2>
            </CardTitle>
            <CardDescription>Últimos 90 días, entre todos los locales.</CardDescription>
          </CardHeader>
          <CardContent>
            {historial.length >= 2 ? (
              <>
                <GraficoHistorial datos={historial} />
                <ResumenHistorial historial={historial} />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Aún no hay suficiente historial. El gráfico aparecerá a medida que registremos cambios de
                precio día a día.
              </p>
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  )
}

type Mejor = { precio: number; donde: string; distanciaM: number | null; esWeb: boolean }

/** El precio más bajo entre locales cercanos y tiendas web disponibles. */
function mejorPrecio(ofertas: OfertaLocal[], web: PrecioWeb[]): Mejor | null {
  const local = ofertas[0]
  const enWeb = web[0]
  if (local && (!enWeb || local.precio <= enWeb.precio)) {
    return { precio: local.precio, donde: local.local_nombre, distanciaM: local.distancia_m, esWeb: false }
  }
  if (enWeb) return { precio: enWeb.precio, donde: `${enWeb.cadena.nombre} (tienda online)`, distanciaM: null, esWeb: true }
  return null
}

function Resumen({ producto, mejor, precios }: { producto: Producto; mejor: Mejor; precios: number[] }) {
  const porUnidad = precioPorUnidad(mejor.precio, producto.contenido, producto.unidad)
  const masCaro = Math.max(...precios)
  const ahorro = masCaro - mejor.precio
  const ahorroPct = Math.round((ahorro / masCaro) * 100)

  return (
    <div className="flex flex-col gap-1 rounded-xl bg-muted/50 p-4">
      <p className="text-sm text-muted-foreground">
        Mejor precio entre {precios.length === 1 ? "1 opción" : `${precios.length} opciones`}
      </p>
      <p className="text-3xl font-semibold tabular-nums">{formatearPrecio(mejor.precio)}</p>
      <p className="text-sm">
        en <strong>{mejor.donde}</strong>
        {mejor.distanciaM != null && (
          <span className="text-muted-foreground"> · a {formatearDistancia(mejor.distanciaM)}</span>
        )}
      </p>
      <p className="text-sm text-muted-foreground tabular-nums">
        {porUnidad && `${formatearPrecio(Math.round(porUnidad.valor))} por ${porUnidad.etiqueta}`}
        {porUnidad && ahorro > 0 && " · "}
        {ahorro > 0 && `Ahorras hasta ${formatearPrecio(ahorro)} (${ahorroPct}\u00a0%) frente al más caro`}
      </p>
    </div>
  )
}

function PreciosWeb({
  precios,
  producto,
  enVivo,
  hayPreciosViejos,
}: {
  precios: PrecioWeb[]
  producto: Producto
  enVivo: boolean
  hayPreciosViejos: boolean
}) {
  return (
    <section aria-labelledby="titulo-web" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="titulo-web" className="text-xl font-semibold">
          Precios en tiendas online
        </h2>
        <p className="text-sm text-pretty text-muted-foreground">
          Precio publicado en el sitio web de cada cadena. Es referencial: puede variar según la comuna de
          despacho y ser distinto al precio en sala.
        </p>
        {enVivo && <ActualizarPreciosWeb productoId={producto.id} hayPreciosViejos={hayPreciosViejos} />}
      </div>
      <ul className="flex flex-col divide-y rounded-xl border">
        {precios.map((web) => {
          const porUnidad = precioPorUnidad(web.precio, producto.contenido, producto.unidad)
          const hayDescuento = web.precio_normal != null && web.precio_normal > web.precio
          const dominio = new URL(web.url).hostname.replace(/^www\./, "")
          return (
            <li
              key={web.cadena.slug}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <GlobeIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                  <span className="font-medium">{web.cadena.nombre}</span>
                  <BadgeDescuento precio={web.precio} precioNormal={web.precio_normal} />
                  {!web.disponible && <Badge variant="outline">Sin stock online</Badge>}
                </div>
                <p className="text-sm text-muted-foreground">
                  Revisado{" "}
                  <time dateTime={web.capturado_en} suppressHydrationWarning>
                    {formatearHaceCuanto(web.capturado_en)}
                  </time>
                </p>
              </div>
              <div className="flex items-end justify-between gap-4 sm:flex-col sm:items-end sm:gap-1">
                <div className="flex flex-col sm:items-end">
                  <p className="text-xl font-semibold tabular-nums">{formatearPrecio(web.precio)}</p>
                  {hayDescuento && (
                    <p className="text-sm text-muted-foreground tabular-nums">
                      <span className="sr-only">Precio normal: </span>
                      <s>{formatearPrecio(web.precio_normal!)}</s>
                    </p>
                  )}
                  {porUnidad && (
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {formatearPrecio(Math.round(porUnidad.valor))} por {porUnidad.etiqueta}
                    </p>
                  )}
                </div>
                <a
                  href={web.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                >
                  Ver en {dominio}
                  <ExternalLinkIcon data-icon="inline-end" />
                  <span className="sr-only"> (abre el sitio de {web.cadena.nombre})</span>
                </a>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function FilaOferta({
  oferta,
  producto,
  esLaMasBarata,
}: {
  oferta: OfertaLocal
  producto: Producto
  esLaMasBarata: boolean
}) {
  const porUnidad = precioPorUnidad(oferta.precio, producto.contenido, producto.unidad)
  const hayDescuento = oferta.precio_normal != null && oferta.precio_normal > oferta.precio

  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <StoreIcon aria-hidden="true" className="size-4 text-muted-foreground" />
          <span className="font-medium">{oferta.local_nombre}</span>
          {esLaMasBarata && <Badge>Más barato</Badge>}
          <BadgeDescuento precio={oferta.precio} precioNormal={oferta.precio_normal} />
          {oferta.promocion && <Badge variant="secondary">{oferta.promocion}</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">
          {oferta.direccion}, {oferta.comuna}
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <MapPinIcon aria-hidden="true" className="size-3.5" />a {formatearDistancia(oferta.distancia_m)}
          </span>
          <span>
            Actualizado{" "}
            <time dateTime={oferta.actualizado_en} suppressHydrationWarning>
              {formatearHaceCuanto(oferta.actualizado_en)}
            </time>
          </span>
        </p>
      </div>

      <div className="flex items-end justify-between gap-4 sm:flex-col sm:items-end sm:gap-1">
        <div className="flex flex-col sm:items-end">
          <p className="text-xl font-semibold tabular-nums">{formatearPrecio(oferta.precio)}</p>
          {hayDescuento && (
            <p className="text-sm text-muted-foreground tabular-nums">
              <span className="sr-only">Precio normal: </span>
              <s>{formatearPrecio(oferta.precio_normal!)}</s>
            </p>
          )}
          {porUnidad && (
            <p className="text-xs text-muted-foreground tabular-nums">
              {formatearPrecio(Math.round(porUnidad.valor))} por {porUnidad.etiqueta}
            </p>
          )}
        </div>
        <a
          href={urlComoLlegar(oferta.local_lat, oferta.local_lng)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          Cómo llegar
          <ExternalLinkIcon data-icon="inline-end" />
          <span className="sr-only"> (abre Google Maps)</span>
        </a>
      </div>
    </li>
  )
}

function BadgeDescuento({ precio, precioNormal }: { precio: number; precioNormal: number | null }) {
  const pct = porcentajeDescuento(precio, precioNormal)
  if (pct == null) return null
  return (
    <Badge variant="secondary" className="tabular-nums">
      {pct} % dcto.
    </Badge>
  )
}

function ResumenHistorial({ historial }: { historial: { dia: string; precio_min: number }[] }) {
  const precios = historial.map((p) => p.precio_min)
  const minimo = Math.min(...precios)
  const maximo = Math.max(...precios)
  const actual = precios.at(-1)!
  return (
    <p className="mt-3 text-sm text-muted-foreground tabular-nums">
      Hoy {formatearPrecio(actual)} · mínimo del período {formatearPrecio(minimo)} · máximo{" "}
      {formatearPrecio(maximo)}
    </p>
  )
}

/** Datos estructurados para que Google muestre el rango de precios en los resultados. */
function JsonLd({ producto, precios }: { producto: Producto; precios: number[] }) {
  const datos = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: producto.nombre,
    ...(producto.marca && { brand: { "@type": "Brand", name: producto.marca } }),
    ...(producto.ean && { gtin: producto.ean }),
    ...(producto.imagen_url && { image: producto.imagen_url }),
    ...(precios.length > 0 && {
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "CLP",
        lowPrice: Math.min(...precios),
        highPrice: Math.max(...precios),
        offerCount: precios.length,
      },
    }),
  }
  return (
    <script
      type="application/ld+json"
      // JSON.stringify + reemplazo de "<" evita que un nombre con "</script>" rompa la página
      dangerouslySetInnerHTML={{ __html: JSON.stringify(datos).replace(/</g, "\\u003c") }}
    />
  )
}

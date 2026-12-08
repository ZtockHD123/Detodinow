"use client"

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"

import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart"
import type { PuntoHistorial } from "@/lib/catalogo"
import { formatearPrecio } from "@/lib/formato"

const config = {
  precio_min: { label: "Precio más bajo", color: "var(--chart-1)" },
} satisfies ChartConfig

const fechaCorta = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "UTC" })
const fechaLarga = new Intl.DateTimeFormat("es-CL", {
  weekday: "short",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
})
// "dia" llega como "2026-12-08": se interpreta en UTC para no correr la fecha un día
const aFecha = (dia: string) => new Date(`${dia}T00:00:00Z`)
const pesosCortos = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  notation: "compact",
  maximumFractionDigits: 1,
})

/** Una sola serie: el precio más bajo disponible cada día (escalonada, porque el precio cambia de golpe). */
export function GraficoHistorial({ datos }: { datos: PuntoHistorial[] }) {
  return (
    <ChartContainer config={config} className="aspect-auto h-56 w-full">
      <LineChart data={datos} margin={{ top: 8, right: 12, bottom: 0, left: 4 }} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="dia"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={32}
          tickFormatter={(dia: string) => fechaCorta.format(aFecha(dia))}
        />
        <YAxis
          width={64}
          tickLine={false}
          axisLine={false}
          tickMargin={4}
          domain={["dataMin - 100", "dataMax + 100"]}
          tickFormatter={(v: number) => pesosCortos.format(v)}
        />
        <ChartTooltip
          cursor={{ strokeWidth: 1 }}
          content={({ active, payload }) => {
            const punto = payload?.[0]?.payload as PuntoHistorial | undefined
            if (!active || !punto) return null
            return (
              <div className="rounded-lg border bg-background px-3 py-2 text-xs shadow-md">
                <p className="text-muted-foreground">{fechaLarga.format(aFecha(punto.dia))}</p>
                <p className="font-semibold tabular-nums">{formatearPrecio(punto.precio_min)}</p>
              </div>
            )
          }}
        />
        <Line
          dataKey="precio_min"
          type="stepAfter"
          stroke="var(--color-precio_min)"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          dot={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--background)" }}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  )
}

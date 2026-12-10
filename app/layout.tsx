import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"

import "./globals.css"
import { RegistrarServiceWorker } from "@/components/registrar-sw"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "@/lib/utils"

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export const metadata: Metadata = {
  title: {
    default: "Detodinow · Precios de supermercados cerca de ti",
    template: "%s · Detodinow",
  },
  description:
    "Compara precios de alimentos en los supermercados y almacenes cercanos a tu ubicación.",
  applicationName: "Detodinow",
  appleWebApp: { capable: true, title: "Detodinow", statusBarStyle: "default" },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  viewportFit: "cover",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="es-CL"
      suppressHydrationWarning
      className={cn("antialiased", fontMono.variable, "font-sans", geist.variable)}
    >
      <body>
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2"
        >
          Saltar al contenido
        </a>
        <ThemeProvider>
          {children}
          <footer className="mx-auto max-w-5xl px-4 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-xs text-pretty text-muted-foreground">
            Detodinow es un comparador independiente y no está afiliado a ningún supermercado. Las marcas
            mencionadas pertenecen a sus respectivos titulares. Los precios son referenciales; confírmalos en
            el local o en el sitio de cada cadena antes de comprar. Fotos de productos:{" "}
            <a
              href="https://world.openfoodfacts.org"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              Open Food Facts
            </a>
            , licencia{" "}
            <a
              href="https://creativecommons.org/licenses/by-sa/3.0/deed.es"
              target="_blank"
              rel="noopener noreferrer license"
              className="underline underline-offset-2 hover:text-foreground"
            >
              CC BY-SA 3.0
            </a>
            . Las fotos de productos a granel son referenciales, con licencia libre y su autor indicado en cada
            ficha.
          </footer>
        </ThemeProvider>
        <RegistrarServiceWorker />
      </body>
    </html>
  )
}

import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  images: {
    // Solo se optimizan imágenes de orígenes conocidos (evita usar nuestro servidor como proxy abierto)
    remotePatterns: [
      new URL("https://*.supabase.co/storage/v1/object/public/**"),
      new URL("https://images.openfoodfacts.org/**"),
    ],
    // Las URLs de Open Food Facts llevan número de revisión (front_es.12.400.jpg): no cambian de contenido,
    // así que se guardan 31 días y no se le pide la misma foto a OFF en cada visita.
    minimumCacheTTL: 2_678_400,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // La ubicación solo la puede pedir nuestro propio sitio
          { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=()" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ]
  },
}

export default nextConfig

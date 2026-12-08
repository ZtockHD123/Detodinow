import { Skeleton } from "@/components/ui/skeleton"

export default function Cargando() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6" aria-busy="true">
      <span className="sr-only" aria-live="polite">
        Cargando precios…
      </span>
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-52 w-full rounded-xl" />
        ))}
      </div>
    </main>
  )
}

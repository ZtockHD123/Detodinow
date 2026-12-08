import { Skeleton } from "@/components/ui/skeleton"

export default function CargandoProducto() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-6" aria-busy="true">
      <span className="sr-only" aria-live="polite">
        Cargando producto…
      </span>
      <Skeleton className="h-8 w-48" />
      <div className="flex flex-col gap-6 sm:flex-row">
        <Skeleton className="size-40 self-center rounded-lg sm:self-start" />
        <div className="flex flex-1 flex-col gap-3">
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </main>
  )
}

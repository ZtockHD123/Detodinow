import Link from "next/link"
import { PackageSearchIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"

export default function ProductoNoEncontrado() {
  return (
    <main id="contenido" className="mx-auto flex min-h-dvh max-w-md items-center px-4">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <PackageSearchIcon />
          </EmptyMedia>
          <EmptyTitle>No encontramos ese producto</EmptyTitle>
          <EmptyDescription>Puede que el enlace esté incompleto o que el producto ya no exista.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link href="/" className={buttonVariants()}>
            Buscar productos
          </Link>
        </EmptyContent>
      </Empty>
    </main>
  )
}

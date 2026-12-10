"use server"

import { refresh } from "next/cache"

import { actualizarPreciosWeb } from "@/lib/precios-en-vivo"

/**
 * Relee los precios web desactualizados del producto y, si alguno cambió de fecha o valor,
 * devuelve la página ya re-renderizada en la misma respuesta (refresh).
 * Es un endpoint público: el id se valida y las visitas a las cadenas están limitadas por el
 * turno compartido (1 cada 5 s por cadena) y por la antigüedad mínima de 1 hora.
 */
export async function actualizarPreciosWebAccion(productoId: unknown): Promise<{ actualizados: number }> {
  if (typeof productoId !== "number" || !Number.isSafeInteger(productoId) || productoId <= 0) {
    return { actualizados: 0 }
  }
  try {
    const actualizados = await actualizarPreciosWeb(productoId)
    if (actualizados > 0) refresh()
    return { actualizados }
  } catch (error) {
    console.error("Error al actualizar precios web:", error)
    return { actualizados: 0 }
  }
}

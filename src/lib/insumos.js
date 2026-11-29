const redondear = (n, d) => {
  const f = 10 ** d
  return Math.round((Number(n) + Number.EPSILON) * f) / f
}

/** Costo por unidad a partir del costo del paquete: 164 / 400 = 0.41. */
export function costoUnitarioDesdePaquete(costoPaquete, unidadesPorPaquete) {
  const costo = Number(costoPaquete)
  const unidades = Number(unidadesPorPaquete)
  if (!Number.isFinite(costo) || costo < 0 || !Number.isFinite(unidades) || unidades < 1) return null
  return redondear(costo / unidades, 4) // la columna es numeric(10,4)
}

/** Costo del paquete a partir del costo por unidad (para mostrar insumos ya existentes). */
export function costoPaqueteDesdeUnitario(costoUnitario, unidadesPorPaquete) {
  const costo = Number(costoUnitario)
  const unidades = Math.max(1, Number(unidadesPorPaquete) || 1)
  return Number.isFinite(costo) ? redondear(costo * unidades, 2) : 0
}

/**
 * Precio de reposición sugerido: el costo unitario redondeado hacia arriba a 10 centavos
 * (0.41 -> 0.50). Es la reserva que se aparta por unidad para volver a comprar sin perder.
 * Se puede cambiar a mano en el formulario.
 */
export function sugerirReposicion(costoUnitario) {
  const costo = Number(costoUnitario)
  if (!Number.isFinite(costo) || costo <= 0) return null
  // toFixed evita errores de coma flotante (0.4 * 10 = 4.000000000000001 -> ceil daría 5)
  return Math.ceil(Number((costo * 10).toFixed(6))) / 10
}

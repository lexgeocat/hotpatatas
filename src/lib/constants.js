/**
 * Insumo principal de los platos: el panel lo usa para estimar cuántos días alcanzan.
 * El descuento diario NO depende de este nombre: cada insumo define cuánto se gasta
 * por plato (consumo_por_plato) y el cierre del día lo calcula solo.
 */
export const INSUMO_PLATOS = 'Platos normales'

export function esInsumoPlatos(insumo) {
  return (
    String(insumo?.nombre ?? '')
      .trim()
      .toLowerCase() === INSUMO_PLATOS.toLowerCase()
  )
}

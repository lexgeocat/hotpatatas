/**
 * Insumo "de sistema": el cierre del día descuenta platos de este insumo.
 * El nombre debe coincidir con el usado en supabase/schema.sql (registrar_cierre).
 */
export const INSUMO_PLATOS = 'Platos desechables'

export function esInsumoPlatos(insumo) {
  return (
    String(insumo?.nombre ?? '')
      .trim()
      .toLowerCase() === INSUMO_PLATOS.toLowerCase()
  )
}

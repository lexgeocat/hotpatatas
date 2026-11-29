import { supabase } from './supabase'
import { sumarDias } from './periodos'

function verificar(respuesta) {
  const { error, status, data } = respuesta
  if (error) {
    error.status = status
    throw error
  }
  return data ?? []
}

/**
 * Carga ventas, compras, fondos y ajustes de inventario entre dos fechas (inclusive).
 * Lo usan el panel del dueño y la exportación a PDF.
 */
export async function cargarPeriodo({ desde, hasta }) {
  if (!supabase) throw new Error('Supabase no está configurado')

  // movimientos_inventario.fecha es timestamptz: se acota con el huso de Bolivia (UTC-4).
  const inicioTs = `${desde}T00:00:00-04:00`
  const finTs = `${sumarDias(hasta, 1)}T00:00:00-04:00`

  const [rVentas, rCompras, rFondos, rAjustes] = await Promise.all([
    supabase
      .from('ventas_diarias')
      .select('*')
      .gte('fecha', desde)
      .lte('fecha', hasta)
      .order('fecha', { ascending: true })
      .limit(2000),
    supabase
      .from('compras')
      .select('id, fecha, unidades, costo_total, insumo_id, insumos(nombre, unidad, costo_unitario)')
      .gte('fecha', desde)
      .lte('fecha', hasta)
      .order('fecha', { ascending: true })
      .order('id', { ascending: true })
      .limit(2000),
    supabase
      .from('fondos')
      .select('*')
      .gte('fecha', desde)
      .lte('fecha', hasta)
      .order('fecha', { ascending: true })
      .order('id', { ascending: true })
      .limit(2000),
    supabase
      .from('movimientos_inventario')
      .select('id, fecha, cantidad, insumo_id, insumos(nombre, unidad, costo_unitario)')
      .eq('tipo', 'ajuste')
      .gte('fecha', inicioTs)
      .lt('fecha', finTs)
      .order('fecha', { ascending: true })
      .limit(2000),
  ])

  return {
    ventas: verificar(rVentas),
    compras: verificar(rCompras),
    fondos: verificar(rFondos),
    ajustes: verificar(rAjustes),
  }
}

/** Totales históricos (vista resumen_general). */
export async function cargarResumenGeneral() {
  if (!supabase) throw new Error('Supabase no está configurado')
  const respuesta = await supabase.from('resumen_general').select('*').maybeSingle()
  if (respuesta.error) {
    respuesta.error.status = respuesta.status
    throw respuesta.error
  }
  const d = respuesta.data
  if (!d) return null
  return {
    totalFondos: Number(d.total_fondos ?? 0),
    totalCompras: Number(d.total_compras ?? 0),
    reservaAcumulada: Number(d.reserva_acumulada ?? 0),
    diferenciaAcumulada: Number(d.diferencia_acumulada ?? 0),
    saldoDisponible: Number(d.saldo_disponible ?? 0),
  }
}

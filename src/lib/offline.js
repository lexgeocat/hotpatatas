import { supabase } from './supabase'
import { dbLocal } from './db-offline'

export const ETIQUETAS_TIPO = {
  compra: 'Compra',
  fondo: 'Fondo',
  cierre: 'Cierre del día',
  ajuste: 'Ajuste de stock',
}

function esErrorDeRed(error) {
  if (!error) return false
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  if (error instanceof TypeError) return true
  const mensaje = String(error.message ?? error)
  return /failed to fetch|network|fetch failed|load failed|timeout|internet/i.test(mensaje)
}

/** Envía un registro a Supabase según su tipo. Lanza error si falla. */
async function enviar(tipo, payload) {
  if (!supabase) throw new Error('Supabase no está configurado')

  if (tipo === 'compra') {
    const { error } = await supabase.from('compras').insert(payload)
    if (error) throw error
    return
  }

  if (tipo === 'fondo') {
    const { error } = await supabase.from('fondos').insert(payload)
    if (error) throw error
    return
  }

  if (tipo === 'cierre') {
    const { error } = await supabase.rpc('registrar_cierre', payload)
    if (error) throw error
    return
  }

  if (tipo === 'ajuste') {
    const { error } = await supabase.rpc('ajustar_stock', payload)
    if (error) throw error
    return
  }

  throw new Error(`Tipo de registro desconocido: ${tipo}`)
}

/** Guarda un registro en la cola local para enviarlo cuando vuelva el internet. */
export async function encolar(tipo, payload) {
  return dbLocal.pendientes.add({
    tipo,
    payload,
    creado: new Date().toISOString(),
  })
}

/**
 * Intenta enviar el registro a Supabase. Si no hay internet (o falla la red),
 * lo guarda en la cola local en lugar de perderlo.
 */
export async function enviarOEncolar(tipo, payload) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    await encolar(tipo, payload)
    return { encolado: true }
  }

  try {
    await enviar(tipo, payload)
    return { encolado: false }
  } catch (error) {
    if (esErrorDeRed(error)) {
      await encolar(tipo, payload)
      return { encolado: true }
    }
    throw error
  }
}

/** Cantidad de registros esperando sincronización. */
export async function contarPendientes() {
  return dbLocal.pendientes.count()
}

/**
 * Recorre la cola de pendientes y la envía a Supabase en orden.
 * Si un registro falla por un error real (no de red), se detiene y lo deja
 * en la cola para no perder datos ni desordenar los movimientos de stock.
 */
export async function sincronizar() {
  if (!supabase) return { enviados: 0, pendientes: await contarPendientes(), error: null }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { enviados: 0, pendientes: await contarPendientes(), error: null }
  }

  const pendientes = await dbLocal.pendientes.orderBy('id').toArray()
  let enviados = 0

  for (const item of pendientes) {
    try {
      await enviar(item.tipo, item.payload)
      await dbLocal.pendientes.delete(item.id)
      enviados += 1
    } catch (error) {
      return {
        enviados,
        pendientes: await contarPendientes(),
        error: error?.message ?? 'No se pudieron sincronizar los registros',
      }
    }
  }

  return { enviados, pendientes: 0, error: null }
}

export async function guardarCache(clave, valor) {
  return dbLocal.cache.put({ clave, valor, actualizado: Date.now() })
}

export async function leerCache(clave) {
  const fila = await dbLocal.cache.get(clave)
  return fila?.valor ?? null
}

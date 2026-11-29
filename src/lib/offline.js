import { supabase } from './supabase'
import { dbLocal } from './db-offline'
import { esErrorDeRed } from './errores'

export const ETIQUETAS_TIPO = {
  compra: 'Compra',
  fondo: 'Fondo',
  cierre: 'Cierre del día',
  ajuste: 'Ajuste de stock',
}

/** UUID para idempotencia: el mismo registro nunca se inserta dos veces. */
export function nuevoId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

/**
 * Envía un registro a Supabase según su tipo. Lanza error si falla.
 * - compra/fondo: upsert con client_id (ON CONFLICT DO NOTHING) => reintentos seguros.
 * - cierre/ajuste: RPC idempotentes (cierre trabaja por diferencia; ajuste fija un valor).
 */
async function enviar(tipo, payload) {
  if (!supabase) throw new Error('Supabase no está configurado')

  let respuesta
  switch (tipo) {
    case 'compra':
      respuesta = await supabase
        .from('compras')
        .upsert(payload, { onConflict: 'client_id', ignoreDuplicates: true })
      break
    case 'fondo':
      respuesta = await supabase
        .from('fondos')
        .upsert(payload, { onConflict: 'client_id', ignoreDuplicates: true })
      break
    case 'cierre':
      respuesta = await supabase.rpc('registrar_cierre', payload)
      break
    case 'ajuste':
      respuesta = await supabase.rpc('ajustar_stock', payload)
      break
    default:
      throw new Error(`Tipo de registro desconocido: ${tipo}`)
  }

  const { error, status } = respuesta
  if (error) {
    error.status = status
    throw error
  }
}

/** Guarda un registro en la cola local para enviarlo cuando vuelva el internet. */
export async function encolar(tipo, payload) {
  try {
    return await dbLocal.pendientes.add({
      tipo,
      payload,
      creado: new Date().toISOString(),
      intentos: 0,
      ultimoError: null,
    })
  } catch (error) {
    throw new Error(
      'No se pudo guardar el registro en el celular. Libera espacio o desactiva el modo privado.',
      { cause: error }
    )
  }
}

/** Cantidad de registros esperando sincronización. */
export async function contarPendientes() {
  return dbLocal.pendientes.count()
}

export async function listarPendientes() {
  return dbLocal.pendientes.orderBy('id').toArray()
}

export async function descartarPendiente(id) {
  return dbLocal.pendientes.delete(id)
}

/**
 * Intenta enviar el registro a Supabase. Si no hay internet (o falla la red),
 * lo guarda en la cola local en lugar de perderlo. Si ya hay cola, primero la
 * vacía para respetar el orden (ajustes y cierres dependen del orden).
 */
export async function enviarOEncolar(tipo, payloadOriginal) {
  const payload =
    tipo === 'compra' || tipo === 'fondo'
      ? { ...payloadOriginal, client_id: payloadOriginal.client_id ?? nuevoId() }
      : payloadOriginal

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    await encolar(tipo, payload)
    return { encolado: true }
  }

  if ((await contarPendientes()) > 0) {
    const resultado = await sincronizar()
    if (resultado.pendientes > 0) {
      await encolar(tipo, payload)
      return { encolado: true }
    }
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

async function procesarCola() {
  const resultado = async (extra = {}) => ({
    enviados: 0,
    pendientes: await contarPendientes(),
    error: null,
    red: false,
    ...extra,
  })

  if (!supabase) return resultado()
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return resultado()

  const items = await listarPendientes()
  let enviados = 0

  for (const item of items) {
    try {
      await enviar(item.tipo, item.payload)
      await dbLocal.pendientes.delete(item.id)
      enviados += 1
    } catch (error) {
      const red = esErrorDeRed(error)
      if (!red) {
        // Error real: se marca para que el usuario lo vea y decida (reintentar o descartar).
        await dbLocal.pendientes.update(item.id, {
          intentos: (item.intentos ?? 0) + 1,
          ultimoError: error?.message ?? 'Error desconocido',
          ultimoIntento: new Date().toISOString(),
        })
      }
      return resultado({
        enviados,
        error: error?.message ?? 'No se pudieron sincronizar los registros',
        red,
      })
    }
  }

  return resultado({ enviados, pendientes: 0 })
}

let enCurso = null

/**
 * Recorre la cola en orden. Se detiene en el primer fallo para no desordenar
 * los movimientos de stock. Una sola sincronización a la vez: en la misma
 * pestaña (promesa compartida) y entre pestañas (Web Locks API).
 */
export function sincronizar() {
  if (enCurso) return enCurso

  const ejecutar = () =>
    typeof navigator !== 'undefined' && navigator.locks?.request
      ? navigator.locks.request('foxpatata-sync', procesarCola)
      : procesarCola()

  enCurso = ejecutar().finally(() => {
    enCurso = null
  })
  return enCurso
}

export async function guardarCache(clave, valor) {
  try {
    await dbLocal.cache.put({ clave, valor, actualizado: Date.now() })
  } catch {
    // La caché es un extra: si falla (modo privado, sin espacio) no debe romper la app.
  }
}

export async function leerCache(clave) {
  try {
    const fila = await dbLocal.cache.get(clave)
    return fila?.valor ?? null
  } catch {
    return null
  }
}

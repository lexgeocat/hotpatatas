import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { guardarCache, leerCache, enviarOEncolar } from '../lib/offline'
import { useOffline } from '../context/OfflineContext'

export function useInsumos() {
  const { syncVersion, refrescarPendientes } = useOffline()
  const [insumos, setInsumos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [desdeCache, setDesdeCache] = useState(false)

  const cargar = useCallback(async () => {
    if (!supabase) {
      setCargando(false)
      return
    }
    setError(null)
    try {
      const { data, error: errorConsulta } = await supabase
        .from('insumos')
        .select('*')
        .order('nombre', { ascending: true })

      if (errorConsulta) throw errorConsulta

      const lista = data ?? []
      setInsumos(lista)
      setDesdeCache(false)
      await guardarCache('insumos', lista)
    } catch (err) {
      const cache = await leerCache('insumos')
      if (cache) {
        setInsumos(cache)
        setDesdeCache(true)
      } else {
        setError(err.message)
      }
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar, syncVersion])

  async function guardarInsumo(datos) {
    if (!supabase) throw new Error('Supabase no está configurado')

    const payload = {
      nombre: datos.nombre.trim(),
      unidad: datos.unidad?.trim() || 'unidad',
      unidades_por_paquete: Number(datos.unidades_por_paquete) || 1,
      costo_unitario: Number(datos.costo_unitario) || 0,
      precio_reposicion: Number(datos.precio_reposicion) || 0,
      stock_actual: Number(datos.stock_actual) || 0,
      stock_minimo: Number(datos.stock_minimo) || 0,
    }

    const consulta = datos.id
      ? supabase.from('insumos').update(payload).eq('id', datos.id)
      : supabase.from('insumos').insert(payload)

    const { error: errorGuardado } = await consulta
    if (errorGuardado) throw errorGuardado
    await cargar()
  }

  async function ajustarStock(insumoId, stockNuevo) {
    const insumo = insumos.find((i) => i.id === insumoId)
    if (!insumo) throw new Error('Insumo no encontrado')

    const cantidad = Number(stockNuevo)
    if (!Number.isFinite(cantidad) || cantidad < 0) {
      throw new Error('El stock debe ser un número mayor o igual a 0')
    }

    const resultado = await enviarOEncolar('ajuste', {
      p_insumo_id: insumoId,
      p_stock_nuevo: cantidad,
    })

    // Actualización optimista (también cubre el caso offline)
    const actualizados = insumos.map((i) =>
      i.id === insumoId ? { ...i, stock_actual: cantidad } : i
    )
    setInsumos(actualizados)
    await guardarCache('insumos', actualizados)

    if (resultado.encolado) refrescarPendientes()

    return resultado
  }

  async function eliminarInsumo(id) {
    if (!supabase) throw new Error('Supabase no está configurado')
    const { error: errorBorrado } = await supabase.from('insumos').delete().eq('id', id)
    if (errorBorrado) {
      if (errorBorrado.code === '23503') {
        throw new Error('No se puede borrar: el insumo tiene compras o movimientos asociados.')
      }
      throw errorBorrado
    }
    await cargar()
  }

  return {
    insumos,
    cargando,
    error,
    desdeCache,
    recargar: cargar,
    guardarInsumo,
    ajustarStock,
    eliminarInsumo,
  }
}

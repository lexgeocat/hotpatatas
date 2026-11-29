import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { guardarCache, leerCache, enviarOEncolar } from '../lib/offline'
import { esErrorDeRed, mensajeError } from '../lib/errores'
import { esInsumoPlatos } from '../lib/constants'
import { useOffline } from '../context/OfflineContext'

const noNegativo = (valor) => {
  const n = Number(valor)
  return Number.isFinite(n) && n > 0 ? n : 0
}

export function useInsumos() {
  const { syncVersion, refrescarPendientes } = useOffline()
  const [insumos, setInsumos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [desdeCache, setDesdeCache] = useState(false)
  const peticion = useRef(0)

  const cargar = useCallback(async () => {
    if (!supabase) {
      setCargando(false)
      return
    }
    const id = ++peticion.current // descarta respuestas viejas / componente desmontado
    setError(null)
    try {
      const {
        data,
        error: errorConsulta,
        status,
      } = await supabase.from('insumos').select('*').order('nombre', { ascending: true })

      if (errorConsulta) {
        errorConsulta.status = status
        throw errorConsulta
      }
      if (id !== peticion.current) return

      const lista = data ?? []
      setInsumos(lista)
      setDesdeCache(false)
      guardarCache('insumos', lista)
    } catch (err) {
      if (id !== peticion.current) return
      // Solo un fallo de red justifica mostrar datos guardados; un error real se informa.
      if (esErrorDeRed(err)) {
        const cache = await leerCache('insumos')
        if (id !== peticion.current) return
        if (cache) {
          setInsumos(cache)
          setDesdeCache(true)
        } else {
          setError(mensajeError(err))
        }
      } else {
        setError(mensajeError(err))
      }
    } finally {
      if (id === peticion.current) setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
    return () => {
      peticion.current += 1
    }
  }, [cargar, syncVersion])

  async function guardarInsumo(datos) {
    if (!supabase) throw new Error('Supabase no está configurado')

    const nombre = String(datos.nombre ?? '').trim()
    if (!nombre) throw new Error('El nombre es obligatorio.')

    // NO se envía stock_actual al editar: otro dispositivo pudo mover el stock
    // mientras el formulario estaba abierto y se pisaría con un valor viejo.
    // El stock cambia solo por compras, cierres y ajustes.
    const base = {
      nombre,
      unidad: datos.unidad?.trim() || 'unidad',
      unidades_por_paquete: Math.max(1, Math.round(Number(datos.unidades_por_paquete)) || 1),
      precio_reposicion: noNegativo(datos.precio_reposicion),
      stock_minimo: noNegativo(datos.stock_minimo),
    }
    // costo_unitario solo se envía si viene definido: al editar sin tocar el costo se omite,
    // así no se pisa el costo promedio que una compra reciente pudo recalcular.
    if (datos.costo_unitario !== undefined) base.costo_unitario = noNegativo(datos.costo_unitario)

    if (datos.id) {
      const {
        data,
        error: errorGuardado,
        status,
      } = await supabase.from('insumos').update(base).eq('id', datos.id).select('id')
      if (errorGuardado) {
        errorGuardado.status = status
        throw new Error(mensajeError(errorGuardado, 'No se pudo guardar el insumo.'))
      }
      // RLS no devuelve error al filtrar: 0 filas = sin permiso o insumo inexistente.
      if (!data?.length) {
        throw new Error('No se pudo actualizar: no tienes permiso o el insumo ya no existe.')
      }
    } else {
      const { error: errorGuardado, status } = await supabase
        .from('insumos')
        .insert({ ...base, stock_actual: noNegativo(datos.stock_actual) })
      if (errorGuardado) {
        errorGuardado.status = status
        throw new Error(mensajeError(errorGuardado, 'No se pudo guardar el insumo.'))
      }
    }
    await cargar()
  }

  async function ajustarStock(insumoId, stockNuevo) {
    const insumo = insumos.find((i) => i.id === insumoId)
    if (!insumo) throw new Error('Insumo no encontrado')

    const cantidad = Number(stockNuevo)
    if (!Number.isFinite(cantidad) || cantidad < 0) {
      throw new Error('El stock debe ser un número mayor o igual a 0')
    }

    let resultado
    try {
      resultado = await enviarOEncolar('ajuste', {
        p_insumo_id: insumoId,
        p_stock_nuevo: cantidad,
      })
    } catch (err) {
      throw new Error(mensajeError(err, 'No se pudo ajustar el stock.'))
    }

    // Actualización optimista (también cubre el caso offline)
    const actualizados = insumos.map((i) =>
      i.id === insumoId ? { ...i, stock_actual: cantidad } : i
    )
    setInsumos(actualizados)
    guardarCache('insumos', actualizados)

    if (resultado.encolado) refrescarPendientes()

    return resultado
  }

  async function eliminarInsumo(id) {
    if (!supabase) throw new Error('Supabase no está configurado')

    const insumo = insumos.find((i) => i.id === id)
    if (esInsumoPlatos(insumo)) {
      throw new Error('"Platos desechables" es un insumo del sistema y no se puede borrar.')
    }

    const {
      data,
      error: errorBorrado,
      status,
    } = await supabase.from('insumos').delete().eq('id', id).select('id')

    if (errorBorrado) {
      errorBorrado.status = status
      if (errorBorrado.code === '23503') {
        throw new Error('No se puede borrar: el insumo tiene compras o movimientos asociados.')
      }
      throw new Error(mensajeError(errorBorrado, 'No se pudo eliminar el insumo.'))
    }
    if (!data?.length) {
      throw new Error('No se pudo borrar: no tienes permiso o el insumo ya no existe.')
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

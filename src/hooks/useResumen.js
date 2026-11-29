import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { mensajeError } from '../lib/errores'
import { useOffline } from '../context/OfflineContext'

const n = (valor) => Number(valor ?? 0)

/**
 * Totales históricos desde la vista `resumen_general` (calculados en el servidor,
 * sin los límites de filas que tenía el cálculo en el cliente).
 */
export function useResumen() {
  const { syncVersion } = useOffline()
  const [resumen, setResumen] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const peticion = useRef(0)

  const cargar = useCallback(async () => {
    if (!supabase) {
      setCargando(false)
      return
    }
    const id = ++peticion.current
    setError(null)
    try {
      const {
        data,
        error: errorConsulta,
        status,
      } = await supabase.from('resumen_general').select('*').maybeSingle()
      if (errorConsulta) {
        errorConsulta.status = status
        throw errorConsulta
      }
      if (id !== peticion.current) return
      setResumen(
        data
          ? {
              totalFondos: n(data.total_fondos),
              totalCompras: n(data.total_compras),
              totalVendido: n(data.total_vendido),
              reservaAcumulada: n(data.reserva_acumulada),
              costoAcumulado: n(data.costo_acumulado),
              diferenciaAcumulada: n(data.diferencia_acumulada),
              saldoDisponible: n(data.saldo_disponible),
            }
          : null
      )
    } catch (err) {
      if (id === peticion.current) setError(mensajeError(err))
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

  return { resumen, cargando, error, recargar: cargar }
}

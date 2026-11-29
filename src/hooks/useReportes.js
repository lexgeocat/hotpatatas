import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { mensajeError } from '../lib/errores'
import { useOffline } from '../context/OfflineContext'

const CONSULTAS = {
  diario: { vista: 'reporte_diario', columna: 'fecha', limite: 60 },
  semanal: { vista: 'reporte_semanal', columna: 'semana', limite: 16 },
  mensual: { vista: 'reporte_mensual', columna: 'mes', limite: 12 },
}

export function useReportes() {
  const { syncVersion } = useOffline()
  const [diario, setDiario] = useState([])
  const [semanal, setSemanal] = useState([])
  const [mensual, setMensual] = useState([])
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
      const [rDiario, rSemanal, rMensual] = await Promise.all(
        Object.values(CONSULTAS).map(({ vista, columna, limite }) =>
          supabase
            .from(vista)
            .select('*')
            .order(columna, { ascending: false })
            .limit(limite)
        )
      )

      for (const r of [rDiario, rSemanal, rMensual]) {
        if (r.error) {
          r.error.status = r.status
          throw r.error
        }
      }
      if (id !== peticion.current) return

      setDiario(rDiario.data ?? [])
      setSemanal(rSemanal.data ?? [])
      setMensual(rMensual.data ?? [])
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

  return { diario, semanal, mensual, cargando, error, recargar: cargar }
}

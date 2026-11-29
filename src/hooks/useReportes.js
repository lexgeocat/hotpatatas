import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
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

  const cargar = useCallback(async () => {
    if (!supabase) {
      setCargando(false)
      return
    }
    setCargando(true)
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

      if (rDiario.error) throw rDiario.error
      if (rSemanal.error) throw rSemanal.error
      if (rMensual.error) throw rMensual.error

      setDiario(rDiario.data ?? [])
      setSemanal(rSemanal.data ?? [])
      setMensual(rMensual.data ?? [])
    } catch (err) {
      setError(err.message)
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar, syncVersion])

  return { diario, semanal, mensual, cargando, error, recargar: cargar }
}

import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { mensajeError } from '../lib/errores'
import { useOffline } from '../context/OfflineContext'

/** Últimas acciones registradas (compras, fondos, cierres, ajustes) con su autor. */
export function useActividad(limite = 25) {
  const { syncVersion } = useOffline()
  const [eventos, setEventos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const peticion = useRef(0)

  useEffect(() => {
    if (!supabase) {
      setCargando(false)
      return
    }
    const id = ++peticion.current
    setError(null)

    supabase
      .from('actividad_reciente')
      .select('*')
      .order('momento', { ascending: false, nullsFirst: false })
      .limit(limite)
      .then(({ data, error: errorConsulta, status }) => {
        if (id !== peticion.current) return
        if (errorConsulta) {
          errorConsulta.status = status
          setError(mensajeError(errorConsulta))
        } else {
          setEventos(data ?? [])
        }
        setCargando(false)
      })
      .catch((err) => {
        if (id !== peticion.current) return
        setError(mensajeError(err))
        setCargando(false)
      })

    return () => {
      peticion.current += 1
    }
  }, [limite, syncVersion])

  return { eventos, cargando, error }
}

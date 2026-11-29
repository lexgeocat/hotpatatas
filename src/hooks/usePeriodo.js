import { useEffect, useRef, useState } from 'react'
import { cargarPeriodo } from '../lib/datosPeriodo'
import { mensajeError } from '../lib/errores'
import { useOffline } from '../context/OfflineContext'

/** Ventas, compras, fondos y ajustes entre dos fechas. Se recarga al sincronizar. */
export function usePeriodo({ desde, hasta }) {
  const { syncVersion } = useOffline()
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const peticion = useRef(0)

  useEffect(() => {
    const id = ++peticion.current
    setCargando(true)
    setError(null)

    cargarPeriodo({ desde, hasta })
      .then((resultado) => {
        if (id === peticion.current) setDatos(resultado)
      })
      .catch((err) => {
        if (id === peticion.current) setError(mensajeError(err))
      })
      .finally(() => {
        if (id === peticion.current) setCargando(false)
      })

    return () => {
      peticion.current += 1
    }
  }, [desde, hasta, syncVersion])

  return { datos, cargando, error }
}

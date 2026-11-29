import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { listarPendientes, sincronizar } from '../lib/offline'

const OfflineContext = createContext(null)

const REINTENTO_MS = 30_000

export function OfflineProvider({ children }) {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  )
  const [pendientes, setPendientes] = useState(0)
  const [conErrores, setConErrores] = useState(0)
  const [sincronizando, setSincronizando] = useState(false)
  const [ultimoAviso, setUltimoAviso] = useState(null)
  const [syncVersion, setSyncVersion] = useState(0)
  const conErroresRef = useRef(0)

  const refrescarPendientes = useCallback(async () => {
    try {
      const lista = await listarPendientes()
      const errores = lista.filter((item) => item.ultimoError).length
      conErroresRef.current = errores
      setPendientes(lista.length)
      setConErrores(errores)
    } catch {
      conErroresRef.current = 0
      setPendientes(0)
      setConErrores(0)
    }
  }, [])

  const sincronizarAhora = useCallback(async () => {
    setSincronizando(true)
    try {
      const resultado = await sincronizar()
      await refrescarPendientes()
      if (resultado.enviados > 0) {
        setSyncVersion((v) => v + 1)
        setUltimoAviso(
          `Se sincronizaron ${resultado.enviados} registro${resultado.enviados === 1 ? '' : 's'}.`
        )
      } else if (resultado.error && !resultado.red) {
        setUltimoAviso(`No se pudo sincronizar: ${resultado.error}`)
      }
      return resultado
    } finally {
      setSincronizando(false)
    }
  }, [refrescarPendientes])

  // Reintentos automáticos: no insisten si hay un registro con error real
  // (el usuario decide desde el panel de pendientes).
  const sincronizarAuto = useCallback(() => {
    if (conErroresRef.current > 0) return
    if (typeof navigator !== 'undefined' && !navigator.onLine) return
    sincronizarAhora()
  }, [sincronizarAhora])

  useEffect(() => {
    refrescarPendientes()

    const alVolverOnline = () => {
      setOnline(true)
      setUltimoAviso(null)
      sincronizarAhora()
    }
    const alQuedarOffline = () => setOnline(false)
    const alVolverVisible = () => {
      if (document.visibilityState === 'visible') sincronizarAuto()
    }

    window.addEventListener('online', alVolverOnline)
    window.addEventListener('offline', alQuedarOffline)
    document.addEventListener('visibilitychange', alVolverVisible)

    // Al abrir la app con internet, envía lo que haya quedado pendiente.
    // (La sincronización es exclusiva: StrictMode u otra pestaña no duplican envíos.)
    sincronizarAuto()

    return () => {
      window.removeEventListener('online', alVolverOnline)
      window.removeEventListener('offline', alQuedarOffline)
      document.removeEventListener('visibilitychange', alVolverVisible)
    }
  }, [refrescarPendientes, sincronizarAhora, sincronizarAuto])

  // Si "hay internet" pero el servidor falló, reintenta cada 30 s mientras haya cola.
  useEffect(() => {
    if (!online || pendientes === 0 || conErrores > 0) return
    const id = setInterval(sincronizarAuto, REINTENTO_MS)
    return () => clearInterval(id)
  }, [online, pendientes, conErrores, sincronizarAuto])

  useEffect(() => {
    if (!ultimoAviso) return
    const id = setTimeout(() => setUltimoAviso(null), 5000)
    return () => clearTimeout(id)
  }, [ultimoAviso])

  const valor = useMemo(
    () => ({
      online,
      pendientes,
      conErrores,
      sincronizando,
      sincronizarAhora,
      refrescarPendientes,
      syncVersion,
      ultimoAviso,
    }),
    [
      online,
      pendientes,
      conErrores,
      sincronizando,
      sincronizarAhora,
      refrescarPendientes,
      syncVersion,
      ultimoAviso,
    ]
  )

  return <OfflineContext.Provider value={valor}>{children}</OfflineContext.Provider>
}

export function useOffline() {
  const ctx = useContext(OfflineContext)
  if (!ctx) throw new Error('useOffline debe usarse dentro de OfflineProvider')
  return ctx
}

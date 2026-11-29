import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { contarPendientes, sincronizar } from '../lib/offline'

const OfflineContext = createContext(null)

export function OfflineProvider({ children }) {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  )
  const [pendientes, setPendientes] = useState(0)
  const [sincronizando, setSincronizando] = useState(false)
  const [ultimoAviso, setUltimoAviso] = useState(null)
  const [syncVersion, setSyncVersion] = useState(0)

  const refrescarPendientes = useCallback(async () => {
    try {
      setPendientes(await contarPendientes())
    } catch {
      setPendientes(0)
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
      } else if (resultado.error) {
        setUltimoAviso(`No se pudo sincronizar: ${resultado.error}`)
      }
      return resultado
    } finally {
      setSincronizando(false)
    }
  }, [refrescarPendientes])

  useEffect(() => {
    refrescarPendientes()

    const alVolverOnline = async () => {
      setOnline(true)
      setUltimoAviso(null)
      await sincronizarAhora()
    }
    const alQuedarOffline = () => setOnline(false)

    window.addEventListener('online', alVolverOnline)
    window.addEventListener('offline', alQuedarOffline)

    // Al abrir la app con internet, envía lo que haya quedado pendiente
    let cancelado = false
    ;(async () => {
      const enEspera = await contarPendientes()
      if (!cancelado && enEspera > 0 && navigator.onLine) await sincronizarAhora()
    })()

    return () => {
      cancelado = true
      window.removeEventListener('online', alVolverOnline)
      window.removeEventListener('offline', alQuedarOffline)
    }
  }, [refrescarPendientes, sincronizarAhora])

  useEffect(() => {
    if (!ultimoAviso) return
    const id = setTimeout(() => setUltimoAviso(null), 5000)
    return () => clearTimeout(id)
  }, [ultimoAviso])

  return (
    <OfflineContext.Provider
      value={{
        online,
        pendientes,
        sincronizando,
        sincronizarAhora,
        refrescarPendientes,
        syncVersion,
        ultimoAviso,
      }}
    >
      {children}
    </OfflineContext.Provider>
  )
}

export function useOffline() {
  const ctx = useContext(OfflineContext)
  if (!ctx) throw new Error('useOffline debe usarse dentro de OfflineProvider')
  return ctx
}

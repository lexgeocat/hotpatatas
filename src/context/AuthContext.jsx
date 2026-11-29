import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase, supabaseConfigurado } from '../lib/supabase'
import { esErrorDeRed } from '../lib/errores'
import {
  biometriaActiva,
  borrarRefreshToken,
  desactivarBiometria,
  guardarRefreshToken,
  marcarDesbloqueado,
  sesionGuardada,
  verificarBiometria,
} from '../lib/biometria'

const AuthContext = createContext(null)

const PERFIL_KEY = 'foxpatata:perfil'

// El perfil se guarda localmente para mostrar el nombre también sin conexión.
function leerPerfilGuardado(id) {
  try {
    const guardado = JSON.parse(localStorage.getItem(PERFIL_KEY) ?? 'null')
    return guardado?.id === id ? guardado : null
  } catch {
    return null
  }
}

function guardarPerfil(perfil) {
  try {
    localStorage.setItem(PERFIL_KEY, JSON.stringify(perfil))
  } catch {
    /* almacenamiento no disponible */
  }
}

function limpiarPerfil() {
  try {
    localStorage.removeItem(PERFIL_KEY)
  } catch {
    /* almacenamiento no disponible */
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    if (!supabaseConfigurado || !supabase) {
      setCargando(false)
      return
    }

    let activo = true

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!activo) return
        setSession(data.session ?? null)
      })
      .catch(() => { })
      .finally(() => {
        if (activo) setCargando(false)
      })

    // Importante: este callback solo actualiza estado (no hace llamadas a Supabase dentro).
    const { data: suscripcion } = supabase.auth.onAuthStateChange((_evento, nuevaSesion) => {
      setSession(nuevaSesion ?? null)
      if (!nuevaSesion) {
        setPerfil(null)
        limpiarPerfil()
      }
    })

    return () => {
      activo = false
      suscripcion.subscription.unsubscribe()
    }
  }, [])

  const userId = session?.user?.id ?? null
  const userEmail = session?.user?.email ?? null

  useEffect(() => {
    if (!userId || !supabase) {
      setPerfil(null)
      return
    }

    let activo = true
    const respaldo = {
      id: userId,
      nombre: userEmail?.split('@')[0] ?? 'Usuario',
    }

    const guardado = leerPerfilGuardado(userId)
    if (guardado) setPerfil(guardado)

    async function cargarPerfil() {
      try {
        const { data, error } = await supabase
          .from('perfiles')
          .select('id, nombre')
          .eq('id', userId)
          .maybeSingle()
        if (error) throw error
        if (!activo) return
        if (data) {
          setPerfil(data)
          guardarPerfil(data)
        } else {
          setPerfil(respaldo)
        }
      } catch {
        if (activo) setPerfil((previo) => previo ?? respaldo)
      }
    }

    cargarPerfil()
    return () => {
      activo = false
    }
  }, [userId, userEmail])

  const iniciarSesion = useCallback(async (email, password) => {
    if (!supabase) throw new Error('Supabase no está configurado')
    marcarDesbloqueado() // entrar con contraseña ya es una verificación: no pedir huella otra vez
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    // Si entra otra cuenta distinta a la de la huella guardada, se descarta esa huella.
    if (!biometriaActiva(data.user?.id)) desactivarBiometria()
  }, [])

  /** Entra desde el login con huella/rostro usando la sesión guardada al tocar "Salir". */
  const iniciarConBiometria = useCallback(async () => {
    if (!supabase) throw new Error('Supabase no está configurado')
    const guardado = sesionGuardada()
    if (!guardado) throw new Error('No hay sesión guardada. Entra con tu correo y contraseña.')

    const ok = await verificarBiometria()
    if (!ok) throw new Error('No se pudo verificar tu huella o rostro.')

    marcarDesbloqueado()
    const { data, error } = await supabase.auth.refreshSession({
      refresh_token: guardado.refreshToken,
    })
    if (error || !data?.session) {
      if (error && esErrorDeRed(error)) {
        throw new Error('Sin conexión con el servidor. Revisa tu internet e inténtalo de nuevo.')
      }
      borrarRefreshToken()
      throw new Error('La sesión guardada venció. Entra con tu correo y contraseña.')
    }
    borrarRefreshToken() // el token ya se usó; se guardará uno nuevo al volver a tocar "Salir"
  }, [])

  /** "Salir" con huella activa: guarda la sesión, la quita de este celular y deja el login con huella. */
  const salirConBiometria = useCallback(async () => {
    if (!supabase) return
    const { data } = await supabase.auth.getSession()
    guardarRefreshToken(data.session?.refresh_token)
    limpiarPerfil()
    // scope 'local': cierra solo en este celular y NO invalida el token guardado.
    await supabase.auth.signOut({ scope: 'local' }).catch(() => { })
  }, [])

  /** Cierre real: borra también la huella. */
  const cerrarSesion = useCallback(async () => {
    limpiarPerfil()
    desactivarBiometria()
    if (!supabase) return
    try {
      await supabase.auth.signOut()
    } catch {
      // Sin conexión: igual se descarta la sesión local.
      await supabase.auth.signOut({ scope: 'local' }).catch(() => { })
    }
  }, [])

  const valor = useMemo(
    () => ({
      session,
      usuario: session?.user ?? null,
      perfil,
      cargando,
      iniciarSesion,
      iniciarConBiometria,
      salirConBiometria,
      cerrarSesion,
    }),
    [session, perfil, cargando, iniciarSesion, iniciarConBiometria, salirConBiometria, cerrarSesion]
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}
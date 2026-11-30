import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase, supabaseConfigurado } from '../lib/supabase'
import { biometriaActiva, desactivarBiometria, marcarDesbloqueado } from '../lib/biometria'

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

  // Depende del id, no del objeto session: la renovación del token (cada hora)
  // crea una sesión nueva y antes provocaba recargar el perfil sin necesidad.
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
    // Antes de pedir la sesión: entrar con contraseña ya es una verificación.
    // Así el bloqueo nunca aparece justo después de iniciar sesión.
    marcarDesbloqueado()
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    // Si entra otra cuenta distinta a la de la huella guardada, se descarta esa huella.
    if (!biometriaActiva(data.user?.id)) desactivarBiometria()
  }, [])

  /** Cierre real de sesión (también borra la huella de este celular). */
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
      cerrarSesion,
    }),
    [session, perfil, cargando, iniciarSesion, cerrarSesion]
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}
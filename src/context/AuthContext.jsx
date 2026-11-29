import { createContext, useContext, useEffect, useState } from 'react'
import { supabase, supabaseConfigurado } from '../lib/supabase'

const AuthContext = createContext(null)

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

    supabase.auth.getSession().then(({ data }) => {
      if (!activo) return
      setSession(data.session ?? null)
      setCargando(false)
    })

    const { data: suscripcion } = supabase.auth.onAuthStateChange((_evento, nuevaSesion) => {
      setSession(nuevaSesion ?? null)
      if (!nuevaSesion) setPerfil(null)
    })

    return () => {
      activo = false
      suscripcion.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!session?.user || !supabase) {
      setPerfil(null)
      return
    }

    let activo = true
    const usuario = session.user

    async function cargarPerfil() {
      const { data } = await supabase
        .from('perfiles')
        .select('id, nombre, rol')
        .eq('id', usuario.id)
        .maybeSingle()

      if (!activo) return
      setPerfil(
        data ?? {
          id: usuario.id,
          nombre: usuario.email?.split('@')[0] ?? 'Usuario',
          rol: 'supervisor',
        }
      )
    }

    cargarPerfil()
    return () => {
      activo = false
    }
  }, [session])

  async function iniciarSesion(email, password) {
    if (!supabase) throw new Error('Supabase no está configurado')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }

  async function cerrarSesion() {
    if (!supabase) return
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        usuario: session?.user ?? null,
        perfil,
        esDueno: perfil?.rol === 'dueno',
        cargando,
        iniciarSesion,
        cerrarSesion,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}

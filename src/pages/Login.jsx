import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { sesionGuardada } from '../lib/biometria'
import { supabaseConfigurado } from '../lib/supabase'
import Icono from '../components/Iconos'

export default function Login() {
  const { session, iniciarSesion, iniciarConBiometria } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [verClave, setVerClave] = useState(false)
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [bioLista] = useState(() => Boolean(sesionGuardada()))
  const [bioCargando, setBioCargando] = useState(false)
  const intentoAuto = useRef(false)

  async function entrarConHuella() {
    if (bioCargando) return
    setError(null)
    setBioCargando(true)
    try {
      await iniciarConBiometria()
      navigate('/', { replace: true })
    } catch (err) {
      setError(err?.message || 'No se pudo entrar con huella.')
    } finally {
      setBioCargando(false)
    }
  }

  // Si hay huella guardada, la pide sola al abrir el login.
  useEffect(() => {
    if (!bioLista || intentoAuto.current) return
    intentoAuto.current = true
    entrarConHuella()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (session) return <Navigate to="/" replace />

  async function enviar(evento) {
    evento.preventDefault()
    setError(null)
    setEnviando(true)
    try {
      await iniciarSesion(email.trim(), password)
      navigate('/', { replace: true })
    } catch (err) {
      const mensaje = err?.message ?? ''
      if (/invalid login credentials/i.test(mensaje)) {
        setError('Correo o contraseña incorrectos.')
      } else if (/email not confirmed/i.test(mensaje)) {
        setError('El correo todavía no está confirmado. Confírmalo en Supabase.')
      } else {
        setError(mensaje || 'No se pudo iniciar sesión.')
      }
    } finally {
      setEnviando(false)
    }
  }

  if (!supabaseConfigurado) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-5 py-10">
        <div className="mb-6 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-500 text-3xl shadow-lg">
            🍗
          </span>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">Foxpatata</h1>
          <p className="text-sm text-slate-500">Falta conectar la base de datos</p>
        </div>

        <div className="card space-y-3 text-sm text-slate-600">
          <p className="font-semibold text-slate-800">Configura Supabase para empezar:</p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              Ejecuta <code className="rounded bg-slate-100 px-1">supabase/schema.sql</code> en el
              SQL Editor de tu proyecto Supabase.
            </li>
            <li>
              Copia <code className="rounded bg-slate-100 px-1">.env.example</code> a{' '}
              <code className="rounded bg-slate-100 px-1">.env</code> y completa{' '}
              <code className="rounded bg-slate-100 px-1">VITE_SUPABASE_URL</code> y{' '}
              <code className="rounded bg-slate-100 px-1">VITE_SUPABASE_ANON_KEY</code>.
            </li>
            <li>Reinicia el servidor con `npm run dev`.</li>
          </ol>
          <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-800">
            En Vercel agrega las mismas variables en <strong>Environment Variables</strong>.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center bg-gradient-to-b from-brand-100 via-brand-50 to-white px-5 py-10">
      <div className="mb-8 text-center">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-brand-500 text-4xl shadow-lg shadow-brand-200">
          🍗
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900">Foxpatata</h1>
        <p className="mt-1 text-sm text-slate-600">
          Inventario, compras y cierres del restaurante
        </p>
      </div>

      {bioLista && (
        <div className="mb-4 space-y-3">
          <button
            type="button"
            className="btn-primary py-4"
            onClick={entrarConHuella}
            disabled={bioCargando}
          >
            <Icono nombre="huella" className="h-6 w-6" />
            {bioCargando ? 'Verificando…' : 'Entrar con huella'}
          </button>
          <p className="text-center text-xs text-slate-500">o entra con tu correo y contraseña</p>
        </div>
      )}

      <form onSubmit={enviar} className="card space-y-4">
        <div>
          <label className="label" htmlFor="login-email">
            Correo electrónico
          </label>
          <input
            id="login-email"
            className="input"
            type="email"
            inputMode="email"
            autoComplete="username"
            placeholder="correo@foxpatata.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div>
          <label className="label" htmlFor="login-password">
            Contraseña
          </label>
          <div className="relative">
            <input
              id="login-password"
              className="input pr-16"
              type={verClave ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setVerClave((v) => !v)}
              className="absolute inset-y-0 right-3 text-xs font-semibold text-brand-600"
            >
              {verClave ? 'Ocultar' : 'Ver'}
            </button>
          </div>
        </div>

        {error && (
          <p className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
            <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        <button type="submit" className="btn-primary" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>

        <p className="text-center text-xs text-slate-500">
          ¿No tienes cuenta? Pide que te creen un usuario.
        </p>
      </form>
    </div>
  )
}
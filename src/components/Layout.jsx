import { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useOffline } from '../context/OfflineContext'
import {
  activarBiometria,
  biometriaActiva,
  biometriaDisponible,
  desactivarBiometria,
} from '../lib/biometria'
import { useBloqueo } from './BloqueoBiometrico'
import Navbar from './Navbar'
import Icono from './Iconos'
import ErrorBoundary from './ErrorBoundary'
import PendientesModal from './PendientesModal'

export default function Layout() {
  const { perfil, usuario, cerrarSesion } = useAuth()
  const { bloquear } = useBloqueo()
  const { online, pendientes, conErrores, sincronizando, sincronizarAhora, ultimoAviso } =
    useOffline()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [verPendientes, setVerPendientes] = useState(false)
  const [bioDisponible, setBioDisponible] = useState(false)
  const [bioActiva, setBioActiva] = useState(() => biometriaActiva(usuario?.id))

  useEffect(() => {
    biometriaDisponible().then(setBioDisponible)
  }, [])

  async function alternarBiometria() {
    if (bioActiva) {
      desactivarBiometria()
      setBioActiva(false)
      return
    }
    try {
      await activarBiometria({ userId: usuario.id, nombre: perfil?.nombre ?? 'Usuario' })
      setBioActiva(true)
    } catch {
      window.alert('No se pudo activar. Revisa que el celular tenga huella o rostro configurado.')
    }
  }

  async function salir() {
    try {
      // Con huella activa, "Salir" bloquea la app: la sesión queda guardada y se entra con huella.
      if (bioActiva) {
        bloquear()
        return
      }
      if (pendientes > 0) {
        const ok = window.confirm(
          `Tienes ${pendientes} registro(s) sin enviar. Si cierras sesión ahora se enviarán con la próxima cuenta que inicie sesión en este celular. ¿Cerrar sesión igual?`
        )
        if (!ok) return
      }
      await cerrarSesion()
      navigate('/login', { replace: true })
    } catch {
      window.location.assign('/login')
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <header className="pt-safe sticky top-0 z-20 border-b border-brand-100 bg-brand-50/90 backdrop-blur">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-lg shadow-sm">
              🍗
            </span>
            <div className="leading-tight">
              <p className="text-base font-bold text-slate-900">Foxpatata</p>
              <p className="text-xs text-slate-500">{perfil?.nombre ?? 'Cargando…'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {bioDisponible && (
              <button
                type="button"
                onClick={alternarBiometria}
                aria-pressed={bioActiva}
                aria-label={bioActiva ? 'Desactivar huella o rostro' : 'Activar huella o rostro'}
                className={`rounded-xl border p-2 ${bioActiva
                    ? 'border-brand-500 bg-brand-500 text-white'
                    : 'border-brand-200 bg-white text-slate-600'
                  }`}
              >
                <Icono nombre="huella" className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={salir}
              className="flex items-center gap-1.5 rounded-xl border border-brand-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600"
              aria-label="Cerrar sesión"
            >
              <Icono nombre="salir" className="h-4 w-4" />
              Salir
            </button>
          </div>
        </div>

        {!online && (
          <button
            type="button"
            onClick={() => setVerPendientes(true)}
            className="flex w-full items-center gap-2 bg-amber-100 px-4 py-2 text-left text-xs font-medium text-amber-900"
          >
            <Icono nombre="nube" className="h-4 w-4 shrink-0" />
            <span>Sin conexión. Los registros se guardan en el celular y se enviarán solos.</span>
            {pendientes > 0 && (
              <span className="ml-auto shrink-0 font-bold">{pendientes} pendiente(s)</span>
            )}
          </button>
        )}

        {online && conErrores > 0 && (
          <button
            type="button"
            onClick={() => setVerPendientes(true)}
            className="flex w-full items-center gap-2 bg-red-100 px-4 py-2 text-left text-xs font-medium text-red-900"
          >
            <Icono nombre="alerta" className="h-4 w-4 shrink-0" />
            <span>{conErrores} registro(s) no se pudieron enviar. Toca para revisarlos.</span>
          </button>
        )}

        {online && pendientes > 0 && conErrores === 0 && (
          <div className="flex w-full items-center gap-2 bg-sky-100 px-4 py-2 text-xs font-medium text-sky-900">
            <button
              type="button"
              onClick={sincronizarAhora}
              disabled={sincronizando}
              className="flex flex-1 items-center gap-2 text-left disabled:opacity-60"
            >
              <Icono
                nombre="sincronizar"
                className={`h-4 w-4 shrink-0 ${sincronizando ? 'animate-spin' : ''}`}
              />
              {sincronizando
                ? 'Sincronizando…'
                : `${pendientes} registro(s) pendiente(s) · Toca para sincronizar`}
            </button>
            <button
              type="button"
              onClick={() => setVerPendientes(true)}
              className="shrink-0 font-bold underline"
            >
              Ver
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 px-4 pb-28 pt-4">
        <ErrorBoundary clave={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>

      {ultimoAviso && (
        <div
          className="fixed inset-x-4 bottom-20 z-40 mx-auto max-w-lg"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start gap-2 rounded-xl bg-slate-900/95 px-4 py-3 text-sm text-white shadow-lg">
            <Icono nombre="check" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{ultimoAviso}</span>
          </div>
        </div>
      )}

      <Navbar />
      <PendientesModal abierto={verPendientes} onCerrar={() => setVerPendientes(false)} />
    </div>
  )
}
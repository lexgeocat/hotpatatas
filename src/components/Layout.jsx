import { Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useOffline } from '../context/OfflineContext'
import Navbar from './Navbar'
import Icono from './Iconos'

export default function Layout() {
  const { perfil, cerrarSesion } = useAuth()
  const { online, pendientes, sincronizando, sincronizarAhora, ultimoAviso } = useOffline()
  const navigate = useNavigate()

  const rolTexto =
    perfil?.rol === 'dueno' ? 'Dueño' : perfil?.rol === 'supervisor' ? 'Supervisor' : null
  const mostrarRol =
    rolTexto && rolTexto.toLowerCase() !== String(perfil?.nombre ?? '').toLowerCase()

  async function salir() {
    await cerrarSesion()
    navigate('/login', { replace: true })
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
              <p className="text-xs text-slate-500">
                {perfil?.nombre ?? 'Cargando…'}
                {mostrarRol ? ` · ${rolTexto}` : ''}
              </p>
            </div>
          </div>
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

        {!online && (
          <div className="flex items-center gap-2 bg-amber-100 px-4 py-2 text-xs font-medium text-amber-900">
            <Icono nombre="nube" className="h-4 w-4" />
            Sin conexión. Los registros se guardan en el celular y se enviarán solos.
            {pendientes > 0 && <span className="ml-auto font-bold">{pendientes} pendiente(s)</span>}
          </div>
        )}

        {online && pendientes > 0 && (
          <button
            type="button"
            onClick={sincronizarAhora}
            disabled={sincronizando}
            className="flex w-full items-center gap-2 bg-sky-100 px-4 py-2 text-xs font-medium text-sky-900 disabled:opacity-60"
          >
            <Icono
              nombre="sincronizar"
              className={`h-4 w-4 ${sincronizando ? 'animate-spin' : ''}`}
            />
            {sincronizando
              ? 'Sincronizando…'
              : `${pendientes} registro(s) pendiente(s) · Toca para sincronizar`}
          </button>
        )}
      </header>

      <main className="flex-1 px-4 pb-28 pt-4">
        <Outlet />
      </main>

      {ultimoAviso && (
        <div className="pb-safe fixed inset-x-4 bottom-20 z-40 mx-auto max-w-lg">
          <div className="flex items-start gap-2 rounded-xl bg-slate-900/95 px-4 py-3 text-sm text-white shadow-lg">
            <Icono nombre="check" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{ultimoAviso}</span>
          </div>
        </div>
      )}

      <Navbar />
    </div>
  )
}

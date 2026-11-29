import { useCallback, useEffect, useRef, useState } from 'react'
import { useOffline } from '../context/OfflineContext'
import { useResumen } from '../hooks/useResumen'
import { supabase } from '../lib/supabase'
import { enviarOEncolar, nuevoId } from '../lib/offline'
import { mensajeError } from '../lib/errores'
import { bs, fechaCorta, hoyISO } from '../lib/format'
import Card from '../components/Card'
import Icono from '../components/Iconos'

export default function Fondos() {
  const { syncVersion, pendientes, refrescarPendientes } = useOffline()
  const { resumen, recargar: recargarResumen } = useResumen()
  const [fondos, setFondos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [exito, setExito] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [form, setForm] = useState(() => ({ fecha: hoyISO(), monto: '', nota: '' }))
  const idEnvio = useRef(null) // idempotencia: un reintento no duplica el fondo

  const cargar = useCallback(async () => {
    if (!supabase) {
      setCargando(false)
      return
    }
    setError(null)
    try {
      const { data, error: errorConsulta, status } = await supabase
        .from('fondos')
        .select('*')
        .order('fecha', { ascending: false })
        .order('id', { ascending: false })
        .limit(60)
      if (errorConsulta) {
        errorConsulta.status = status
        throw errorConsulta
      }
      setFondos(data ?? [])
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar, syncVersion])

  function cambiar(campo, valor) {
    setForm((previo) => ({ ...previo, [campo]: valor }))
    setError(null)
    setExito(null)
  }

  async function enviar(evento) {
    evento.preventDefault()
    if (guardando) return
    setError(null)
    setExito(null)

    const monto = form.monto === '' ? NaN : Number(form.monto)
    if (!(monto > 0)) return setError('El monto debe ser mayor a 0.')
    if (!form.fecha) return setError('Selecciona la fecha.')
    if (form.fecha > hoyISO()) return setError('La fecha no puede ser futura.')

    setGuardando(true)
    try {
      idEnvio.current ??= nuevoId()
      const { encolado } = await enviarOEncolar('fondo', {
        client_id: idEnvio.current,
        fecha: form.fecha,
        monto,
        nota: form.nota.trim() || null,
      })
      idEnvio.current = null
      setExito(
        encolado
          ? 'Fondo guardado sin conexión. Se enviará al recuperar internet.'
          : 'Fondo registrado correctamente.'
      )
      if (encolado) refrescarPendientes()
      setForm({ fecha: form.fecha, monto: '', nota: '' })
      cargar()
      recargarResumen()
    } catch (err) {
      setError(mensajeError(err, 'No se pudo registrar el fondo.'))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Fondos</h1>
        <p className="text-sm text-slate-500">
          Registra el dinero que el dueño entrega para compras y reposiciones.
        </p>
      </div>

      <section className="rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 p-5 text-white shadow-lg shadow-emerald-100">
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-100">
          Total entregado
        </p>
        <p className="mt-1 text-3xl font-extrabold tracking-tight">
          {resumen ? bs(resumen.totalFondos) : '—'}
        </p>
        {resumen && (
          <div className="mt-3 space-y-1 border-t border-white/20 pt-3 text-sm text-emerald-50">
            <div className="flex items-center justify-between">
              <span>Compras registradas</span>
              <span className="font-semibold">− {bs(resumen.totalCompras)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Reserva acumulada</span>
              <span className="font-semibold">+ {bs(resumen.reservaAcumulada)}</span>
            </div>
            <div className="flex items-center justify-between text-base font-bold text-white">
              <span>Saldo disponible</span>
              <span>{bs(resumen.saldoDisponible)}</span>
            </div>
          </div>
        )}
      </section>

      {pendientes > 0 && (
        <p className="rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-800">
          Hay {pendientes} registro(s) en cola esperando conexión.
        </p>
      )}

      <form onSubmit={enviar} className="card space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="fondo-monto">
              Monto (Bs)
            </label>
            <input
              id="fondo-monto"
              className="input"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              placeholder="165.00"
              value={form.monto}
              onChange={(e) => cambiar('monto', e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="fondo-fecha">
              Fecha
            </label>
            <input
              id="fondo-fecha"
              className="input"
              type="date"
              max={hoyISO()}
              value={form.fecha}
              onChange={(e) => cambiar('fecha', e.target.value)}
              required
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="fondo-nota">
            Nota (opcional)
          </label>
          <input
            id="fondo-nota"
            className="input"
            placeholder="Entrega para compra de platos"
            value={form.nota}
            onChange={(e) => cambiar('nota', e.target.value)}
          />
        </div>

        {error && (
          <p className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
            <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}
        {exito && (
          <p className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            <Icono nombre="check" className="mt-0.5 h-4 w-4 shrink-0" />
            {exito}
          </p>
        )}

        <button type="submit" className="btn-primary" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Registrar fondo'}
        </button>
      </form>

      <Card titulo="Historial de fondos">
        {cargando ? (
          <p className="text-sm text-slate-500">Cargando…</p>
        ) : fondos.length === 0 ? (
          <p className="text-sm text-slate-500">Todavía no se registraron fondos.</p>
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {fondos.map((fondo) => (
                <li key={fondo.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">{fechaCorta(fondo.fecha)}</p>
                    {fondo.nota && <p className="truncate text-xs text-slate-500">{fondo.nota}</p>}
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-emerald-600">
                    +{bs(fondo.monto)}
                  </p>
                </li>
              ))}
            </ul>
            {fondos.length >= 60 && (
              <p className="mt-2 text-xs text-slate-500">Mostrando los últimos 60 registros.</p>
            )}
          </>
        )}
      </Card>
    </div>
  )
}

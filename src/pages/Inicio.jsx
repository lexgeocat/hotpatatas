import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useOffline } from '../context/OfflineContext'
import { useInsumos } from '../hooks/useInsumos'
import { useResumen } from '../hooks/useResumen'
import { supabase } from '../lib/supabase'
import { esInsumoPlatos } from '../lib/constants'
import { coberturaPlatos } from '../lib/analisis'
import { mensajeError } from '../lib/errores'
import { bs, fechaCorta, hoyISO, hoyTexto, num } from '../lib/format'
import Card, { StatCard } from '../components/Card'
import Icono from '../components/Iconos'

const dinero = (resumen, campo) => (resumen ? bs(resumen[campo]) : '—')

export default function Inicio() {
  const { perfil } = useAuth()
  const { syncVersion } = useOffline()
  const { insumos, desdeCache } = useInsumos()
  // Totales históricos desde el servidor (antes se sumaban los últimos 400 cierres
  // y 5.000 fondos en el cliente y se rotulaban como "todos").
  const { resumen, error: errorResumen } = useResumen()
  const [ventas, setVentas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!supabase) {
      setCargando(false)
      return
    }
    let activo = true

    async function cargar() {
      setError(null)
      try {
        const { data, error: errorConsulta, status } = await supabase
          .from('ventas_diarias')
          .select('*')
          .order('fecha', { ascending: false })
          .limit(14)
        if (errorConsulta) {
          errorConsulta.status = status
          throw errorConsulta
        }
        if (activo) setVentas(data ?? [])
      } catch (err) {
        if (activo) setError(mensajeError(err))
      } finally {
        if (activo) setCargando(false)
      }
    }

    cargar()
    return () => {
      activo = false
    }
  }, [syncVersion])

  const hoy = hoyISO()
  const cierreHoy = useMemo(
    () => ventas.find((v) => String(v.fecha).slice(0, 10) === hoy),
    [ventas, hoy]
  )

  const stockBajo = useMemo(
    () => insumos.filter((i) => Number(i.stock_actual) <= Number(i.stock_minimo ?? 0)),
    [insumos]
  )

  const ultimosCierres = ventas.slice(0, 5)

  // Cuántos días alcanzan los platos al ritmo real de ventas (últimos 14 días).
  const insumoPlatos = useMemo(() => insumos.find(esInsumoPlatos) ?? null, [insumos])
  const cobertura = useMemo(
    () =>
      insumoPlatos
        ? coberturaPlatos({ stock: insumoPlatos.stock_actual, ventas, hoy })
        : null,
    [insumoPlatos, ventas, hoy]
  )
  const diferenciaHoy = Number(cierreHoy?.reserva ?? 0) - Number(cierreHoy?.costo_real ?? 0)
  const mensajeError_ = error ?? errorResumen

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-brand-600">{hoyTexto()}</p>
        <h1 className="text-2xl font-bold text-slate-900">
          Hola, {perfil?.nombre?.split(' ')[0] ?? 'equipo'} 👋
        </h1>
        {desdeCache && (
          <p className="mt-1 flex items-center gap-1.5 text-xs text-amber-700">
            <Icono nombre="nube" className="h-3.5 w-3.5" />
            Mostrando inventario guardado en el celular (sin conexión).
          </p>
        )}
      </div>

      <section className="rounded-2xl bg-gradient-to-br from-brand-500 to-brand-600 p-5 text-white shadow-lg shadow-brand-200">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-100">Vendido hoy</p>
        {cargando ? (
          <p className="mt-2 h-9 w-40 animate-pulse rounded-lg bg-white/30" />
        ) : (
          <p className="mt-1 text-3xl font-extrabold tracking-tight">
            {bs(cierreHoy?.total_vendido ?? 0)}
          </p>
        )}
        <div className="mt-3 flex items-center gap-4 text-sm text-brand-50">
          <span>{num(cierreHoy?.platos_vendidos ?? 0)} platos</span>
          <span className="h-1 w-1 rounded-full bg-brand-200" />
          <span>Diferencia: {bs(diferenciaHoy)}</span>
        </div>

        {!cargando && !cierreHoy && (
          <Link
            to="/ventas"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-brand-700"
          >
            Registrar cierre de hoy
            <span aria-hidden>→</span>
          </Link>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <StatCard
          etiqueta="Reserva hoy"
          valor={bs(cierreHoy?.reserva ?? 0)}
          detalle="Para reponer platos"
          tono="azul"
          icono={<Icono nombre="cierre" className="h-5 w-5" />}
        />
        <StatCard
          etiqueta="Saldo disponible"
          valor={dinero(resumen, 'saldoDisponible')}
          detalle="Fondos + reserva − compras"
          tono={resumen && resumen.saldoDisponible < 0 ? 'rojo' : 'verde'}
          icono={<Icono nombre="fondos" className="h-5 w-5" />}
        />
        <StatCard
          etiqueta="Reserva acumulada"
          valor={dinero(resumen, 'reservaAcumulada')}
          detalle="Todos los cierres"
          tono="brand"
          icono={<Icono nombre="cierre" className="h-5 w-5" />}
        />
        <StatCard
          etiqueta="Diferencia acumulada"
          valor={dinero(resumen, 'diferenciaAcumulada')}
          detalle="Reserva − costo real"
          tono={!resumen || resumen.diferenciaAcumulada >= 0 ? 'verde' : 'rojo'}
          icono={<Icono nombre="reportes" className="h-5 w-5" />}
        />
      </div>

      {mensajeError_ && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{mensajeError_}</p>
      )}

      {cobertura && cobertura.diasRestantes < 5 && (
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
          <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">
            Los platos alcanzan para ~{Math.floor(cobertura.diasRestantes)} día(s) (quedan{' '}
            {num(insumoPlatos.stock_actual)}). Conviene comprar.
          </span>
          <Link to={`/compras?insumo=${insumoPlatos.id}`} className="shrink-0 font-bold underline">
            Comprar
          </Link>
        </div>
      )}

      <Card
        titulo="Stock bajo"
        accion={
          <Link to="/inventario" className="text-xs font-semibold text-brand-600">
            Ver inventario
          </Link>
        }
      >
        {stockBajo.length === 0 ? (
          <p className="text-sm text-slate-500">
            Todo en orden. Ningún insumo está por debajo del mínimo.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {stockBajo.slice(0, 5).map((insumo) => (
              <li key={insumo.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800">{insumo.nombre}</p>
                  <p className="text-xs text-slate-500">
                    Mínimo: {num(insumo.stock_minimo)} {insumo.unidad}
                  </p>
                </div>
                <span className="badge bg-red-100 text-red-700">
                  {num(insumo.stock_actual)} {insumo.unidad}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        titulo="Últimos cierres"
        accion={
          <Link to="/reportes" className="text-xs font-semibold text-brand-600">
            Ver reportes
          </Link>
        }
      >
        {ultimosCierres.length === 0 ? (
          <p className="text-sm text-slate-500">Aún no hay cierres registrados.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {ultimosCierres.map((cierre) => {
              const dif = Number(cierre.reserva) - Number(cierre.costo_real)
              return (
                <li
                  key={cierre.id ?? cierre.fecha}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-800">{fechaCorta(cierre.fecha)}</p>
                    <p className="text-xs text-slate-500">{num(cierre.platos_vendidos)} platos</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900">
                      {bs(cierre.total_vendido)}
                    </p>
                    <p className={`text-xs ${dif >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                      {dif >= 0 ? '+' : ''}
                      {bs(dif)}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </div>
  )
}

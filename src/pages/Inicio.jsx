import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useOffline } from '../context/OfflineContext'
import { useInsumos } from '../hooks/useInsumos'
import { supabase } from '../lib/supabase'
import { bs, fechaCorta, hoyISO, hoyTexto, num } from '../lib/format'
import Card, { StatCard } from '../components/Card'
import Icono from '../components/Iconos'

export default function Inicio() {
  const { perfil } = useAuth()
  const { syncVersion } = useOffline()
  const { insumos, desdeCache } = useInsumos()
  const [ventas, setVentas] = useState([])
  const [fondos, setFondos] = useState([])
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
        const [rVentas, rFondos] = await Promise.all([
          supabase
            .from('ventas_diarias')
            .select('*')
            .order('fecha', { ascending: false })
            .limit(400),
          supabase.from('fondos').select('monto').limit(5000),
        ])
        if (rVentas.error) throw rVentas.error
        if (rFondos.error) throw rFondos.error
        if (!activo) return
        setVentas(rVentas.data ?? [])
        setFondos(rFondos.data ?? [])
      } catch (err) {
        if (activo) setError(err.message)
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

  const resumen = useMemo(() => {
    const cierreHoy = ventas.find((v) => String(v.fecha).slice(0, 10) === hoy)
    const reservaAcumulada = ventas.reduce((acc, v) => acc + Number(v.reserva ?? 0), 0)
    const diferenciaAcumulada = ventas.reduce(
      (acc, v) => acc + (Number(v.reserva ?? 0) - Number(v.costo_real ?? 0)),
      0
    )
    const fondoDisponible = fondos.reduce((acc, f) => acc + Number(f.monto ?? 0), 0)
    return {
      cierreHoy,
      reservaAcumulada,
      diferenciaAcumulada,
      fondoDisponible,
    }
  }, [ventas, fondos, hoy])

  const stockBajo = useMemo(
    () =>
      insumos.filter((i) => Number(i.stock_actual) <= Number(i.stock_minimo ?? 0)),
    [insumos]
  )

  const ultimosCierres = ventas.slice(0, 5)

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-brand-600">
          {hoyTexto()}
        </p>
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
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-100">
          Vendido hoy
        </p>
        {cargando ? (
          <p className="mt-2 h-9 w-40 animate-pulse rounded-lg bg-white/30" />
        ) : (
          <p className="mt-1 text-3xl font-extrabold tracking-tight">
            {bs(resumen.cierreHoy?.total_vendido ?? 0)}
          </p>
        )}
        <div className="mt-3 flex items-center gap-4 text-sm text-brand-50">
          <span>{num(resumen.cierreHoy?.platos_vendidos ?? 0)} platos</span>
          <span className="h-1 w-1 rounded-full bg-brand-200" />
          <span>
            Diferencia: {bs(
              Number(resumen.cierreHoy?.reserva ?? 0) - Number(resumen.cierreHoy?.costo_real ?? 0)
            )}
          </span>
        </div>

        {!cargando && !resumen.cierreHoy && (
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
          valor={bs(resumen.cierreHoy?.reserva ?? 0)}
          detalle="Para reponer platos"
          tono="azul"
          icono={<Icono nombre="fondos" className="h-5 w-5" />}
        />
        <StatCard
          etiqueta="Fondo disponible"
          valor={bs(resumen.fondoDisponible)}
          detalle="Entregado por el dueño"
          tono="verde"
          icono={<Icono nombre="fondos" className="h-5 w-5" />}
        />
        <StatCard
          etiqueta="Reserva acumulada"
          valor={bs(resumen.reservaAcumulada)}
          detalle="Todos los cierres"
          tono="brand"
          icono={<Icono nombre="cierre" className="h-5 w-5" />}
        />
        <StatCard
          etiqueta="Diferencia acumulada"
          valor={bs(resumen.diferenciaAcumulada)}
          detalle="Reserva − costo real"
          tono={resumen.diferenciaAcumulada >= 0 ? 'verde' : 'rojo'}
          icono={<Icono nombre="reportes" className="h-5 w-5" />}
        />
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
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
            {ultimosCierres.map((cierre) => (
              <li key={cierre.id ?? cierre.fecha} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="text-sm font-medium text-slate-800">{fechaCorta(cierre.fecha)}</p>
                  <p className="text-xs text-slate-500">{num(cierre.platos_vendidos)} platos</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-900">{bs(cierre.total_vendido)}</p>
                  <p className="text-xs text-emerald-600">
                    +{bs(Number(cierre.reserva) - Number(cierre.costo_real))}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { useInsumos } from '../hooks/useInsumos'
import { useOffline } from '../context/OfflineContext'
import { supabase } from '../lib/supabase'
import { borrarCierre } from '../lib/edicion'
import { bs, fechaCorta, hoyISO, num } from '../lib/format'
import AccionesFila from '../components/AccionesFila'
import Aviso from '../components/Aviso'
import Card from '../components/Card'
import FormCierre from '../components/FormCierre'

export default function Ventas() {
  const { insumos, recargar: recargarInsumos } = useInsumos()
  const { syncVersion, pendientes } = useOffline()
  const [cierres, setCierres] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [fechaCierre, setFechaCierre] = useState(hoyISO)
  const formRef = useRef(null)

  const cargar = useCallback(async () => {
    if (!supabase) {
      setCargando(false)
      return
    }
    setError(null)
    try {
      const { data, error: errorConsulta } = await supabase
        .from('ventas_diarias')
        .select('*')
        .order('fecha', { ascending: false })
        .limit(30)
      if (errorConsulta) throw errorConsulta
      setCierres(data ?? [])
    } catch (err) {
      setError(err.message)
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar, syncVersion])

  function refrescar() {
    cargar()
    recargarInsumos()
  }

  // Editar = cargar ese día en el formulario (precarga platos y total).
  function editar(cierre) {
    setAviso(null)
    setFechaCierre(String(cierre.fecha).slice(0, 10))
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function borrar(cierre) {
    const ok = window.confirm(
      `¿Borrar el cierre del ${fechaCorta(cierre.fecha)} (${num(cierre.platos_vendidos)} platos, ${bs(cierre.total_vendido)})? Los ${num(cierre.platos_vendidos)} platos volverán al stock.`
    )
    if (!ok) return
    try {
      await borrarCierre(String(cierre.fecha).slice(0, 10))
      setAviso({ ok: true, texto: 'Cierre borrado. Los platos volvieron al stock.' })
      refrescar()
    } catch (err) {
      setAviso({ ok: false, texto: err.message })
    }
  }

  const totales = cierres.reduce(
    (acc, c) => ({
      platos: acc.platos + Number(c.platos_vendidos ?? 0),
      vendido: acc.vendido + Number(c.total_vendido ?? 0),
      reserva: acc.reserva + Number(c.reserva ?? 0),
      costo: acc.costo + Number(c.costo_real ?? 0),
    }),
    { platos: 0, vendido: 0, reserva: 0, costo: 0 }
  )

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Cierre del día</h1>
        <p className="text-sm text-slate-500">
          Anota cuántos platos se vendieron y cuánto se recaudó. El stock de platos y la reserva se
          calculan solos.
        </p>
      </div>

      {pendientes > 0 && (
        <p className="rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-800">
          Hay {pendientes} registro(s) en cola esperando conexión.
        </p>
      )}

      <div ref={formRef}>
        <FormCierre
          fecha={fechaCierre}
          onFecha={setFechaCierre}
          insumos={insumos}
          cierres={cierres}
          onGuardado={refrescar}
        />
      </div>

      <Aviso aviso={aviso} />

      <Card titulo="Últimos 30 cierres">
        {cargando ? (
          <p className="text-sm text-slate-500">Cargando…</p>
        ) : error ? (
          <p className="text-sm text-red-600">{error}</p>
        ) : cierres.length === 0 ? (
          <p className="text-sm text-slate-500">Todavía no hay cierres registrados.</p>
        ) : (
          <>
            <div className="-mx-4 overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-100">
                    <th className="th">Fecha</th>
                    <th className="th text-right">Platos</th>
                    <th className="th text-right">Vendido</th>
                    <th className="th text-right">Reserva</th>
                    <th className="th text-right">Diferencia</th>
                    <th className="th" />
                  </tr>
                </thead>
                <tbody>
                  {cierres.map((cierre) => {
                    const diferencia = Number(cierre.reserva) - Number(cierre.costo_real)
                    return (
                      <tr key={cierre.id ?? cierre.fecha} className="border-b border-slate-50">
                        <td className="td whitespace-nowrap">{fechaCorta(cierre.fecha)}</td>
                        <td className="td text-right">{num(cierre.platos_vendidos)}</td>
                        <td className="td text-right">{bs(cierre.total_vendido)}</td>
                        <td className="td text-right">{bs(cierre.reserva)}</td>
                        <td
                          className={`td text-right font-semibold ${diferencia >= 0 ? 'text-emerald-600' : 'text-red-600'
                            }`}
                        >
                          {bs(diferencia)}
                        </td>
                        <td className="td">
                          <AccionesFila
                            etiqueta={`cierre del ${fechaCorta(cierre.fecha)}`}
                            onEditar={() => editar(cierre)}
                            onBorrar={() => borrar(cierre)}
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-brand-50 font-semibold">
                    <td className="td">Total</td>
                    <td className="td text-right">{num(totales.platos)}</td>
                    <td className="td text-right">{bs(totales.vendido)}</td>
                    <td className="td text-right">{bs(totales.reserva)}</td>
                    <td className="td text-right">{bs(totales.reserva - totales.costo)}</td>
                    <td className="td" />
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              La diferencia es lo que sobra de la reserva después de reponer los platos.
            </p>
          </>
        )}
      </Card>
    </div>
  )
}
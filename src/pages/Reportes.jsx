import { useMemo, useState } from 'react'
import { useReportes } from '../hooks/useReportes'
import { bs, fechaCorta, fechaCortaTexto, mesTexto, num } from '../lib/format'
import Card from '../components/Card'
import ExportarPdfModal from '../components/ExportarPdfModal'
import Grafico from '../components/Grafico'
import Icono from '../components/Iconos'

const TABS = [
  { id: 'dia', texto: 'Día', alcance: 'Últimos 30 días' },
  { id: 'semana', texto: 'Semana', alcance: 'Últimas 8 semanas' },
  { id: 'mes', texto: 'Mes', alcance: 'Últimos 6 meses' },
]

export default function Reportes() {
  const { diario, semanal, mensual, cargando, error } = useReportes()
  const [tab, setTab] = useState('dia')
  const [verPdf, setVerPdf] = useState(false)

  const vista = useMemo(() => {
    if (tab === 'dia') {
      const filas = diario.slice(0, 30)
      return {
        filas,
        grafico: [...filas].reverse(),
        ejeX: 'fecha',
        formatoX: fechaCortaTexto,
        columnaPeriodo: 'Fecha',
        formatoPeriodo: fechaCorta,
        serie: [
          { clave: 'total_vendido', nombre: 'Vendido', color: '#f97316' },
          { clave: 'reserva', nombre: 'Reserva', color: '#0ea5e9' },
        ],
      }
    }
    if (tab === 'semana') {
      const filas = semanal.slice(0, 8)
      return {
        filas,
        grafico: [...filas].reverse(),
        ejeX: 'semana',
        formatoX: fechaCorta,
        columnaPeriodo: 'Semana',
        formatoPeriodo: fechaCorta,
        serie: [
          { clave: 'vendido', nombre: 'Vendido', color: '#f97316' },
          { clave: 'reserva', nombre: 'Reserva', color: '#0ea5e9' },
          { clave: 'diferencia', nombre: 'Diferencia', color: '#10b981', tipo: 'linea' },
        ],
      }
    }
    const filas = mensual.slice(0, 6)
    return {
      filas,
      grafico: [...filas].reverse(),
      ejeX: 'mes',
      formatoX: mesTexto,
      columnaPeriodo: 'Mes',
      formatoPeriodo: mesTexto,
      serie: [
        { clave: 'vendido', nombre: 'Vendido', color: '#f97316' },
        { clave: 'reserva', nombre: 'Reserva', color: '#0ea5e9' },
        { clave: 'diferencia', nombre: 'Diferencia', color: '#10b981', tipo: 'linea' },
      ],
    }
  }, [tab, diario, semanal, mensual])

  const totales = vista.filas.reduce(
    (acc, fila) => ({
      platos: acc.platos + Number(fila.platos_vendidos ?? fila.platos ?? 0),
      vendido: acc.vendido + Number(fila.total_vendido ?? fila.vendido ?? 0),
      reserva: acc.reserva + Number(fila.reserva ?? 0),
      costo: acc.costo + Number(fila.costo_real ?? fila.costo ?? 0),
    }),
    { platos: 0, vendido: 0, reserva: 0, costo: 0 }
  )

  const tabActual = TABS.find((t) => t.id === tab)

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reportes</h1>
          <p className="text-sm text-slate-500">
            Ventas, reserva y diferencia por día, semana o mes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setVerPdf(true)}
          className="flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-500 px-3 py-2.5 text-sm font-semibold text-white shadow-sm"
        >
          <Icono nombre="descargar" className="h-4 w-4" />
          PDF
        </button>
      </div>

      <div className="flex gap-1 rounded-xl bg-brand-100 p-1">
        {TABS.map((opcion) => (
          <button
            key={opcion.id}
            type="button"
            onClick={() => setTab(opcion.id)}
            className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
              tab === opcion.id ? 'bg-white text-brand-700 shadow-sm' : 'text-brand-700/70'
            }`}
          >
            {opcion.texto}
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <p className="text-xs font-medium text-slate-500">
        Totales de: {tabActual.alcance.toLowerCase()}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Resumen etiqueta="Vendido" valor={bs(totales.vendido)} />
        <Resumen etiqueta="Platos" valor={num(totales.platos)} />
        <Resumen etiqueta="Reserva" valor={bs(totales.reserva)} />
        <Resumen
          etiqueta="Diferencia"
          valor={bs(totales.reserva - totales.costo)}
          color={totales.reserva - totales.costo >= 0 ? 'text-emerald-600' : 'text-red-600'}
        />
      </div>

      <Card titulo={`Evolución · ${tabActual.texto.toLowerCase()}`}>
        <Grafico
          datos={vista.grafico}
          ejeX={vista.ejeX}
          formatoX={vista.formatoX}
          series={vista.serie}
        />
      </Card>

      <Card titulo="Detalle">
        {cargando ? (
          <p className="text-sm text-slate-500">Cargando…</p>
        ) : vista.filas.length === 0 ? (
          <p className="text-sm text-slate-500">
            No hay cierres registrados todavía. Empieza registrando el cierre del día.
          </p>
        ) : (
          <div className="-mx-4 overflow-x-auto">
            <table className="w-full min-w-[420px] border-collapse">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="th">{vista.columnaPeriodo}</th>
                  <th className="th text-right">Platos</th>
                  <th className="th text-right">Vendido</th>
                  <th className="th text-right">Reserva</th>
                  <th className="th text-right">Diferencia</th>
                </tr>
              </thead>
              <tbody>
                {vista.filas.map((fila) => {
                  const periodo =
                    tab === 'dia' ? fila.fecha : tab === 'semana' ? fila.semana : fila.mes
                  const diferencia =
                    Number(fila.reserva ?? 0) - Number(fila.costo_real ?? fila.costo ?? 0)
                  return (
                    <tr key={String(periodo)} className="border-b border-slate-50">
                      <td className="td whitespace-nowrap">{vista.formatoPeriodo(periodo)}</td>
                      <td className="td text-right">{num(fila.platos_vendidos ?? fila.platos)}</td>
                      <td className="td text-right">{bs(fila.total_vendido ?? fila.vendido)}</td>
                      <td className="td text-right">{bs(fila.reserva)}</td>
                      <td
                        className={`td text-right font-semibold ${
                          diferencia >= 0 ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        {bs(diferencia)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ExportarPdfModal abierto={verPdf} onCerrar={() => setVerPdf(false)} presetInicial="mes" />
    </div>
  )
}

function Resumen({ etiqueta, valor, color = 'text-slate-900' }) {
  return (
    <div className="card px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{etiqueta}</p>
      <p className={`truncate text-base font-bold ${color}`}>{valor}</p>
    </div>
  )
}

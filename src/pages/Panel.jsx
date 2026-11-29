import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useInsumos } from '../hooks/useInsumos'
import { useResumen } from '../hooks/useResumen'
import { usePeriodo } from '../hooks/usePeriodo'
import { useActividad } from '../hooks/useActividad'
import { esInsumoPlatos } from '../lib/constants'
import { bs, bsUnidad, cuando, fechaCorta, hoyISO, hoyTexto, num } from '../lib/format'
import { PRESETS, etiquetaRango, rangoAnterior, rangoDePreset, sumarDias } from '../lib/periodos'
import {
  agruparComprasPorInsumo,
  coberturaPlatos,
  comprasInusuales,
  diasSinCierre,
  filtrarRango,
  resumirPeriodo,
  ventasPorDia,
} from '../lib/analisis'
import Card from '../components/Card'
import ExportarPdfModal from '../components/ExportarPdfModal'
import Icono from '../components/Iconos'

const PRESETS_PANEL = PRESETS.filter((p) => p.id !== 'mes_ant')

const ICONO_ACTIVIDAD = { compra: 'compras', fondo: 'fondos', cierre: 'cierre', ajuste: 'inventario' }

export default function Panel() {
  const { perfil, usuario } = useAuth()
  const { insumos } = useInsumos()
  const { resumen, error: errorResumen } = useResumen()
  const { eventos, error: errorActividad } = useActividad(25)
  const [presetId, setPresetId] = useState('7d')
  const [verPdf, setVerPdf] = useState(false)

  const hoy = hoyISO()
  const rango = useMemo(() => rangoDePreset(presetId, hoy), [presetId, hoy])
  const previo = useMemo(() => rangoAnterior(rango), [rango])
  // Una sola consulta que cubre el período, el anterior (para comparar) y 14 días (cobertura de platos).
  const ventana = useMemo(
    () => ({ desde: [previo.desde, sumarDias(hoy, -13)].sort()[0], hasta: hoy }),
    [previo.desde, hoy]
  )
  const { datos, cargando, error } = usePeriodo(ventana)

  const actual = useMemo(() => (datos ? filtrarRango(datos, rango) : null), [datos, rango])
  const anterior = useMemo(() => (datos ? filtrarRango(datos, previo) : null), [datos, previo])
  const rA = useMemo(() => (actual ? resumirPeriodo(actual) : null), [actual])
  const rP = useMemo(() => (anterior ? resumirPeriodo(anterior) : null), [anterior])
  const variacion = rA && rP && rP.vendido > 0 ? (rA.vendido - rP.vendido) / rP.vendido : null

  const quien = (e) =>
    e.usuario_id && e.usuario_id === usuario?.id ? 'Tú' : (e.usuario_nombre ?? 'Alguien')

  // ---- Hoy ---------------------------------------------------------------
  const cierreHoy = datos?.ventas.find((v) => String(v.fecha).slice(0, 10) === hoy)
  const eventoCierreHoy = eventos.find(
    (e) => e.tipo === 'cierre' && String(e.fecha_registro).slice(0, 10) === hoy
  )
  const gastoHoy = (datos?.compras ?? [])
    .filter((c) => String(c.fecha).slice(0, 10) === hoy)
    .reduce((acc, c) => acc + Number(c.costo_total ?? 0), 0)

  // ---- Platos: cobertura y reposición -------------------------------------
  const insumoPlatos = insumos.find(esInsumoPlatos) ?? null
  const cobertura = useMemo(
    () =>
      insumoPlatos && datos
        ? coberturaPlatos({ stock: insumoPlatos.stock_actual, ventas: datos.ventas, hoy })
        : null,
    [insumoPlatos, datos, hoy]
  )
  const paquetePlatos = Number(insumoPlatos?.unidades_por_paquete ?? 1)
  const costoPaquetePlatos = Number(insumoPlatos?.costo_unitario ?? 0) * paquetePlatos

  // ---- Gasto, señales y alertas ---------------------------------------------
  const gastoPorInsumo = useMemo(
    () => (actual ? agruparComprasPorInsumo(actual.compras) : []),
    [actual]
  )
  const maxGasto = Math.max(...gastoPorInsumo.map((g) => g.total), 1)
  const inusuales = useMemo(() => (actual ? comprasInusuales(actual.compras) : []), [actual])
  const serie = useMemo(
    () => (actual ? ventasPorDia(actual.ventas, rango.desde, rango.hasta) : []),
    [actual, rango]
  )

  const alertas = useMemo(() => {
    const lista = []
    if (resumen && resumen.saldoDisponible < 0) {
      lista.push({
        id: 'saldo',
        tono: 'rojo',
        texto: `El saldo disponible es negativo (${bs(resumen.saldoDisponible)}): se gastó más de lo entregado más la reserva.`,
      })
    }
    if (cobertura && cobertura.diasRestantes < 5) {
      lista.push({
        id: 'platos',
        tono: cobertura.diasRestantes < 2 ? 'rojo' : 'ambar',
        texto: `Los platos alcanzan para ~${Math.floor(cobertura.diasRestantes)} día(s): quedan ${num(insumoPlatos.stock_actual)} al ritmo de ${num(cobertura.promedioDiario)} por día.`,
        enlace: { a: `/compras?insumo=${insumoPlatos.id}`, texto: 'Comprar' },
      })
    }
    const otrosBajos = insumos.filter(
      (i) => !esInsumoPlatos(i) && Number(i.stock_actual) <= Number(i.stock_minimo ?? 0)
    )
    if (otrosBajos.length > 0) {
      lista.push({
        id: 'bajos',
        tono: 'ambar',
        texto: `Stock bajo: ${otrosBajos.slice(0, 3).map((i) => i.nombre).join(', ')}${otrosBajos.length > 3 ? ` y ${otrosBajos.length - 3} más` : ''}.`,
        enlace: { a: '/inventario', texto: 'Ver' },
      })
    }
    if (datos) {
      const faltan = diasSinCierre(datos.ventas, sumarDias(hoy, -6), hoy, hoy)
      if (faltan.length > 0) {
        lista.push({
          id: 'cierres',
          tono: 'ambar',
          texto: `Sin cierre en: ${faltan.map((f) => fechaCorta(f).slice(0, 5)).join(', ')} (últimos 7 días). Si ese día no se atendió, ignóralo.`,
        })
      }
    }
    if (rA && rA.mermaUnidades > 0) {
      lista.push({
        id: 'merma',
        tono: 'ambar',
        texto: `Ajustes de inventario que bajaron el stock: ${num(rA.mermaUnidades)} u (aprox. ${bs(rA.mermaValor)}) en el período.`,
      })
    }
    if (inusuales.length > 0) {
      lista.push({
        id: 'precios',
        tono: 'ambar',
        texto: `${inusuales.length} compra(s) con un precio por unidad más alto de lo habitual (ver abajo).`,
      })
    }
    return lista
  }, [resumen, cobertura, insumoPlatos, insumos, datos, hoy, rA, inusuales])

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-brand-600">{hoyTexto()}</p>
          <h1 className="text-2xl font-bold text-slate-900">
            Hola, {perfil?.nombre?.split(' ')[0] ?? 'equipo'} 👋
          </h1>
          <p className="text-sm text-slate-500">Qué se hizo hoy, cuánto se gastó y cuánto hay.</p>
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

      {(error || errorResumen || errorActividad) && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {error ?? errorResumen ?? errorActividad}
        </p>
      )}

      {/* Hoy */}
      <section className="card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Hoy</p>
            {cargando && !datos ? (
              <p className="mt-1 h-5 w-40 animate-pulse rounded bg-slate-100" />
            ) : cierreHoy ? (
              <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                <Icono nombre="check" className="h-4 w-4" />
                Cierre registrado
                {eventoCierreHoy ? (
                  <span className="font-normal text-slate-500">
                    · {quien(eventoCierreHoy)}, {cuando(eventoCierreHoy.momento)}
                  </span>
                ) : null}
              </p>
            ) : (
              <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-amber-700">
                <Icono nombre="alerta" className="h-4 w-4" />
                Todavía no hay cierre de hoy
              </p>
            )}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Mini etiqueta="Vendido" valor={bs(cierreHoy?.total_vendido ?? 0)} />
          <Mini etiqueta="Platos" valor={num(cierreHoy?.platos_vendidos ?? 0)} />
          <Mini etiqueta="Gastado" valor={bs(gastoHoy)} />
        </div>
        {datos && !cierreHoy && (
          <Link to="/ventas" className="btn-primary mt-3">
            Registrar cierre de hoy
          </Link>
        )}
      </section>

      {/* Alertas */}
      {alertas.length > 0 ? (
        <section className="space-y-2" aria-label="Alertas">
          {alertas.map((a) => (
            <div
              key={a.id}
              className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm ${a.tono === 'rojo' ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-900'
                }`}
            >
              <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="flex-1">{a.texto}</span>
              {a.enlace && (
                <Link to={a.enlace.a} className="shrink-0 font-bold underline">
                  {a.enlace.texto}
                </Link>
              )}
            </div>
          ))}
        </section>
      ) : (
        datos && (
          <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
            <Icono nombre="check" className="h-4 w-4" />
            Todo en orden: sin alertas.
          </p>
        )
      )}

      {/* Dinero acumulado */}
      <section className="rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 p-5 text-white shadow-lg shadow-emerald-100">
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-100">
          Saldo disponible
        </p>
        <p className="mt-1 text-3xl font-extrabold tracking-tight">
          {resumen ? bs(resumen.saldoDisponible) : '—'}
        </p>
        <p className="text-xs text-emerald-50">Fondos entregados + reserva − compras</p>
        {resumen && (
          <div className="mt-3 space-y-1 border-t border-white/20 pt-3 text-sm text-emerald-50">
            <Linea etiqueta="Fondos entregados" valor={`+ ${bs(resumen.totalFondos)}`} />
            <Linea etiqueta="Reserva acumulada" valor={`+ ${bs(resumen.reservaAcumulada)}`} />
            <Linea etiqueta="Compras (gasto total)" valor={`− ${bs(resumen.totalCompras)}`} />
            <Linea
              etiqueta="Diferencia acumulada (reserva − costo)"
              valor={bs(resumen.diferenciaAcumulada)}
            />
          </div>
        )}
      </section>

      {/* Reposición de platos */}
      {insumoPlatos && (
        <Card titulo="Reposición de platos">
          {cobertura ? (
            <div className="space-y-2 text-sm text-slate-700">
              <p>
                Quedan <strong>{num(insumoPlatos.stock_actual)}</strong> platos: alcanzan para{' '}
                <strong>~{Math.floor(cobertura.diasRestantes)} día(s)</strong> al ritmo de{' '}
                {num(cobertura.promedioDiario)} por día.
              </p>
              <p className="text-xs text-slate-500">
                Stock mínimo configurado: {num(insumoPlatos.stock_minimo)} · recomendado para 3 días:{' '}
                {num(cobertura.minimoSugerido)}.
              </p>
              <Link
                to={`/compras?insumo=${insumoPlatos.id}`}
                className="btn-secondary"
              >
                Registrar compra de 1 paquete
                {costoPaquetePlatos > 0 ? ` (≈ ${bs(costoPaquetePlatos)})` : ''}
              </Link>
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Aún no hay ventas recientes para estimar cuánto duran los platos.
            </p>
          )}
        </Card>
      )}

      {/* Período */}
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-800">Resumen del período</h2>
        <p className="text-xs text-slate-500">{etiquetaRango(rango)}</p>
      </div>
      <div className="flex gap-1 rounded-xl bg-brand-100 p-1">
        {PRESETS_PANEL.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPresetId(p.id)}
            className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${presetId === p.id ? 'bg-white text-brand-700 shadow-sm' : 'text-brand-700/70'
              }`}
          >
            {p.texto}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Mini
          etiqueta="Vendido"
          valor={rA ? bs(rA.vendido) : '—'}
          detalle={
            variacion === null ? null : Math.round(Math.abs(variacion) * 100) === 0 ? (
              <span>Igual que el período anterior</span>
            ) : (
              <span className={variacion > 0 ? 'text-emerald-600' : 'text-red-600'}>
                {variacion > 0 ? '▲' : '▼'} {Math.round(Math.abs(variacion) * 100)}% vs. período anterior
              </span>
            )
          }
        />
        <Mini
          etiqueta="Platos"
          valor={rA ? num(rA.platos) : '—'}
          detalle={rA?.ticketPlato ? `${bs(rA.ticketPlato)} por plato` : null}
        />
        <Mini
          etiqueta="Compras (gasto)"
          valor={rA ? bs(rA.compras) : '—'}
          detalle={rA ? `${num(actual.compras.length)} compra(s)` : null}
        />
        <Mini etiqueta="Fondos entregados" valor={rA ? bs(rA.fondos) : '—'} />
        <Mini etiqueta="Reserva" valor={rA ? bs(rA.reserva) : '—'} />
        <Mini
          etiqueta="Diferencia"
          valor={rA ? bs(rA.diferencia) : '—'}
          color={rA && rA.diferencia < 0 ? 'text-red-600' : 'text-emerald-600'}
          detalle={rA ? `${num(rA.cierres)} cierre(s)` : null}
        />
      </div>

      <Card titulo="Ventas por día">
        {serie.some((d) => d.hayCierre) ? (
          <Barras serie={serie} />
        ) : (
          <p className="text-sm text-slate-500">No hay cierres en este período.</p>
        )}
      </Card>

      <Card titulo="En qué se gastó">
        {gastoPorInsumo.length === 0 ? (
          <p className="text-sm text-slate-500">Sin compras en este período.</p>
        ) : (
          <ul className="space-y-3">
            {gastoPorInsumo.map((g) => (
              <li key={g.id ?? g.nombre}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate text-sm font-medium text-slate-800">{g.nombre}</p>
                  <p className="shrink-0 text-sm font-semibold text-slate-900">{bs(g.total)}</p>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-brand-400"
                    style={{ width: `${Math.max((g.total / maxGasto) * 100, 3)}%` }}
                  />
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {num(g.unidades)} {g.unidad} · {bsUnidad(g.costoPromedio)} c/u · {g.compras}{' '}
                  compra(s)
                </p>
              </li>
            ))}
          </ul>
        )}

        {inusuales.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3">
            <p className="text-xs font-semibold text-amber-800">Precios más altos de lo habitual</p>
            <ul className="mt-1.5 space-y-1">
              {inusuales.slice(0, 5).map((c) => (
                <li key={c.id} className="flex justify-between gap-3 text-xs text-slate-600">
                  <span className="truncate">
                    {fechaCorta(c.fecha)} · {c.insumos?.nombre ?? `Insumo #${c.insumo_id}`}
                  </span>
                  <span className="shrink-0 font-medium text-amber-800">
                    {bsUnidad(c.precio)} c/u (+{Math.round(c.desviacion * 100)}%)
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card titulo="Actividad reciente">
        {eventos.length === 0 ? (
          <p className="text-sm text-slate-500">Todavía no hay actividad registrada.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {eventos.map((e) => (
              <FilaActividad key={`${e.tipo}-${e.ref_id}`} evento={e} quien={quien(e)} />
            ))}
          </ul>
        )}
      </Card>

      <ExportarPdfModal abierto={verPdf} onCerrar={() => setVerPdf(false)} presetInicial={presetId} />
    </div>
  )
}

function Mini({ etiqueta, valor, detalle, color = 'text-slate-900' }) {
  return (
    <div className="card px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{etiqueta}</p>
      <p className={`truncate text-base font-bold ${color}`}>{valor}</p>
      {detalle && <p className="mt-0.5 text-[11px] text-slate-500">{detalle}</p>}
    </div>
  )
}

function Linea({ etiqueta, valor }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span>{etiqueta}</span>
      <span className="shrink-0 font-semibold text-white">{valor}</span>
    </div>
  )
}

function Barras({ serie }) {
  const max = Math.max(...serie.map((d) => d.vendido), 1)
  return (
    <div>
      <div className="flex h-28 items-end gap-px" role="img" aria-label="Ventas por día del período">
        {serie.map((d) => (
          <div
            key={d.fecha}
            className="flex h-full flex-1 items-end"
            title={`${fechaCorta(d.fecha)}: ${d.hayCierre ? bs(d.vendido) : 'sin cierre'}`}
          >
            <div
              className={`w-full rounded-t ${d.hayCierre ? 'bg-brand-500' : 'bg-slate-200'}`}
              style={{ height: d.hayCierre ? `${Math.max((d.vendido / max) * 100, 3)}%` : '3%' }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-slate-500">
        <span>{fechaCorta(serie[0].fecha)}</span>
        <span>Máx. {bs(max)} · gris = sin cierre</span>
        <span>{fechaCorta(serie[serie.length - 1].fecha)}</span>
      </div>
    </div>
  )
}

function FilaActividad({ evento: e, quien }) {
  let texto
  let derecha = null
  switch (e.tipo) {
    case 'compra':
      texto = `${quien} compró ${num(e.cantidad)} · ${e.detalle}`
      derecha = bs(e.monto)
      break
    case 'fondo':
      texto = `${quien} registró fondos`
      derecha = `+${bs(e.monto)}`
      break
    case 'cierre':
      texto = `${quien} cerró el ${fechaCorta(e.fecha_registro)}`
      derecha = `${num(e.cantidad)} platos · ${bs(e.monto)}`
      break
    default: {
      const delta = Number(e.cantidad ?? 0)
      texto = `${quien} ajustó el stock de ${e.detalle}`
      derecha = `${delta > 0 ? '+' : '−'}${num(Math.abs(delta))}`
    }
  }
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
        <Icono nombre={ICONO_ACTIVIDAD[e.tipo] ?? 'check'} className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-slate-800">{texto}</p>
        <p className="text-xs text-slate-500">{cuando(e.momento)}</p>
      </div>
      {derecha && <p className="shrink-0 text-right text-xs font-semibold text-slate-700">{derecha}</p>}
    </li>
  )
}

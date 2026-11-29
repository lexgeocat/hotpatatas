import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOffline } from '../context/OfflineContext'
import { useInsumos } from '../hooks/useInsumos'
import { supabase } from '../lib/supabase'
import { borrarCompra, editarCompra } from '../lib/edicion'
import { mensajeError } from '../lib/errores'
import { bs, bsUnidad, fechaCorta, hoyISO, num } from '../lib/format'
import AccionesFila from '../components/AccionesFila'
import Aviso from '../components/Aviso'
import Card from '../components/Card'
import FormCompra from '../components/FormCompra'
import Icono from '../components/Iconos'
import Modal from '../components/Modal'

export default function Compras() {
  const { insumos, cargando: cargandoInsumos, recargar: recargarInsumos } = useInsumos()
  const { syncVersion, pendientes } = useOffline()
  const [params] = useSearchParams()
  // /compras?insumo=ID precarga el insumo (lo usan los atajos "Comprar" del panel)
  const insumoInicial = params.get('insumo') ?? ''
  const [compras, setCompras] = useState([])
  const [error, setError] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [edicion, setEdicion] = useState(null)
  const [errorEdicion, setErrorEdicion] = useState(null)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    if (!supabase) return
    setError(null)
    try {
      const { data, error: errorConsulta, status } = await supabase
        .from('compras')
        .select('id, fecha, unidades, costo_total, insumo_id, insumos(nombre, unidad)')
        .order('fecha', { ascending: false })
        .order('id', { ascending: false })
        .limit(20)
      if (errorConsulta) {
        errorConsulta.status = status
        throw errorConsulta
      }
      setCompras(data ?? [])
    } catch (err) {
      setError(mensajeError(err))
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar, syncVersion])

  function refrescar() {
    cargar()
    recargarInsumos()
  }

  function abrirEdicion(compra) {
    setEdicion({
      id: compra.id,
      insumoId: String(compra.insumo_id),
      unidades: String(compra.unidades),
      costoTotal: String(compra.costo_total),
      fecha: String(compra.fecha).slice(0, 10),
    })
    setErrorEdicion(null)
  }

  function cambiar(campo, valor) {
    setEdicion((previo) => ({ ...previo, [campo]: valor }))
    setErrorEdicion(null)
  }

  async function guardarEdicion(evento) {
    evento.preventDefault()
    if (guardando) return
    const unidades = edicion.unidades === '' ? NaN : Number(edicion.unidades)
    const costoTotal = edicion.costoTotal === '' ? NaN : Number(edicion.costoTotal)
    if (!(unidades > 0)) return setErrorEdicion('Las unidades deben ser mayores a 0.')
    if (!(costoTotal >= 0)) return setErrorEdicion('El costo total no puede ser negativo.')
    if (edicion.fecha > hoyISO()) return setErrorEdicion('La fecha no puede ser futura.')

    setGuardando(true)
    try {
      await editarCompra(edicion.id, {
        fecha: edicion.fecha,
        insumoId: edicion.insumoId,
        unidades,
        costoTotal,
      })
      setEdicion(null)
      setAviso({ ok: true, texto: 'Compra actualizada. Stock y costo promedio recalculados.' })
      refrescar()
    } catch (err) {
      setErrorEdicion(err.message)
    } finally {
      setGuardando(false)
    }
  }

  async function borrar(compra) {
    const nombre = compra.insumos?.nombre ?? `Insumo #${compra.insumo_id}`
    const ok = window.confirm(
      `¿Borrar la compra de ${nombre} (${num(compra.unidades)} u, ${bs(compra.costo_total)})? El stock bajará ${num(compra.unidades)} y el costo promedio se recalculará.`
    )
    if (!ok) return
    try {
      await borrarCompra(compra.id)
      setAviso({ ok: true, texto: 'Compra borrada. Stock y costo promedio recalculados.' })
      refrescar()
    } catch (err) {
      setAviso({ ok: false, texto: err.message })
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Compras</h1>
        <p className="text-sm text-slate-500">
          Registra lo que se compra para el restaurante. El stock y el costo promedio se actualizan
          solos.
        </p>
      </div>

      {pendientes > 0 && (
        <p className="rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-800">
          Hay {pendientes} registro(s) en cola esperando conexión. Se enviarán automáticamente.
        </p>
      )}

      <FormCompra insumos={insumos} insumoInicial={insumoInicial} onGuardado={refrescar} />

      <Aviso aviso={aviso} />

      <Card titulo="Últimas compras">
        {cargandoInsumos && compras.length === 0 ? (
          <p className="text-sm text-slate-500">Cargando…</p>
        ) : error ? (
          <p className="text-sm text-red-600">{error}</p>
        ) : compras.length === 0 ? (
          <p className="text-sm text-slate-500">Todavía no registraste compras.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {compras.map((compra) => {
              const porUnidad = Number(compra.costo_total) / Number(compra.unidades || 1)
              const nombre = compra.insumos?.nombre ?? `Insumo #${compra.insumo_id}`
              return (
                <li key={compra.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{nombre}</p>
                    <p className="text-xs text-slate-500">
                      {num(compra.unidades)} {compra.insumos?.unidad ?? 'unidad(es)'} ·{' '}
                      {bsUnidad(porUnidad)} c/u
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <div className="text-right">
                      <p className="text-sm font-semibold text-slate-900">
                        {bs(compra.costo_total)}
                      </p>
                      <p className="text-xs text-slate-500">{fechaCorta(compra.fecha)}</p>
                    </div>
                    <AccionesFila
                      etiqueta={`compra de ${nombre}`}
                      onEditar={() => abrirEdicion(compra)}
                      onBorrar={() => borrar(compra)}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <Modal abierto={Boolean(edicion)} titulo="Editar compra" onCerrar={() => setEdicion(null)}>
        {edicion && (
          <form onSubmit={guardarEdicion} className="space-y-3">
            <div>
              <label className="label" htmlFor="editar-compra-insumo">
                Insumo
              </label>
              <select
                id="editar-compra-insumo"
                className="input"
                value={edicion.insumoId}
                onChange={(e) => cambiar('insumoId', e.target.value)}
                required
              >
                {insumos.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="editar-compra-unidades">
                  Unidades
                </label>
                <input
                  id="editar-compra-unidades"
                  className="input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={edicion.unidades}
                  onChange={(e) => cambiar('unidades', e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="editar-compra-costo">
                  Costo total (Bs)
                </label>
                <input
                  id="editar-compra-costo"
                  className="input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={edicion.costoTotal}
                  onChange={(e) => cambiar('costoTotal', e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="label" htmlFor="editar-compra-fecha">
                Fecha
              </label>
              <input
                id="editar-compra-fecha"
                className="input"
                type="date"
                max={hoyISO()}
                value={edicion.fecha}
                onChange={(e) => cambiar('fecha', e.target.value)}
                required
              />
            </div>

            <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
              Al guardar se revierte la compra original y se aplica la nueva: el stock y el costo
              promedio del insumo se recalculan.
            </p>

            {errorEdicion && (
              <p className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0" />
                {errorEdicion}
              </p>
            )}

            <button type="submit" className="btn-primary" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </form>
        )}
      </Modal>
    </div>
  )
}
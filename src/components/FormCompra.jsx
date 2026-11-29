import { useMemo, useState } from 'react'
import { useOffline } from '../context/OfflineContext'
import { bs, hoyISO, num } from '../lib/format'
import { enviarOEncolar } from '../lib/offline'
import Icono from './Iconos'

const VACIO = {
  fecha: hoyISO(),
  insumoId: '',
  unidades: '',
  costoTotal: '',
}

export default function FormCompra({ insumos = [], onGuardado }) {
  const { refrescarPendientes } = useOffline()
  const [form, setForm] = useState(VACIO)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)
  const [exito, setExito] = useState(null)

  const insumo = useMemo(
    () => insumos.find((i) => String(i.id) === String(form.insumoId)),
    [insumos, form.insumoId]
  )

  const unidadesNum = Number(form.unidades)
  const costoNum = Number(form.costoTotal)
  const costoPorUnidad =
    unidadesNum > 0 && costoNum >= 0 ? costoNum / unidadesNum : null

  function cambiar(campo, valor) {
    setForm((previo) => ({ ...previo, [campo]: valor }))
    setError(null)
    setExito(null)
  }

  async function enviar(evento) {
    evento.preventDefault()
    setError(null)
    setExito(null)

    if (!form.insumoId) return setError('Selecciona el insumo que compraste.')
    if (!(unidadesNum > 0)) return setError('Las unidades deben ser mayores a 0.')
    if (!(costoNum >= 0)) return setError('El costo total no puede ser negativo.')

    setGuardando(true)
    try {
      const { encolado } = await enviarOEncolar('compra', {
        fecha: form.fecha,
        insumo_id: Number(form.insumoId),
        unidades: unidadesNum,
        costo_total: costoNum,
      })

      setExito(
        encolado
          ? 'Guardado sin conexión. Se enviará automáticamente al recuperar internet.'
          : `Compra registrada: ${num(unidadesNum)} ${insumo?.unidad ?? 'unidad(es)'} de ${insumo?.nombre ?? 'insumo'}.`
      )
      if (encolado) refrescarPendientes()
      setForm({ ...VACIO, fecha: form.fecha })
      onGuardado?.()
    } catch (err) {
      setError(err.message ?? 'No se pudo registrar la compra.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="card space-y-4">
      <div>
        <label className="label" htmlFor="compra-insumo">
          Insumo comprado
        </label>
        <select
          id="compra-insumo"
          className="input"
          value={form.insumoId}
          onChange={(e) => cambiar('insumoId', e.target.value)}
          required
        >
          <option value="">Selecciona un insumo…</option>
          {insumos.map((i) => (
            <option key={i.id} value={i.id}>
              {i.nombre} (stock: {num(i.stock_actual)})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="compra-unidades">
            Unidades
          </label>
          <input
            id="compra-unidades"
            className="input"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder="400"
            value={form.unidades}
            onChange={(e) => cambiar('unidades', e.target.value)}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="compra-costo">
            Costo total (Bs)
          </label>
          <input
            id="compra-costo"
            className="input"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder="164.00"
            value={form.costoTotal}
            onChange={(e) => cambiar('costoTotal', e.target.value)}
            required
          />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="compra-fecha">
          Fecha
        </label>
        <input
          id="compra-fecha"
          className="input"
          type="date"
          value={form.fecha}
          onChange={(e) => cambiar('fecha', e.target.value)}
          required
        />
      </div>

      {costoPorUnidad !== null && (
        <div className="rounded-xl bg-brand-50 px-4 py-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">Costo por unidad</span>
            <strong className="text-brand-700">{bs(costoPorUnidad)}</strong>
          </div>
          {insumo && (
            <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
              <span>Costo actual del insumo</span>
              <span>{bs(insumo.costo_unitario)}</span>
            </div>
          )}
          {insumo && (
            <p className="mt-2 text-xs text-slate-500">
              El costo promedio del insumo se recalcula automáticamente al guardar.
            </p>
          )}
        </div>
      )}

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
        {guardando ? 'Guardando…' : 'Registrar compra'}
      </button>
    </form>
  )
}

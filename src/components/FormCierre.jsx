import { useEffect, useMemo, useRef, useState } from 'react'
import { bs, hoyISO, num } from '../lib/format'
import { enviarOEncolar } from '../lib/offline'
import Icono from './Iconos'

export default function FormCierre({ insumos = [], cierres = [], onGuardado }) {
  const { refrescarPendientes } = useOffline()
  const [fecha, setFecha] = useState(hoyISO())
  const [platos, setPlatos] = useState('')
  const [total, setTotal] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)
  const [exito, setExito] = useState(null)

  const insumoPlatos = useMemo(() => {
    const porNombre = insumos.find((i) => /plato/i.test(i.nombre))
    return porNombre ?? insumos[0] ?? null
  }, [insumos])

  const cierreExistente = useMemo(
    () => cierres.find((c) => String(c.fecha).slice(0, 10) === fecha),
    [cierres, fecha]
  )

  // Precarga los valores si ya hay un cierre para la fecha elegida;
  // si se cambia a una fecha sin cierre, limpia el formulario.
  const fechaPrevia = useRef(null)
  useEffect(() => {
    if (fechaPrevia.current === fecha && !cierreExistente) return
    fechaPrevia.current = fecha
    if (cierreExistente) {
      setPlatos(String(cierreExistente.platos_vendidos ?? ''))
      setTotal(String(cierreExistente.total_vendido ?? ''))
    } else {
      setPlatos('')
      setTotal('')
    }
  }, [fecha, cierreExistente])

  const platosNum = Number(platos)
  const totalNum = Number(total)
  const precioReposicion = Number(insumoPlatos?.precio_reposicion ?? 0)
  const costoUnitario = Number(insumoPlatos?.costo_unitario ?? 0)
  const reserva = platosNum > 0 ? platosNum * precioReposicion : 0
  const costoReal = platosNum > 0 ? platosNum * costoUnitario : 0
  const diferencia = reserva - costoReal
  const stockRestante = Number(insumoPlatos?.stock_actual ?? 0) - (platosNum || 0)

  async function enviar(evento) {
    evento.preventDefault()
    setError(null)
    setExito(null)

    if (!insumoPlatos) return setError('Primero registra el insumo "Platos desechables" en el inventario.')
    if (!Number.isInteger(platosNum) || platosNum < 0) {
      return setError('Los platos vendidos deben ser un número entero.')
    }
    if (!(totalNum >= 0)) return setError('El total vendido no puede ser negativo.')

    setGuardando(true)
    try {
      const { encolado } = await enviarOEncolar('cierre', {
        p_fecha: fecha,
        p_platos: platosNum,
        p_total: totalNum,
      })

      setExito(
        encolado
          ? 'Cierre guardado sin conexión. Se enviará automáticamente al recuperar internet.'
          : `Cierre guardado: reserva ${bs(reserva)} · costo ${bs(costoReal)} · diferencia ${bs(diferencia)}.`
      )
      if (encolado) refrescarPendientes()
      onGuardado?.()
    } catch (err) {
      setError(err.message ?? 'No se pudo guardar el cierre.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="card space-y-4">
      <div>
        <label className="label" htmlFor="cierre-fecha">
          Fecha del cierre
        </label>
        <input
          id="cierre-fecha"
          className="input"
          type="date"
          value={fecha}
          onChange={(e) => {
            setFecha(e.target.value)
            setError(null)
            setExito(null)
          }}
          required
        />
        {cierreExistente && (
          <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-700">
            <Icono nombre="alerta" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Ya existe un cierre para esta fecha. Al guardar se actualizará y el stock se ajustará
            por la diferencia.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="cierre-platos">
            Platos vendidos
          </label>
          <input
            id="cierre-platos"
            className="input"
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            placeholder="50"
            value={platos}
            onChange={(e) => {
              setPlatos(e.target.value)
              setError(null)
              setExito(null)
            }}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="cierre-total">
            Total vendido (Bs)
          </label>
          <input
            id="cierre-total"
            className="input"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder="1400.00"
            value={total}
            onChange={(e) => {
              setTotal(e.target.value)
              setError(null)
              setExito(null)
            }}
            required
          />
        </div>
      </div>

      <div className="space-y-1.5 rounded-xl bg-brand-50 px-4 py-3 text-sm">
        <Fila etiqueta="Reserva (reposición)" valor={bs(reserva)} />
        <Fila etiqueta="Costo real de platos" valor={bs(costoReal)} />
        <div className="flex items-center justify-between border-t border-brand-200 pt-1.5">
          <span className="font-semibold text-slate-700">Diferencia</span>
          <strong className={diferencia >= 0 ? 'text-emerald-600' : 'text-red-600'}>
            {bs(diferencia)}
          </strong>
        </div>
        <p className="pt-1 text-xs text-slate-500">
          {insumoPlatos
            ? `${num(platosNum || 0)} platos descontarán del stock de "${insumoPlatos.nombre}" (quedarían ${num(stockRestante)}).`
            : 'No hay insumo de platos configurado.'}
        </p>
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
        {guardando ? 'Guardando…' : cierreExistente ? 'Actualizar cierre' : 'Guardar cierre del día'}
      </button>
    </form>
  )
}

function Fila({ etiqueta, valor }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-600">{etiqueta}</span>
      <span className="font-semibold text-slate-800">{valor}</span>
    </div>
  )
}

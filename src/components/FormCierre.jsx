import { useEffect, useMemo, useRef, useState } from 'react'
import { useOffline } from '../context/OfflineContext' // ← faltaba este import (ReferenceError al abrir Cierre)
import { supabase } from '../lib/supabase'
import { bs, hoyISO, num } from '../lib/format'
import { enviarOEncolar } from '../lib/offline'
import { esInsumoPlatos, INSUMO_PLATOS } from '../lib/constants'
import { mensajeError } from '../lib/errores'
import Icono from './Iconos'

export default function FormCierre({ insumos = [], cierres = [], onGuardado }) {
  const { refrescarPendientes } = useOffline()
  const [fecha, setFecha] = useState(hoyISO)
  const [platos, setPlatos] = useState('')
  const [total, setTotal] = useState('')
  const [existente, setExistente] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)
  const [exito, setExito] = useState(null)

  // El insumo se busca por nombre exacto, igual que la función SQL. Antes se usaba
  // una regex y, si no coincidía, `insumos[0]`: podía descontar de otro insumo.
  const insumoPlatos = useMemo(() => insumos.find(esInsumoPlatos) ?? null, [insumos])

  // ¿Ya existe un cierre para la fecha elegida? Primero en la lista recibida (últimos 30);
  // si no está, se consulta esa fecha puntual (una fecha antigua no estaba en la lista).
  const enLista = useMemo(
    () => cierres.find((c) => String(c.fecha).slice(0, 10) === fecha) ?? null,
    [cierres, fecha]
  )

  useEffect(() => {
    if (enLista) {
      setExistente(enLista)
      return
    }
    setExistente(null)
    if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) return

    let activo = true
    supabase
      .from('ventas_diarias')
      .select('*')
      .eq('fecha', fecha)
      .maybeSingle()
      .then(({ data }) => {
        if (activo) setExistente(data ?? null)
      })
      .catch(() => {})
    return () => {
      activo = false
    }
  }, [fecha, enLista])

  // Precarga los valores del cierre existente solo cuando cambia la fecha o aparece
  // el cierre; no pisa lo que el usuario está escribiendo en recargas posteriores.
  const cargadoPara = useRef(null)
  useEffect(() => {
    const clave = `${fecha}|${existente?.id ?? existente?.fecha ?? 'nuevo'}`
    if (cargadoPara.current === clave) return
    cargadoPara.current = clave
    if (existente) {
      setPlatos(String(existente.platos_vendidos ?? ''))
      setTotal(String(existente.total_vendido ?? ''))
    } else {
      setPlatos('')
      setTotal('')
    }
  }, [fecha, existente])

  const platosNum = platos === '' ? NaN : Number(platos)
  const totalNum = total === '' ? NaN : Number(total)
  const platosValidos = Number.isInteger(platosNum) && platosNum >= 0
  const n = platosValidos ? platosNum : 0

  // Misma lógica que registrar_cierre(): si el día ya estaba cerrado se conservan
  // los precios originales; si no, se usan los actuales del insumo.
  const previos = Number(existente?.platos_vendidos ?? 0)
  const conservaPrecios = Boolean(existente) && previos > 0
  const reservaUnit = conservaPrecios
    ? Number(existente.reserva ?? 0) / previos
    : Number(insumoPlatos?.precio_reposicion ?? 0)
  const costoUnit = conservaPrecios
    ? Number(existente.costo_real ?? 0) / previos
    : Number(insumoPlatos?.costo_unitario ?? 0)

  const reserva = n * reservaUnit
  const costoReal = n * costoUnit
  const diferencia = reserva - costoReal
  // El stock se mueve solo por la DIFERENCIA con el cierre previo (no por el total).
  const delta = n - previos
  const stockRestante = Number(insumoPlatos?.stock_actual ?? 0) - delta
  const precioPromedio = platosValidos && n > 0 && totalNum >= 0 ? totalNum / n : null

  function limpiarAvisos() {
    setError(null)
    setExito(null)
  }

  async function enviar(evento) {
    evento.preventDefault()
    if (guardando) return
    limpiarAvisos()

    if (!insumoPlatos) {
      return setError(`Primero registra el insumo "${INSUMO_PLATOS}" en el inventario.`)
    }
    if (!fecha) return setError('Selecciona la fecha del cierre.')
    if (fecha > hoyISO()) return setError('No puedes registrar un cierre con fecha futura.')
    if (!platosValidos) return setError('Los platos vendidos deben ser un número entero (0 o más).')
    if (!(totalNum >= 0)) return setError('Ingresa el total vendido (no puede ser negativo).')

    if (stockRestante < 0) {
      const seguir = window.confirm(
        `El stock de "${insumoPlatos.nombre}" quedará en ${num(stockRestante)}. ¿Falta registrar una compra? ¿Guardar el cierre igual?`
      )
      if (!seguir) return
    }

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
      setError(mensajeError(err, 'No se pudo guardar el cierre.'))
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
          max={hoyISO()}
          value={fecha}
          onChange={(e) => {
            setFecha(e.target.value)
            limpiarAvisos()
          }}
          required
        />
        {existente && (
          <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-700">
            <Icono nombre="alerta" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Ya existe un cierre para esta fecha ({num(previos)} platos). Al guardar se actualizará y
            el stock se ajustará solo por la diferencia.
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
              limpiarAvisos()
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
              limpiarAvisos()
            }}
            required
          />
        </div>
      </div>

      <div className="space-y-1.5 rounded-xl bg-brand-50 px-4 py-3 text-sm">
        <Fila etiqueta="Reserva (reposición)" valor={bs(reserva)} />
        <Fila etiqueta="Costo real de platos" valor={bs(costoReal)} />
        {precioPromedio !== null && <Fila etiqueta="Venta promedio por plato" valor={bs(precioPromedio)} />}
        <div className="flex items-center justify-between border-t border-brand-200 pt-1.5">
          <span className="font-semibold text-slate-700">Diferencia</span>
          <strong className={diferencia >= 0 ? 'text-emerald-600' : 'text-red-600'}>
            {bs(diferencia)}
          </strong>
        </div>
        <p className="pt-1 text-xs text-slate-500">
          {insumoPlatos
            ? delta === 0
              ? `El stock de "${insumoPlatos.nombre}" no cambia (${num(insumoPlatos.stock_actual)}).`
              : `${delta > 0 ? 'Se descontarán' : 'Se devolverán'} ${num(Math.abs(delta))} platos de "${insumoPlatos.nombre}" (quedarían ${num(stockRestante)}).`
            : `No hay insumo "${INSUMO_PLATOS}" configurado.`}
        </p>
        {insumoPlatos && stockRestante < 0 && (
          <p className="flex items-start gap-1.5 text-xs font-medium text-red-600">
            <Icono nombre="alerta" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            El stock quedaría negativo: revisa si falta registrar una compra.
          </p>
        )}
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

      <button type="submit" className="btn-primary" disabled={guardando || !insumoPlatos}>
        {guardando ? 'Guardando…' : existente ? 'Actualizar cierre' : 'Guardar cierre del día'}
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

import { useEffect, useMemo, useRef, useState } from 'react'
import { useOffline } from '../context/OfflineContext'
import { supabase } from '../lib/supabase'
import { bs, hoyISO, num } from '../lib/format'
import { enviarOEncolar } from '../lib/offline'
import { mensajeError } from '../lib/errores'
import Icono from './Iconos'

const redondear2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

// Texto de un campo -> número positivo (vacío o inválido = 0).
const aCantidad = (texto) => {
  const n = texto === '' || texto == null ? 0 : Number(texto)
  return Number.isFinite(n) && n > 0 ? n : 0
}

/**
 * Cierre del día: se anotan platos y total vendido y el sistema descuenta TODOS los
 * insumos gastados. Los que dependen de los platos (consumo_por_plato) se llenan solos;
 * el resto se anota solo si se usó. Reserva − costo real = margen.
 */
export default function FormCierre({ fecha, onFecha, insumos = [], cierres = [], onGuardado }) {
  const { refrescarPendientes } = useOffline()
  const [platos, setPlatos] = useState('')
  const [total, setTotal] = useState('')
  const [manual, setManual] = useState({}) // insumoId -> texto escrito a mano (pisa el cálculo automático)
  const [guardado, setGuardado] = useState({ existente: null, previos: {} })
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)
  const [exito, setExito] = useState(null)

  const { existente, previos } = guardado

  // ¿Ya hay cierre en esa fecha? Primero en la lista recibida (últimos 30); si no está,
  // se consulta la fecha puntual. También se trae qué insumos se gastaron y a qué precios.
  const enLista = useMemo(
    () => cierres.find((c) => String(c.fecha).slice(0, 10) === fecha) ?? null,
    [cierres, fecha]
  )

  useEffect(() => {
    setGuardado({ existente: enLista, previos: {} })
    if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) return

    let activo = true
    Promise.all([
      enLista
        ? { data: enLista }
        : supabase.from('ventas_diarias').select('*').eq('fecha', fecha).maybeSingle(),
      supabase
        .from('cierre_consumos')
        .select('insumo_id, cantidad, reserva_unit, costo_unit')
        .eq('fecha', fecha),
    ])
      .then(([v, c]) => {
        if (!activo) return
        setGuardado({
          existente: v.data ?? enLista,
          previos: Object.fromEntries((c.data ?? []).map((x) => [String(x.insumo_id), x])),
        })
      })
      .catch(() => { })
    return () => {
      activo = false
    }
  }, [fecha, enLista])

  // Precarga lo ya guardado solo al cambiar de fecha o cuando aparece el cierre;
  // no pisa lo que se está escribiendo en recargas posteriores.
  const cargadoPara = useRef(null)
  useEffect(() => {
    const clave = `${fecha}|${existente?.id ?? existente?.fecha ?? 'nuevo'}|${Object.keys(previos).length}`
    if (cargadoPara.current === clave) return
    cargadoPara.current = clave
    setPlatos(existente ? String(existente.platos_vendidos ?? '') : '')
    setTotal(existente ? String(existente.total_vendido ?? '') : '')
    setManual({})
  }, [fecha, existente, previos])

  const platosNum = platos === '' ? NaN : Number(platos)
  const totalNum = total === '' ? NaN : Number(total)
  const platosValidos = Number.isInteger(platosNum) && platosNum >= 0
  const n = platosValidos ? platosNum : 0
  const sinCambios = Boolean(existente) && n === Number(existente.platos_vendidos)

  // Cantidad gastada de un insumo: lo escrito a mano > lo ya guardado > consumo_por_plato × platos.
  function cantidadDe(insumo) {
    const k = String(insumo.id)
    if (k in manual) return manual[k]
    const guardada = previos[k]?.cantidad
    const porPlato = Number(insumo.consumo_por_plato ?? 0)
    if (guardada !== undefined && (porPlato === 0 || sinCambios)) return String(guardada)
    if (porPlato > 0) return n > 0 ? String(redondear2(porPlato * n)) : ''
    return ''
  }

  const filas = insumos.map((insumo) => {
    const prev = previos[String(insumo.id)]
    const texto = cantidadDe(insumo)
    const cant = aCantidad(texto)
    // Si ese día ya se había gastado, se conservan los precios de entonces (igual que el servidor).
    const reservaU = prev ? Number(prev.reserva_unit) : Number(insumo.precio_reposicion ?? 0)
    const costoU = prev ? Number(prev.costo_unit) : Number(insumo.costo_unitario ?? 0)
    const delta = cant - Number(prev?.cantidad ?? 0)
    return {
      insumo,
      texto,
      cant,
      reserva: cant * reservaU,
      costo: cant * costoU,
      delta,
      restante: Number(insumo.stock_actual ?? 0) - delta,
      auto: Number(insumo.consumo_por_plato ?? 0) > 0,
    }
  })
  const conRegla = filas.filter((f) => f.auto)
  const otros = filas.filter((f) => !f.auto)

  const reserva = filas.reduce((acc, f) => acc + f.reserva, 0)
  const costoReal = filas.reduce((acc, f) => acc + f.costo, 0)
  const margen = reserva - costoReal
  const libre = Number.isFinite(totalNum) ? totalNum - reserva : null
  const precioPromedio = platosValidos && n > 0 && totalNum >= 0 ? totalNum / n : null
  const negativos = filas.filter((f) => f.delta > 0 && f.restante < 0)

  function limpiarAvisos() {
    setError(null)
    setExito(null)
  }

  function cambiarCantidad(clave, texto) {
    setManual((previo) => ({ ...previo, [clave]: texto }))
    limpiarAvisos()
  }

  async function enviar(evento) {
    evento.preventDefault()
    if (guardando) return
    limpiarAvisos()

    if (!fecha) return setError('Selecciona la fecha del cierre.')
    if (fecha > hoyISO()) return setError('No puedes registrar un cierre con fecha futura.')
    if (!platosValidos) return setError('Los platos vendidos deben ser un número entero (0 o más).')
    if (!(totalNum >= 0)) return setError('Ingresa el total vendido (no puede ser negativo).')
    if (existente && insumos.length === 0) {
      return setError('Espera a que carguen los insumos e inténtalo de nuevo.')
    }

    if (negativos.length > 0) {
      const seguir = window.confirm(
        `Estos insumos quedarían en negativo: ${negativos
          .map((f) => `${f.insumo.nombre} (${num(f.restante)})`)
          .join(', ')}. ¿Falta registrar una compra? ¿Guardar el cierre igual?`
      )
      if (!seguir) return
    }

    setGuardando(true)
    try {
      const { encolado } = await enviarOEncolar('cierre', {
        p_fecha: fecha,
        p_platos: platosNum,
        p_total: totalNum,
        p_consumos: filas
          .filter((f) => f.cant > 0)
          .map((f) => ({ insumo_id: f.insumo.id, cantidad: redondear2(f.cant) })),
      })

      setExito(
        encolado
          ? 'Cierre guardado sin conexión. Se enviará automáticamente al recuperar internet.'
          : `Cierre guardado: reserva ${bs(reserva)} · margen ${bs(margen)} · libre ${bs(libre ?? 0)}.`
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
            onFecha(e.target.value)
            limpiarAvisos()
          }}
          required
        />
        {existente && (
          <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-700">
            <Icono nombre="alerta" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Ya existe un cierre para esta fecha ({num(existente.platos_vendidos)} platos). Al guardar
            se actualizará y el stock se ajustará solo por la diferencia.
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
            placeholder="35"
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
            placeholder="980.00"
            value={total}
            onChange={(e) => {
              setTotal(e.target.value)
              limpiarAvisos()
            }}
            required
          />
        </div>
      </div>
      {precioPromedio !== null && (
        <p className="-mt-2 text-xs text-slate-500">Venta promedio: {bs(precioPromedio)} por plato.</p>
      )}

      <div>
        <p className="label">Insumos gastados hoy</p>
        {insumos.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-500">
            Todavía no hay insumos. Agrégalos en la pestaña Stock para que el cierre los descuente.
          </p>
        ) : (
          <div className="space-y-2">
            {conRegla.length > 0 && (
              <ul className="divide-y divide-slate-100 rounded-xl border border-brand-100 px-3">
                {conRegla.map((f) => (
                  <FilaInsumo key={f.insumo.id} f={f} onCambiar={cambiarCantidad} />
                ))}
              </ul>
            )}
            {otros.length > 0 && (
              <details
                className="rounded-xl border border-slate-200 px-3"
                open={conRegla.length === 0 || otros.some((f) => f.cant > 0)}
              >
                <summary className="cursor-pointer py-2.5 text-sm font-medium text-slate-600">
                  {conRegla.length > 0 ? 'Otros insumos (anota solo los que usaste)' : 'Insumos'}
                </summary>
                <ul className="divide-y divide-slate-100">
                  {otros.map((f) => (
                    <FilaInsumo key={f.insumo.id} f={f} onCambiar={cambiarCantidad} />
                  ))}
                </ul>
              </details>
            )}
            {conRegla.length > 0 && (
              <p className="text-xs text-slate-500">
                Los de arriba se calculan solos con los platos; puedes corregir la cantidad.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="space-y-1.5 rounded-xl bg-brand-50 px-4 py-3 text-sm">
        <Fila etiqueta="Reserva para insumos (descontar)" valor={bs(reserva)} />
        <Fila etiqueta="Costo real de los insumos" valor={bs(costoReal)} />
        <Fila
          etiqueta="Margen (reserva − costo)"
          valor={bs(margen)}
          color={margen >= 0 ? 'text-emerald-600' : 'text-red-600'}
        />
        <div className="flex items-center justify-between border-t border-brand-200 pt-1.5">
          <span className="font-semibold text-slate-700">Queda libre</span>
          <strong className={libre !== null && libre < 0 ? 'text-red-600' : 'text-slate-900'}>
            {libre === null ? '—' : bs(libre)}
          </strong>
        </div>
        <p className="pt-1 text-xs text-slate-500">
          Libre = total vendido − reserva para insumos. La reserva queda guardada para reponer.
        </p>
        {negativos.length > 0 && (
          <p className="flex items-start gap-1.5 text-xs font-medium text-red-600">
            <Icono nombre="alerta" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Quedarían en negativo: {negativos.map((f) => f.insumo.nombre).join(', ')}. Revisa si falta
            registrar una compra.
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

      <button type="submit" className="btn-primary" disabled={guardando}>
        {guardando ? 'Guardando…' : existente ? 'Actualizar cierre' : 'Guardar cierre del día'}
      </button>
    </form>
  )
}

function FilaInsumo({ f, onCambiar }) {
  const { insumo, texto, cant, reserva, restante, delta } = f
  const enNegativo = delta > 0 && restante < 0
  return (
    <li className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800">{insumo.nombre}</p>
        <p className={`text-xs ${enNegativo ? 'font-medium text-red-600' : 'text-slate-500'}`}>
          {cant > 0
            ? `Descuenta ${bs(reserva)} · quedan ${num(restante)}`
            : `Stock: ${num(insumo.stock_actual)} ${insumo.unidad ?? ''}`}
        </p>
      </div>
      <input
        className="input w-24 px-2 py-2 text-right"
        type="number"
        inputMode="decimal"
        min="0"
        step="any"
        placeholder="0"
        aria-label={`${insumo.nombre} gastados`}
        value={texto}
        onChange={(e) => onCambiar(String(insumo.id), e.target.value)}
      />
    </li>
  )
}

function Fila({ etiqueta, valor, color = 'text-slate-800' }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-slate-600">{etiqueta}</span>
      <span className={`font-semibold ${color}`}>{valor}</span>
    </div>
  )
}

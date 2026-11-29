import { useMemo, useRef, useState } from 'react'
import { useOffline } from '../context/OfflineContext'
import { bs, bsUnidad, hoyISO, num } from '../lib/format'
import { enviarOEncolar, nuevoId } from '../lib/offline'
import { mensajeError } from '../lib/errores'
import Icono from './Iconos'

// Función (no constante): la fecha se calcula al usarla, no al cargar el módulo.
const formVacio = (fecha = hoyISO(), insumoId = '') => ({
  fecha,
  insumoId,
  cantidad: insumoId ? '1' : '', // con un atajo "Comprar ahora" se propone 1 paquete
  costoTotal: '',
})

const redondear2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

export default function FormCompra({ insumos = [], insumoInicial = '', onGuardado }) {
  const { refrescarPendientes } = useOffline()
  const [form, setForm] = useState(() => formVacio(hoyISO(), insumoInicial))
  const [modo, setModo] = useState('paquetes') // 'paquetes' | 'unidades' (solo si el insumo tiene paquete > 1)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)
  const [exito, setExito] = useState(null)
  // Un id por intento de registro: un reintento no duplica la compra en el servidor.
  const idEnvio = useRef(null)

  const insumo = useMemo(
    () => insumos.find((i) => String(i.id) === String(form.insumoId)),
    [insumos, form.insumoId]
  )

  const paquete = Math.max(1, Number(insumo?.unidades_por_paquete ?? 1))
  const modoEfectivo = paquete > 1 ? modo : 'unidades'
  const unidadTexto = insumo?.unidad ?? 'unidad(es)'

  // Number('') === 0: un campo vacío no debe contar como "0".
  const cantidadNum = form.cantidad === '' ? NaN : Number(form.cantidad)
  const costoNum = form.costoTotal === '' ? NaN : Number(form.costoTotal)
  const unidadesNum = modoEfectivo === 'paquetes' ? cantidadNum * paquete : cantidadNum
  const costoPorUnidad = unidadesNum > 0 && costoNum >= 0 ? costoNum / unidadesNum : null

  // Lo que costaría comprar esa cantidad al costo promedio actual (atajo para no escribirlo).
  const costoActual = Number(insumo?.costo_unitario ?? 0)
  const costoHabitual =
    insumo && costoActual > 0 && unidadesNum > 0 ? redondear2(costoActual * unidadesNum) : null

  // Misma fórmula que el trigger de la base de datos (costo promedio ponderado).
  const proyeccion = useMemo(() => {
    if (!insumo || costoPorUnidad === null) return null
    const stock = Number(insumo.stock_actual ?? 0)
    const base = Math.max(stock, 0)
    return {
      nuevoStock: stock + unidadesNum,
      nuevoCosto: (base * costoActual + costoNum) / (base + unidadesNum),
    }
  }, [insumo, costoPorUnidad, unidadesNum, costoNum, costoActual])

  const desviacion =
    costoPorUnidad !== null && costoActual > 0 ? costoPorUnidad / costoActual - 1 : null
  const precioSospechoso = desviacion !== null && Math.abs(desviacion) > 0.5

  function cambiar(campo, valor) {
    setForm((previo) => ({ ...previo, [campo]: valor }))
    setError(null)
    setExito(null)
  }

  async function enviar(evento) {
    evento.preventDefault()
    if (guardando) return
    setError(null)
    setExito(null)

    if (!form.insumoId) return setError('Selecciona el insumo que compraste.')
    if (!(unidadesNum > 0)) {
      return setError(
        modoEfectivo === 'paquetes'
          ? 'Los paquetes deben ser mayores a 0.'
          : 'Las unidades deben ser mayores a 0.'
      )
    }
    if (!(costoNum >= 0)) return setError('Ingresa el costo total (no puede ser negativo).')
    if (!form.fecha) return setError('Selecciona la fecha de la compra.')
    if (form.fecha > hoyISO()) return setError('La fecha de la compra no puede ser futura.')

    setGuardando(true)
    try {
      idEnvio.current ??= nuevoId()
      const { encolado } = await enviarOEncolar('compra', {
        client_id: idEnvio.current,
        fecha: form.fecha,
        insumo_id: Number(form.insumoId),
        unidades: unidadesNum,
        costo_total: costoNum,
      })
      idEnvio.current = null

      setExito(
        encolado
          ? 'Guardado sin conexión. Se enviará automáticamente al recuperar internet.'
          : `Compra registrada: ${num(unidadesNum)} ${insumo?.unidad ?? 'unidad(es)'} de ${insumo?.nombre ?? 'insumo'}.`
      )
      if (encolado) refrescarPendientes()
      setForm(formVacio(form.fecha))
      onGuardado?.()
    } catch (err) {
      // idEnvio se conserva: un reintento reutiliza el mismo id.
      setError(mensajeError(err, 'No se pudo registrar la compra.'))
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

      {paquete > 1 && (
        <div
          className="flex gap-1 rounded-xl bg-brand-100 p-1"
          role="group"
          aria-label="Comprar por paquetes o por unidades"
        >
          {[
            ['paquetes', `Por paquetes (${num(paquete)} u)`],
            ['unidades', 'Por unidades'],
          ].map(([id, texto]) => (
            <button
              key={id}
              type="button"
              onClick={() => setModo(id)}
              aria-pressed={modoEfectivo === id}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                modoEfectivo === id ? 'bg-white text-brand-700 shadow-sm' : 'text-brand-700/70'
              }`}
            >
              {texto}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="compra-cantidad">
            {modoEfectivo === 'paquetes' ? 'Paquetes' : `Unidades${insumo ? ` (${unidadTexto})` : ''}`}
          </label>
          <input
            id="compra-cantidad"
            className="input"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder={modoEfectivo === 'paquetes' ? '1' : '400'}
            value={form.cantidad}
            onChange={(e) => cambiar('cantidad', e.target.value)}
            required
          />
          {modoEfectivo === 'paquetes' && unidadesNum > 0 && (
            <p className="mt-1 text-xs text-slate-500">
              = {num(unidadesNum)} {unidadTexto}
            </p>
          )}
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
          {costoHabitual !== null && form.costoTotal === '' && (
            <button
              type="button"
              onClick={() => cambiar('costoTotal', String(costoHabitual))}
              className="mt-1.5 rounded-lg bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-700"
            >
              Costo habitual: {bs(costoHabitual)}
            </button>
          )}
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
          max={hoyISO()}
          value={form.fecha}
          onChange={(e) => cambiar('fecha', e.target.value)}
          required
        />
      </div>

      {costoPorUnidad !== null && (
        <div className="space-y-1 rounded-xl bg-brand-50 px-4 py-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">Costo por unidad</span>
            <strong className="text-brand-700">{bsUnidad(costoPorUnidad)}</strong>
          </div>
          {insumo && proyeccion && (
            <>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Costo promedio: {bsUnidad(insumo.costo_unitario)} →</span>
                <span className="font-semibold text-slate-700">{bsUnidad(proyeccion.nuevoCosto)}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Stock: {num(insumo.stock_actual)} →</span>
                <span className="font-semibold text-slate-700">
                  {num(proyeccion.nuevoStock)} {insumo.unidad}
                </span>
              </div>
            </>
          )}
        </div>
      )}

      {precioSospechoso && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0" />
          Este precio por unidad es {Math.round(Math.abs(desviacion) * 100)}%{' '}
          {desviacion > 0 ? 'más caro' : 'más barato'} que el costo actual. Revisa que las cantidades
          y el costo total estén bien escritos.
        </p>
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

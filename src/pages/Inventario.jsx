import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useInsumos } from '../hooks/useInsumos'
import { useOffline } from '../context/OfflineContext'
import { bs, bsUnidad, num } from '../lib/format'
import { esInsumoPlatos } from '../lib/constants'
import { mensajeError } from '../lib/errores'
import {
  costoPaqueteDesdeUnitario,
  costoUnitarioDesdePaquete,
  sugerirReposicion,
} from '../lib/insumos'
import Card from '../components/Card'
import Icono from '../components/Iconos'
import Modal from '../components/Modal'

const VACIO = {
  id: null,
  nombre: '',
  unidad: 'unidad',
  unidades_por_paquete: '1',
  costo_paquete: '', // precio del paquete: de aquí sale el costo por unidad
  costo_unitario_original: 0, // solo al editar: costo promedio vigente
  costoTocado: false, // ¿el usuario escribió el precio del paquete?
  precio_reposicion: '', // "descontar" por unidad
  reposicionTocada: false, // si no lo escribió, se sugiere solo
  consumo_por_plato: '', // cuánto se gasta por plato vendido (vacío = 0)
  stock_minimo: '', // vacío = 20 % de un paquete
  paquetes: '1', // solo al crear: paquetes que hay hoy
  comoCompra: true, // solo al crear: registrar ese stock como compra
}

export default function Inventario() {
  const { insumos, cargando, error, desdeCache, guardarInsumo, ajustarStock, eliminarInsumo } =
    useInsumos()
  const { online } = useOffline()

  const [busqueda, setBusqueda] = useState('')
  const [modalInsumo, setModalInsumo] = useState(false)
  const [modalAjuste, setModalAjuste] = useState(null)
  const [form, setForm] = useState(VACIO)
  const [stockNuevo, setStockNuevo] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [mensaje, setMensaje] = useState(null)
  const [errorForm, setErrorForm] = useState(null)

  const filtrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    if (!texto) return insumos
    return insumos.filter((i) => i.nombre.toLowerCase().includes(texto))
  }, [insumos, busqueda])

  const resumen = useMemo(
    () => ({
      total: insumos.length,
      bajos: insumos.filter((i) => Number(i.stock_actual) <= Number(i.stock_minimo ?? 0)).length,
      // Un stock negativo (error de registro) no debe restar valor al inventario.
      valor: insumos.reduce(
        (acc, i) => acc + Math.max(Number(i.stock_actual ?? 0), 0) * Number(i.costo_unitario ?? 0),
        0
      ),
    }),
    [insumos]
  )

  const editando = Boolean(form.id)
  const editandoPlatos = editando && esInsumoPlatos(form)

  // ---- Todo lo que se calcula solo ------------------------------------------
  // Se escribe el precio del PAQUETE; el costo por unidad (por mayor) sale de dividirlo.
  const paquete = Math.max(1, Math.round(Number(form.unidades_por_paquete)) || 1)
  const usaCostoEscrito = form.costoTocado || !editando
  // Al editar sin tocar el precio, se muestra el vigente (costo promedio) sin modificarlo.
  const costoPaqueteTexto = usaCostoEscrito
    ? form.costo_paquete
    : String(costoPaqueteDesdeUnitario(form.costo_unitario_original, paquete))
  const costoPaqueteNum = costoPaqueteTexto === '' ? NaN : Number(costoPaqueteTexto)
  const costoUnitario = usaCostoEscrito
    ? costoUnitarioDesdePaquete(costoPaqueteNum, paquete)
    : Number(form.costo_unitario_original)

  // "Descontar": si no se escribe, se sugiere el costo redondeado hacia arriba a 10 centavos.
  const reposicionSugerida = costoUnitario ? sugerirReposicion(costoUnitario) : null
  const reposicionTexto = form.reposicionTocada
    ? form.precio_reposicion
    : reposicionSugerida !== null
      ? String(reposicionSugerida)
      : ''
  // Margen = lo que se descuenta − lo que cuesta (ganancia sobre el insumo).
  const margen =
    costoUnitario != null && reposicionTexto !== '' ? Number(reposicionTexto) - costoUnitario : null

  const minimoAuto = Math.ceil(paquete * 0.2)
  const paquetesNum = form.paquetes === '' ? 0 : Number(form.paquetes)
  const stockInicial = Number.isFinite(paquetesNum) ? paquetesNum * paquete : 0
  const totalInicial = Number.isFinite(paquetesNum) && costoPaqueteNum >= 0 ? paquetesNum * costoPaqueteNum : 0

  function abrirNuevo() {
    setForm(VACIO)
    setErrorForm(null)
    setModalInsumo(true)
  }

  function abrirEditar(insumo) {
    const porPlato = Number(insumo.consumo_por_plato ?? 0)
    setForm({
      ...VACIO,
      id: insumo.id,
      nombre: insumo.nombre ?? '',
      unidad: insumo.unidad ?? 'unidad',
      unidades_por_paquete: String(insumo.unidades_por_paquete ?? 1),
      costo_unitario_original: Number(insumo.costo_unitario ?? 0),
      precio_reposicion: String(insumo.precio_reposicion ?? ''),
      reposicionTocada: true, // se respeta el valor guardado
      consumo_por_plato: porPlato > 0 ? String(porPlato) : '',
      stock_minimo: String(insumo.stock_minimo ?? ''),
    })
    setErrorForm(null)
    setModalInsumo(true)
  }

  function abrirAjuste(insumo) {
    setModalAjuste(insumo)
    setStockNuevo(String(insumo.stock_actual ?? 0))
    setErrorForm(null)
  }

  function validar() {
    const nombre = form.nombre.trim()
    if (!nombre) return 'El nombre es obligatorio.'

    const repetido = insumos.some(
      (i) => i.id !== form.id && i.nombre.trim().toLowerCase() === nombre.toLowerCase()
    )
    if (repetido) return 'Ya existe un insumo con ese nombre.'

    if (!(Number(form.unidades_por_paquete) >= 1)) {
      return 'Las unidades por paquete deben ser al menos 1.'
    }
    if (usaCostoEscrito && !(costoPaqueteNum >= 0)) {
      return 'Escribe el precio del paquete (0 o más).'
    }

    const numeros = [
      [reposicionTexto, 'El monto a descontar'],
      [form.stock_minimo, 'El stock mínimo'],
      [form.consumo_por_plato, 'El gasto por plato'],
      ...(editando ? [] : [[form.paquetes, 'Los paquetes']]),
    ]
    for (const [valor, etiqueta] of numeros) {
      if (valor === '') continue
      const n = Number(valor)
      if (!Number.isFinite(n) || n < 0) return `${etiqueta} no puede ser negativo.`
    }
    return null
  }

  async function guardar(evento) {
    evento.preventDefault()
    if (guardando) return
    setErrorForm(null)

    const problema = validar()
    if (problema) return setErrorForm(problema)
    if (!online) return setErrorForm('Necesitas internet para crear o editar insumos.')

    setGuardando(true)
    try {
      await guardarInsumo({
        id: form.id,
        nombre: form.nombre,
        unidad: form.unidad,
        unidades_por_paquete: paquete,
        // Al editar sin tocar el precio se omite (undefined) para no pisar el costo promedio.
        costo_unitario: usaCostoEscrito ? (costoUnitario ?? 0) : undefined,
        precio_reposicion: reposicionTexto,
        stock_minimo: form.stock_minimo === '' ? minimoAuto : form.stock_minimo,
        consumo_por_plato: form.consumo_por_plato,
        paquetes: form.paquetes,
        costo_paquete: costoPaqueteNum,
        registrar_compra: form.comoCompra,
      })
      setModalInsumo(false)
      setMensaje(form.id ? 'Insumo actualizado.' : 'Insumo agregado al inventario.')
    } catch (err) {
      setErrorForm(mensajeError(err, 'No se pudo guardar el insumo.'))
    } finally {
      setGuardando(false)
    }
  }

  async function aplicarAjuste(evento) {
    evento.preventDefault()
    if (guardando) return
    setErrorForm(null)
    const valor = stockNuevo === '' ? NaN : Number(stockNuevo)
    if (!Number.isFinite(valor) || valor < 0) {
      return setErrorForm('El stock debe ser un número mayor o igual a 0.')
    }

    setGuardando(true)
    try {
      const { encolado } = await ajustarStock(modalAjuste.id, valor)
      setModalAjuste(null)
      setMensaje(
        encolado
          ? 'Ajuste guardado sin conexión. Se enviará al recuperar internet.'
          : 'Stock ajustado correctamente.'
      )
    } catch (err) {
      setErrorForm(mensajeError(err, 'No se pudo ajustar el stock.'))
    } finally {
      setGuardando(false)
    }
  }

  async function borrar(insumo) {
    const confirmado = window.confirm(
      `¿Borrar "${insumo.nombre}"? Esta acción no se puede deshacer.`
    )
    if (!confirmado) return
    try {
      await eliminarInsumo(insumo.id)
      setMensaje('Insumo eliminado.')
    } catch (err) {
      window.alert(mensajeError(err, 'No se pudo eliminar el insumo.'))
    }
  }

  const valorAjuste = stockNuevo === '' ? NaN : Number(stockNuevo)
  const deltaAjuste = Number.isFinite(valorAjuste)
    ? valorAjuste - Number(modalAjuste?.stock_actual ?? 0)
    : null

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Inventario</h1>
          <p className="text-sm text-slate-500">Tus insumos, cuánto cuestan y cuánto descontar.</p>
        </div>
        <button
          type="button"
          onClick={abrirNuevo}
          className="flex shrink-0 items-center gap-1 rounded-xl bg-brand-500 px-3 py-2.5 text-sm font-semibold text-white shadow-sm"
        >
          <Icono nombre="mas" className="h-4 w-4" />
          Insumo
        </button>
      </div>

      {desdeCache && (
        <p className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <Icono nombre="nube" className="h-3.5 w-3.5" />
          Sin conexión: mostrando la última lista guardada en el celular.
        </p>
      )}

      <div className="grid grid-cols-3 gap-2">
        <Resumen etiqueta="Insumos" valor={num(resumen.total)} />
        <Resumen etiqueta="Stock bajo" valor={num(resumen.bajos)} alerta={resumen.bajos > 0} />
        <Resumen etiqueta="Valor" valor={bs(resumen.valor)} />
      </div>

      <div className="relative">
        <Icono
          nombre="buscar"
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        />
        <input
          className="input pl-9"
          placeholder="Buscar insumo…"
          aria-label="Buscar insumo"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      {mensaje && (
        <p className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          <Icono nombre="check" className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{mensaje}</span>
          <button type="button" onClick={() => setMensaje(null)} aria-label="Cerrar aviso">
            <Icono nombre="cerrar" className="h-4 w-4" />
          </button>
        </p>
      )}

      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {cargando && insumos.length === 0 ? (
        <p className="text-sm text-slate-500">Cargando inventario…</p>
      ) : filtrados.length === 0 ? (
        <Card>
          <p className="text-sm text-slate-500">
            {insumos.length === 0
              ? 'Todavía no hay insumos. Agrega el primero con el botón "Insumo".'
              : 'No se encontraron insumos con esa búsqueda.'}
          </p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {filtrados.map((insumo) => {
            const stock = Number(insumo.stock_actual)
            const negativo = stock < 0
            const bajo = stock <= Number(insumo.stock_minimo ?? 0)
            const costo = Number(insumo.costo_unitario ?? 0)
            const margenInsumo = Number(insumo.precio_reposicion ?? 0) - costo
            const porPlato = Number(insumo.consumo_por_plato ?? 0)
            const costoPaquete = costoPaqueteDesdeUnitario(costo, insumo.unidades_por_paquete)
            return (
              <li key={insumo.id} className="card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{insumo.nombre}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Costo {bsUnidad(costo)} · Descuenta {bsUnidad(insumo.precio_reposicion)}
                    </p>
                    <p
                      className={`text-xs font-semibold ${margenInsumo < 0 ? 'text-red-600' : 'text-emerald-600'}`}
                    >
                      Margen {bsUnidad(margenInsumo)} por unidad
                      {margenInsumo < 0 ? ' · sube el descuento' : ''}
                    </p>
                    {porPlato > 0 && (
                      <p className="text-xs text-brand-700">
                        Se descuenta solo: {num(porPlato)} por plato vendido
                      </p>
                    )}
                  </div>
                  <span
                    className={`badge shrink-0 ${negativo || bajo
                        ? 'bg-red-100 text-red-700'
                        : 'bg-emerald-100 text-emerald-700'
                      }`}
                  >
                    {negativo ? 'Stock negativo' : bajo ? 'Stock bajo' : 'OK'}
                  </span>
                </div>

                <div className="mt-3 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-2xl font-bold text-slate-900">
                      {num(insumo.stock_actual)}{' '}
                      <span className="text-sm font-medium text-slate-500">{insumo.unidad}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      Mínimo {num(insumo.stock_minimo)} · Paquete {num(insumo.unidades_por_paquete)}
                      {Number(insumo.unidades_por_paquete) > 1 && costoPaquete > 0
                        ? ` (${bs(costoPaquete)})`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(bajo || negativo) && (
                      <Link
                        to={`/compras?insumo=${insumo.id}`}
                        className="rounded-xl bg-brand-500 px-3 py-2 text-xs font-semibold text-white"
                      >
                        Comprar
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => abrirAjuste(insumo)}
                      className="rounded-xl bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700"
                    >
                      Ajustar
                    </button>
                    <button
                      type="button"
                      onClick={() => abrirEditar(insumo)}
                      className="rounded-xl bg-slate-100 p-2 text-slate-600"
                      aria-label={`Editar ${insumo.nombre}`}
                    >
                      <Icono nombre="editar" className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => borrar(insumo)}
                      className="rounded-xl bg-red-50 p-2 text-red-500"
                      aria-label={`Borrar ${insumo.nombre}`}
                    >
                      <Icono nombre="basura" className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Modal
        abierto={modalInsumo}
        titulo={editando ? 'Editar insumo' : 'Nuevo insumo'}
        onCerrar={() => setModalInsumo(false)}
      >
        <form onSubmit={guardar} className="space-y-3">
          <Campo
            id="insumo-nombre"
            etiqueta="Nombre"
            placeholder="Platos normales"
            valor={form.nombre}
            onChange={(v) => setForm({ ...form, nombre: v })}
            disabled={editandoPlatos}
            ayuda={
              editandoPlatos
                ? 'Este insumo lo usa el panel para calcular cuántos días alcanzan: su nombre no se cambia.'
                : null
            }
          />

          <div className="grid grid-cols-2 gap-3">
            <Campo
              id="insumo-costo-paquete"
              etiqueta="Precio del paquete (Bs)"
              tipo="number"
              valor={costoPaqueteTexto}
              onChange={(v) => setForm({ ...form, costo_paquete: v, costoTocado: true })}
              placeholder="165"
            />
            <Campo
              id="insumo-paquete"
              etiqueta="Unidades por paquete"
              tipo="number"
              valor={form.unidades_por_paquete}
              onChange={(v) => setForm({ ...form, unidades_por_paquete: v })}
              placeholder="400"
            />
            <Campo
              id="insumo-reposicion"
              etiqueta="Descontar por unidad (Bs)"
              tipo="number"
              valor={reposicionTexto}
              onChange={(v) => setForm({ ...form, precio_reposicion: v, reposicionTocada: true })}
              placeholder="0.50"
              ayuda={!form.reposicionTocada && reposicionSugerida !== null ? 'Sugerido; puedes cambiarlo.' : null}
            />
            <Campo
              id="insumo-unidad"
              etiqueta="Se cuenta en"
              valor={form.unidad}
              onChange={(v) => setForm({ ...form, unidad: v })}
              placeholder="unidad / par / litro"
            />
          </div>

          <div className="space-y-1.5 rounded-xl bg-brand-50 px-4 py-3 text-sm">
            <FilaCalculo
              etiqueta="Costo por unidad (por mayor)"
              valor={costoUnitario != null ? bsUnidad(costoUnitario) : '—'}
            />
            <FilaCalculo
              etiqueta="Margen por unidad (ganancia)"
              valor={margen !== null ? bsUnidad(margen) : '—'}
              color={margen !== null && margen < 0 ? 'text-red-600' : 'text-emerald-600'}
            />
            <p className="text-xs text-slate-500">
              {usaCostoEscrito && paquete > 1 && costoPaqueteNum >= 0
                ? `${bs(costoPaqueteNum)} ÷ ${num(paquete)} = ${bsUnidad(costoUnitario)} por unidad. `
                : ''}
              Margen = lo que descuentas − lo que te cuesta.
            </p>
            {margen !== null && margen < 0 && (
              <p className="flex items-start gap-1.5 text-xs font-medium text-red-600">
                <Icono nombre="alerta" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Descuentas menos de lo que cuesta: al reponer te faltaría plata.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Campo
              id="insumo-por-plato"
              etiqueta="Se gasta por plato"
              tipo="number"
              valor={form.consumo_por_plato}
              onChange={(v) => setForm({ ...form, consumo_por_plato: v })}
              placeholder="0"
              ayuda="Déjalo en 0 si no depende de los platos: lo anotas al cerrar."
            />
            <Campo
              id="insumo-minimo"
              etiqueta="Avisar cuando queden"
              tipo="number"
              valor={form.stock_minimo}
              onChange={(v) => setForm({ ...form, stock_minimo: v })}
              placeholder={String(minimoAuto)}
              ayuda="Vacío = 20 % de un paquete."
            />
          </div>

          {!editando && (
            <div className="space-y-2 rounded-xl border border-brand-100 px-3 py-3">
              <Campo
                id="insumo-paquetes"
                etiqueta="Paquetes que tienes hoy"
                tipo="number"
                valor={form.paquetes}
                onChange={(v) => setForm({ ...form, paquetes: v })}
                ayuda={`= ${num(stockInicial)} ${form.unidad || 'unidad'} de stock inicial`}
              />
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-orange-500"
                  checked={form.comoCompra}
                  onChange={(e) => setForm({ ...form, comoCompra: e.target.checked })}
                />
                <span>
                  Registrar como compra de hoy ({bs(totalInicial)}). Ya no la anotas en Compras.
                </span>
              </label>
            </div>
          )}

          {editando && (
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
              El stock no se edita aquí: cambia con compras y cierres, o con "Ajustar" (conteo
              físico). Si no cambias el precio del paquete se conserva el costo promedio actual.
            </p>
          )}

          {errorForm && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{errorForm}</p>
          )}

          <button type="submit" className="btn-primary" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar insumo'}
          </button>
        </form>
      </Modal>

      <Modal
        abierto={Boolean(modalAjuste)}
        titulo={`Ajustar stock${modalAjuste ? ` · ${modalAjuste.nombre}` : ''}`}
        onCerrar={() => setModalAjuste(null)}
      >
        <form onSubmit={aplicarAjuste} className="space-y-3">
          <p className="text-sm text-slate-600">
            Escribe la cantidad real que hay hoy. La diferencia se registra como ajuste de
            inventario.
          </p>
          <div>
            <label className="label" htmlFor="ajuste-stock">
              Stock real ({modalAjuste?.unidad ?? 'unidad'})
            </label>
            <input
              id="ajuste-stock"
              className="input"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={stockNuevo}
              onChange={(e) => setStockNuevo(e.target.value)}
              required
            />
            {deltaAjuste !== null && modalAjuste && (
              <p className="mt-1 text-xs text-slate-500">
                Sistema: {num(modalAjuste.stock_actual)} →{' '}
                <span
                  className={`font-semibold ${deltaAjuste === 0
                      ? 'text-slate-600'
                      : deltaAjuste > 0
                        ? 'text-emerald-600'
                        : 'text-red-600'
                    }`}
                >
                  {deltaAjuste === 0
                    ? 'sin cambios'
                    : `${deltaAjuste > 0 ? '+' : '−'}${num(Math.abs(deltaAjuste))}`}
                </span>
              </p>
            )}
          </div>

          {errorForm && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{errorForm}</p>
          )}

          <button type="submit" className="btn-primary" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar ajuste'}
          </button>
        </form>
      </Modal>
    </div>
  )
}

function Resumen({ etiqueta, valor, alerta }) {
  return (
    <div className={`card px-3 py-2.5 ${alerta ? 'border-red-200 bg-red-50' : ''}`}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{etiqueta}</p>
      <p className={`truncate text-sm font-bold ${alerta ? 'text-red-700' : 'text-slate-900'}`}>
        {valor}
      </p>
    </div>
  )
}

function FilaCalculo({ etiqueta, valor, color = 'text-brand-700' }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-slate-600">{etiqueta}</span>
      <strong className={color}>{valor}</strong>
    </div>
  )
}

function Campo({ id, etiqueta, valor, onChange, tipo = 'text', placeholder, ayuda, disabled }) {
  return (
    <div>
      <label className="label" htmlFor={id}>
        {etiqueta}
      </label>
      <input
        id={id}
        className="input"
        type={tipo}
        inputMode={tipo === 'number' ? 'decimal' : undefined}
        min={tipo === 'number' ? '0' : undefined}
        step={tipo === 'number' ? 'any' : undefined}
        placeholder={placeholder}
        value={valor}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
      {ayuda && <p className="mt-1 text-xs text-slate-500">{ayuda}</p>}
    </div>
  )
}

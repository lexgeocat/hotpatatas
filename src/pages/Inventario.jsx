import { useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useInsumos } from '../hooks/useInsumos'
import { useOffline } from '../context/OfflineContext'
import { bs, num } from '../lib/format'
import { esInsumoPlatos } from '../lib/constants'
import { mensajeError } from '../lib/errores'
import Card from '../components/Card'
import Icono from '../components/Iconos'
import Modal from '../components/Modal'

const VACIO = {
  id: null,
  nombre: '',
  unidad: 'unidad',
  unidades_por_paquete: '1',
  costo_unitario: '',
  precio_reposicion: '',
  stock_actual: '',
  stock_minimo: '',
}

const CAMPOS_NUMERICOS = [
  ['unidades_por_paquete', 'Las unidades por paquete'],
  ['costo_unitario', 'El costo unitario'],
  ['precio_reposicion', 'El precio de reposición'],
  ['stock_minimo', 'El stock mínimo'],
  ['stock_actual', 'El stock inicial'],
]

export default function Inventario() {
  const { insumos, cargando, error, desdeCache, guardarInsumo, ajustarStock, eliminarInsumo } =
    useInsumos()
  const { online } = useOffline()
  const { esDueno } = useAuth() // el rol ahora se usa: solo el dueño crea/edita/borra insumos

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

  const editandoPlatos = Boolean(form.id) && esInsumoPlatos(form)

  function abrirNuevo() {
    setForm(VACIO)
    setErrorForm(null)
    setModalInsumo(true)
  }

  function abrirEditar(insumo) {
    setForm({
      id: insumo.id,
      nombre: insumo.nombre ?? '',
      unidad: insumo.unidad ?? 'unidad',
      unidades_por_paquete: String(insumo.unidades_por_paquete ?? 1),
      costo_unitario: String(insumo.costo_unitario ?? ''),
      precio_reposicion: String(insumo.precio_reposicion ?? ''),
      stock_actual: String(insumo.stock_actual ?? ''),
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

    for (const [campo, etiqueta] of CAMPOS_NUMERICOS) {
      if (campo === 'stock_actual' && form.id) continue // al editar no se envía
      const valor = form[campo]
      if (valor === '') continue
      const n = Number(valor)
      if (!Number.isFinite(n) || n < 0) return `${etiqueta} no puede ser negativo.`
    }
    if (form.unidades_por_paquete !== '' && Number(form.unidades_por_paquete) < 1) {
      return 'Las unidades por paquete deben ser al menos 1.'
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
      await guardarInsumo(form)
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
          <p className="text-sm text-slate-500">Stock, costos y alertas de reposición.</p>
        </div>
        {esDueno && (
          <button
            type="button"
            onClick={abrirNuevo}
            className="flex shrink-0 items-center gap-1 rounded-xl bg-brand-500 px-3 py-2.5 text-sm font-semibold text-white shadow-sm"
          >
            <Icono nombre="mas" className="h-4 w-4" />
            Insumo
          </button>
        )}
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
              ? esDueno
                ? 'Todavía no hay insumos. Agrega el primero con el botón "Insumo".'
                : 'Todavía no hay insumos. Pídele al dueño que agregue el primero.'
              : 'No se encontraron insumos con esa búsqueda.'}
          </p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {filtrados.map((insumo) => {
            const stock = Number(insumo.stock_actual)
            const negativo = stock < 0
            const bajo = stock <= Number(insumo.stock_minimo ?? 0)
            const deSistema = esInsumoPlatos(insumo)
            return (
              <li key={insumo.id} className="card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{insumo.nombre}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Costo {bs(insumo.costo_unitario)} · Reposición {bs(insumo.precio_reposicion)}
                    </p>
                  </div>
                  <span
                    className={`badge shrink-0 ${
                      negativo || bajo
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
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => abrirAjuste(insumo)}
                      className="rounded-xl bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700"
                    >
                      Ajustar
                    </button>
                    {esDueno && (
                      <>
                        <button
                          type="button"
                          onClick={() => abrirEditar(insumo)}
                          className="rounded-xl bg-slate-100 p-2 text-slate-600"
                          aria-label={`Editar ${insumo.nombre}`}
                        >
                          <Icono nombre="editar" className="h-4 w-4" />
                        </button>
                        {!deSistema && (
                          <button
                            type="button"
                            onClick={() => borrar(insumo)}
                            className="rounded-xl bg-red-50 p-2 text-red-500"
                            aria-label={`Borrar ${insumo.nombre}`}
                          >
                            <Icono nombre="basura" className="h-4 w-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Modal
        abierto={modalInsumo}
        titulo={form.id ? 'Editar insumo' : 'Nuevo insumo'}
        onCerrar={() => setModalInsumo(false)}
      >
        <form onSubmit={guardar} className="space-y-3">
          <div>
            <label className="label" htmlFor="insumo-nombre">
              Nombre
            </label>
            <input
              id="insumo-nombre"
              className="input"
              placeholder="Pollo"
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              disabled={editandoPlatos}
              required
            />
            {editandoPlatos && (
              <p className="mt-1 text-xs text-slate-500">
                Este insumo es del sistema: el cierre del día depende de su nombre.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Campo
              id="insumo-unidad"
              etiqueta="Unidad"
              valor={form.unidad}
              onChange={(v) => setForm({ ...form, unidad: v })}
              placeholder="unidad / kg / litro"
            />
            <Campo
              id="insumo-paquete"
              etiqueta="Unidades por paquete"
              tipo="number"
              valor={form.unidades_por_paquete}
              onChange={(v) => setForm({ ...form, unidades_por_paquete: v })}
            />
            <Campo
              id="insumo-costo"
              etiqueta="Costo unitario (Bs)"
              tipo="number"
              valor={form.costo_unitario}
              onChange={(v) => setForm({ ...form, costo_unitario: v })}
              placeholder="0.41"
            />
            <Campo
              id="insumo-reposicion"
              etiqueta="Precio reposición (Bs)"
              tipo="number"
              valor={form.precio_reposicion}
              onChange={(v) => setForm({ ...form, precio_reposicion: v })}
              placeholder="0.50"
            />
            {!form.id && (
              <Campo
                id="insumo-stock"
                etiqueta="Stock inicial"
                tipo="number"
                valor={form.stock_actual}
                onChange={(v) => setForm({ ...form, stock_actual: v })}
              />
            )}
            <Campo
              id="insumo-minimo"
              etiqueta="Stock mínimo"
              tipo="number"
              valor={form.stock_minimo}
              onChange={(v) => setForm({ ...form, stock_minimo: v })}
            />
          </div>

          <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
            {form.id
              ? 'El stock no se edita aquí: cambia con compras y cierres, o con el botón "Ajustar" (conteo físico). El costo unitario también se recalcula con cada compra.'
              : 'El costo unitario se recalcula automáticamente con cada compra (costo promedio ponderado). Después, el stock lo mueven las compras, los cierres y los ajustes.'}
          </p>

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
                  className={`font-semibold ${
                    deltaAjuste === 0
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

function Campo({ id, etiqueta, valor, onChange, tipo = 'text', placeholder }) {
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
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

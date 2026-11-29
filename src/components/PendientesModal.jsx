import { useEffect, useState } from 'react'
import { useOffline } from '../context/OfflineContext'
import { descartarPendiente, ETIQUETAS_TIPO, listarPendientes } from '../lib/offline'
import { bs, fechaCorta, num } from '../lib/format'
import Icono from './Iconos'
import Modal from './Modal'

function resumen(item) {
  const p = item.payload ?? {}
  switch (item.tipo) {
    case 'compra':
      return `${num(p.unidades)} u · ${bs(p.costo_total)} · ${fechaCorta(p.fecha)}`
    case 'fondo':
      return `${bs(p.monto)} · ${fechaCorta(p.fecha)}`
    case 'cierre':
      return `${num(p.p_platos)} platos · ${bs(p.p_total)} · ${fechaCorta(p.p_fecha)}`
    case 'ajuste':
      return `Stock real: ${num(p.p_stock_nuevo)} (insumo #${p.p_insumo_id})`
    default:
      return ''
  }
}

/** Panel para ver la cola offline, reintentarla o descartar un registro atascado. */
export default function PendientesModal({ abierto, onCerrar }) {
  const { pendientes, sincronizando, sincronizarAhora, refrescarPendientes, online } = useOffline()
  const [items, setItems] = useState([])

  useEffect(() => {
    if (!abierto) return
    let activo = true
    listarPendientes()
      .then((lista) => {
        if (activo) setItems(lista)
      })
      .catch(() => {
        if (activo) setItems([])
      })
    return () => {
      activo = false
    }
  }, [abierto, pendientes, sincronizando])

  async function descartar(item) {
    const ok = window.confirm(
      `¿Descartar este registro (${ETIQUETAS_TIPO[item.tipo] ?? item.tipo})? No se enviará al servidor y no se podrá recuperar.`
    )
    if (!ok) return
    await descartarPendiente(item.id)
    await refrescarPendientes()
  }

  return (
    <Modal abierto={abierto} titulo="Registros pendientes" onCerrar={onCerrar}>
      {items.length === 0 ? (
        <p className="text-sm text-slate-500">No hay registros esperando envío.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.id} className="py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800">
                    {ETIQUETAS_TIPO[item.tipo] ?? item.tipo}
                  </p>
                  <p className="text-xs text-slate-500">{resumen(item)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => descartar(item)}
                  className="shrink-0 rounded-xl bg-red-50 p-2 text-red-500"
                  aria-label="Descartar registro"
                >
                  <Icono nombre="basura" className="h-4 w-4" />
                </button>
              </div>
              {item.ultimoError && (
                <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                  <Icono nombre="alerta" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {item.ultimoError}
                    {item.intentos > 1 ? ` (${item.intentos} intentos)` : ''}
                  </span>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {items.some((i) => i.ultimoError) && (
        <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
          Los registros se envían en orden. Si uno tiene un error real, bloquea a los siguientes
          hasta que lo corrijas en el servidor o lo descartes.
        </p>
      )}

      <button
        type="button"
        className="btn-primary mt-4"
        onClick={sincronizarAhora}
        disabled={sincronizando || !online || pendientes === 0}
      >
        <Icono nombre="sincronizar" className={`h-4 w-4 ${sincronizando ? 'animate-spin' : ''}`} />
        {sincronizando ? 'Sincronizando…' : online ? 'Sincronizar ahora' : 'Sin conexión'}
      </button>
    </Modal>
  )
}

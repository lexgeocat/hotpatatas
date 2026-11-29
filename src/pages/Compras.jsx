import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOffline } from '../context/OfflineContext'
import { useInsumos } from '../hooks/useInsumos'
import { supabase } from '../lib/supabase'
import { mensajeError } from '../lib/errores'
import { bs, bsUnidad, fechaCorta, num } from '../lib/format'
import Card from '../components/Card'
import FormCompra from '../components/FormCompra'

export default function Compras() {
  const { insumos, cargando: cargandoInsumos, recargar: recargarInsumos } = useInsumos()
  const { syncVersion, pendientes } = useOffline()
  const [params] = useSearchParams()
  // /compras?insumo=ID precarga el insumo (lo usan los atajos "Comprar ahora" del inicio y del panel)
  const insumoInicial = params.get('insumo') ?? ''
  const [compras, setCompras] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)

  const cargar = useCallback(async () => {
    if (!supabase) {
      setCargando(false)
      return
    }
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
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar, syncVersion])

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

      <FormCompra
        insumos={insumos}
        insumoInicial={insumoInicial}
        onGuardado={() => {
          cargar()
          recargarInsumos()
        }}
      />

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
              return (
                <li key={compra.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {compra.insumos?.nombre ?? `Insumo #${compra.insumo_id}`}
                    </p>
                    <p className="text-xs text-slate-500">
                      {num(compra.unidades)} {compra.insumos?.unidad ?? 'unidad(es)'} ·{' '}
                      {bsUnidad(porUnidad)} c/u
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold text-slate-900">{bs(compra.costo_total)}</p>
                    <p className="text-xs text-slate-500">{fechaCorta(compra.fecha)}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </div>
  )
}

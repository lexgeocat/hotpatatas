import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { cargarPeriodo, cargarResumenGeneral } from '../lib/datosPeriodo'
import { mensajeError } from '../lib/errores'
import { hoyISO } from '../lib/format'
import { diasEntre, etiquetaRango, PRESETS, rangoDePreset, sumarDias } from '../lib/periodos'
import Icono from './Iconos'
import Modal from './Modal'

const MAX_DIAS = 366

/**
 * Exporta el reporte a PDF para un rango de fechas. El PDF se genera en el celular
 * (jsPDF se descarga solo al usar esta función), listo para descargar o compartir.
 */
export default function ExportarPdfModal({ abierto, onCerrar, presetInicial = 'mes' }) {
  const { perfil } = useAuth()
  const hoy = hoyISO()

  const [presetId, setPresetId] = useState(presetInicial)
  const [desde, setDesde] = useState(() => sumarDias(hoy, -29))
  const [hasta, setHasta] = useState(hoy)
  const [incluir, setIncluir] = useState({ compras: true, fondos: true, ajustes: true })
  const [generando, setGenerando] = useState(false)
  const [error, setError] = useState(null)
  const [resultado, setResultado] = useState(null)

  const rango = useMemo(
    () => (presetId === 'custom' ? { desde, hasta } : rangoDePreset(presetId, hoy)),
    [presetId, desde, hasta, hoy]
  )

  // Libera la URL del blob al reemplazar el resultado o desmontar.
  useEffect(() => {
    if (!resultado) return
    return () => URL.revokeObjectURL(resultado.url)
  }, [resultado])

  // Si cambian las opciones, el PDF generado ya no corresponde.
  useEffect(() => {
    setResultado(null)
    setError(null)
  }, [rango.desde, rango.hasta, incluir])

  useEffect(() => {
    if (!abierto) {
      setResultado(null)
      setError(null)
    }
  }, [abierto])

  const puedeCompartir = useMemo(() => {
    try {
      if (typeof navigator === 'undefined' || !navigator.canShare || typeof File === 'undefined') {
        return false
      }
      return navigator.canShare({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] })
    } catch {
      return false
    }
  }, [])

  function validar() {
    if (!rango.desde || !rango.hasta) return 'Elige las dos fechas.'
    if (rango.desde > rango.hasta) return 'La fecha "desde" no puede ser posterior a "hasta".'
    if (rango.hasta > hoy) return 'La fecha "hasta" no puede ser futura.'
    if (diasEntre(rango.desde, rango.hasta) > MAX_DIAS) return 'El rango máximo es de un año.'
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return 'Necesitas internet para generar el reporte.'
    }
    return null
  }

  async function generar() {
    if (generando) return
    const problema = validar()
    if (problema) return setError(problema)

    setError(null)
    setResultado(null)
    setGenerando(true)
    try {
      const [datosPeriodo, resumenGeneral] = await Promise.all([
        cargarPeriodo(rango),
        cargarResumenGeneral().catch(() => null), // el saldo es un extra: no debe impedir el PDF
      ])
      const { generarPdfReporte } = await import('../lib/pdfReporte')
      const { blob, nombre } = await generarPdfReporte({
        rango,
        datos: datosPeriodo,
        resumenGeneral,
        generadoPor: perfil?.nombre ?? '',
        incluir,
      })
      setResultado({ blob, nombre, url: URL.createObjectURL(blob) })
    } catch (err) {
      setError(mensajeError(err, 'No se pudo generar el PDF.'))
    } finally {
      setGenerando(false)
    }
  }

  async function compartir() {
    if (!resultado) return
    try {
      const archivo = new File([resultado.blob], resultado.nombre, { type: 'application/pdf' })
      await navigator.share({ files: [archivo], title: 'Reporte Foxpatata' })
    } catch (err) {
      if (err?.name !== 'AbortError') setError('No se pudo compartir. Usa "Descargar PDF".')
    }
  }

  return (
    <Modal abierto={abierto} titulo="Exportar reporte a PDF" onCerrar={onCerrar}>
      <div className="space-y-4">
        <div>
          <p className="label">Periodo</p>
          <div className="grid grid-cols-3 gap-1.5">
            {[...PRESETS, { id: 'custom', texto: 'Personalizado' }].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPresetId(p.id)}
                className={`rounded-xl px-2 py-2 text-xs font-semibold transition ${
                  presetId === p.id
                    ? 'bg-brand-500 text-white shadow-sm'
                    : 'bg-brand-50 text-brand-700'
                }`}
              >
                {p.texto}
              </button>
            ))}
          </div>
        </div>

        {presetId === 'custom' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="pdf-desde">
                Desde
              </label>
              <input
                id="pdf-desde"
                className="input"
                type="date"
                max={hoy}
                value={desde}
                onChange={(e) => setDesde(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="pdf-hasta">
                Hasta
              </label>
              <input
                id="pdf-hasta"
                className="input"
                type="date"
                max={hoy}
                value={hasta}
                onChange={(e) => setHasta(e.target.value)}
              />
            </div>
          </div>
        )}

        <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600">
          {etiquetaRango(rango)}
        </p>

        <fieldset>
          <legend className="label">Incluir en el PDF</legend>
          <div className="space-y-1.5 text-sm text-slate-700">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked disabled className="h-4 w-4" />
              Resumen, gráfico y cierres diarios
            </label>
            {[
              ['compras', 'Compras'],
              ['fondos', 'Fondos entregados'],
              ['ajustes', 'Ajustes de inventario'],
            ].map(([clave, texto]) => (
              <label key={clave} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-orange-500"
                  checked={incluir[clave]}
                  onChange={(e) => setIncluir({ ...incluir, [clave]: e.target.checked })}
                />
                {texto}
              </label>
            ))}
          </div>
        </fieldset>

        {error && (
          <p className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
            <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        {!resultado ? (
          <button type="button" className="btn-primary" onClick={generar} disabled={generando}>
            <Icono nombre="reportes" className="h-4 w-4" />
            {generando ? 'Generando PDF…' : 'Generar PDF'}
          </button>
        ) : (
          <div className="space-y-2">
            <p className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              <Icono nombre="check" className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="break-all">Listo: {resultado.nombre}</span>
            </p>
            <a href={resultado.url} download={resultado.nombre} className="btn-primary">
              <Icono nombre="descargar" className="h-4 w-4" />
              Descargar PDF
            </a>
            <div className="grid grid-cols-2 gap-2">
              <a href={resultado.url} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                Abrir
              </a>
              {puedeCompartir ? (
                <button type="button" className="btn-secondary" onClick={compartir}>
                  Compartir
                </button>
              ) : (
                <button type="button" className="btn-secondary" onClick={() => setResultado(null)}>
                  Cambiar
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}

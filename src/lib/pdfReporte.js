import { bs, bsUnidad, fechaCorta, num } from './format'
import { etiquetaRango } from './periodos'
import { resumirPeriodo, ventasPorDia } from './analisis'

// Colores de marca (RGB)
const NARANJA = [249, 115, 22]
const NARANJA_CLARO = [255, 247, 237]
const GRIS = [100, 116, 139]
const OSCURO = [15, 23, 42]
const VERDE = [5, 150, 105]
const ROJO = [220, 38, 38]

const MARGEN = 14
const LIMITE_Y = 272 // A4 = 297 mm; deja espacio al pie de página

/**
 * Genera el PDF del reporte para un rango de fechas.
 * Las librerías se cargan bajo demanda: no pesan en el arranque de la app.
 *
 * Nota: las fuentes estándar de PDF solo soportan caracteres latinos (WinAnsi).
 * Por eso el texto evita símbolos como "→", "−" o "≈".
 *
 * @returns {Promise<{ blob: Blob, nombre: string }>}
 */
export async function generarPdfReporte({
  rango,
  datos,
  resumenGeneral = null,
  generadoPor = '',
  incluir = { compras: true, fondos: true, ajustes: true },
}) {
  const [{ jsPDF }, moduloTabla] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const autoTable = moduloTabla.default ?? moduloTabla.autoTable

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const ancho = doc.internal.pageSize.getWidth()
  const r = resumirPeriodo(datos)

  // ---- Encabezado --------------------------------------------------------
  doc.setFillColor(...NARANJA)
  doc.rect(0, 0, ancho, 26, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text('Foxpatata', MARGEN, 12)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text('Reporte de ventas, compras y fondos', MARGEN, 19)

  doc.setTextColor(...OSCURO)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(`Periodo: ${etiquetaRango(rango)}`, MARGEN, 36)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...GRIS)
  const generado = new Date().toLocaleString('es-BO', { hour12: false })
  doc.text(`Generado el ${generado}${generadoPor ? ` por ${generadoPor}` : ''}`, MARGEN, 41)

  // ---- Tarjetas de resumen ----------------------------------------------
  const tarjetas = [
    ['Vendido', bs(r.vendido)],
    ['Platos vendidos', num(r.platos)],
    ['Reserva', bs(r.reserva)],
    ['Costo real', bs(r.costo)],
    ['Diferencia', bs(r.diferencia), r.diferencia >= 0 ? VERDE : ROJO],
    ['Compras (gasto)', bs(r.compras)],
    ['Fondos entregados', bs(r.fondos)],
    ['Venta por plato', r.ticketPlato === null ? '-' : bs(r.ticketPlato)],
  ]
  const gap = 3
  const anchoTarjeta = (ancho - 2 * MARGEN - 3 * gap) / 4
  const altoTarjeta = 15
  let y = 47
  tarjetas.forEach(([etiqueta, valor, color], i) => {
    const col = i % 4
    const fila = Math.floor(i / 4)
    const x = MARGEN + col * (anchoTarjeta + gap)
    const yy = y + fila * (altoTarjeta + gap)
    doc.setFillColor(...NARANJA_CLARO)
    doc.setDrawColor(254, 215, 170)
    doc.roundedRect(x, yy, anchoTarjeta, altoTarjeta, 2, 2, 'FD')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...GRIS)
    doc.text(etiqueta, x + 2.5, yy + 5)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.setTextColor(...(color ?? OSCURO))
    doc.text(String(valor), x + 2.5, yy + 11.5)
  })
  y += 2 * altoTarjeta + gap + 6

  if (resumenGeneral) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...OSCURO)
    doc.text(
      `Saldo disponible acumulado (fondos + reserva - compras): ${bs(resumenGeneral.saldoDisponible)}`,
      MARGEN,
      y
    )
    y += 7
  }

  // ---- Gráfico de ventas por día ----------------------------------------
  const serie = ventasPorDia(datos.ventas, rango.desde, rango.hasta)
  if (serie.filter((d) => d.hayCierre).length >= 2) {
    y = titulo(doc, 'Ventas por dia', y)
    y = graficoBarras(doc, serie, y, ancho)
  }

  // ---- Tablas -------------------------------------------------------------
  const base = {
    theme: 'grid',
    margin: { left: MARGEN, right: MARGEN, bottom: 18 },
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 1.8, lineColor: [226, 232, 240], textColor: OSCURO },
    headStyles: { fillColor: NARANJA, textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: NARANJA_CLARO, textColor: OSCURO, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    showFoot: 'lastPage',
  }
  // Alinea a la derecha los encabezados/totales de las columnas numéricas (igual que el cuerpo).
  const alinear = (cols) => ({
    columnStyles: Object.fromEntries(cols.map((c) => [c, { halign: 'right' }])),
    didParseCell: (d) => {
      if (d.section !== 'body' && cols.includes(d.column.index)) d.cell.styles.halign = 'right'
    },
  })

  y = titulo(doc, 'Cierres diarios', y)
  if (datos.ventas.length === 0) {
    y = vacio(doc, 'No hay cierres registrados en este periodo.', y)
  } else {
    autoTable(doc, {
      ...base,
      startY: y,
      head: [['Fecha', 'Platos', 'Vendido', 'Reserva', 'Costo real', 'Diferencia']],
      body: datos.ventas.map((v) => [
        fechaCorta(v.fecha),
        num(v.platos_vendidos),
        bs(v.total_vendido),
        bs(v.reserva),
        bs(v.costo_real),
        bs(Number(v.reserva ?? 0) - Number(v.costo_real ?? 0)),
      ]),
      foot: [['Total', num(r.platos), bs(r.vendido), bs(r.reserva), bs(r.costo), bs(r.diferencia)]],
      ...alinear([1, 2, 3, 4, 5]),
    })
    y = doc.lastAutoTable.finalY + 8
  }

  if (incluir.compras) {
    y = titulo(doc, 'Compras', y)
    if (datos.compras.length === 0) {
      y = vacio(doc, 'No hay compras registradas en este periodo.', y)
    } else {
      autoTable(doc, {
        ...base,
        startY: y,
        head: [['Fecha', 'Insumo', 'Unidades', 'Costo total', 'Costo por unidad']],
        body: datos.compras.map((c) => [
          fechaCorta(c.fecha),
          c.insumos?.nombre ?? `Insumo #${c.insumo_id}`,
          `${num(c.unidades)} ${c.insumos?.unidad ?? ''}`.trim(),
          bs(c.costo_total),
          bsUnidad(Number(c.costo_total) / (Number(c.unidades) || 1)),
        ]),
        foot: [['Total', '', '', bs(r.compras), '']],
        ...alinear([2, 3, 4]),
      })
      y = doc.lastAutoTable.finalY + 8
    }
  }

  if (incluir.fondos) {
    y = titulo(doc, 'Fondos entregados', y)
    if (datos.fondos.length === 0) {
      y = vacio(doc, 'No hay fondos registrados en este periodo.', y)
    } else {
      autoTable(doc, {
        ...base,
        startY: y,
        head: [['Fecha', 'Nota', 'Monto']],
        body: datos.fondos.map((f) => [fechaCorta(f.fecha), f.nota ?? '', bs(f.monto)]),
        foot: [['Total', '', bs(r.fondos)]],
        ...alinear([2]),
      })
      y = doc.lastAutoTable.finalY + 8
    }
  }

  if (incluir.ajustes && datos.ajustes.length > 0) {
    y = titulo(doc, 'Ajustes de inventario (conteo fisico)', y)
    autoTable(doc, {
      ...base,
      startY: y,
      head: [['Fecha', 'Insumo', 'Diferencia']],
      body: datos.ajustes.map((a) => {
        const cantidad = Number(a.cantidad ?? 0)
        return [
          fechaCorta(String(a.fecha).slice(0, 10)),
          a.insumos?.nombre ?? `Insumo #${a.insumo_id}`,
          `${cantidad > 0 ? '+' : '-'}${num(Math.abs(cantidad))} ${a.insumos?.unidad ?? ''}`.trim(),
        ]
      }),
      foot:
        r.mermaUnidades > 0
          ? [['Merma (ajustes que bajaron el stock)', `${num(r.mermaUnidades)} u`, `aprox. ${bs(r.mermaValor)}`]]
          : undefined,
      ...alinear([2]),
    })
    y = doc.lastAutoTable.finalY + 8
  }

  // ---- Pie de página en todas las hojas ------------------------------------
  const paginas = doc.getNumberOfPages()
  for (let i = 1; i <= paginas; i += 1) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...GRIS)
    doc.text('Foxpatata - Control de inventario y cierres', MARGEN, 290)
    doc.text(`Pagina ${i} de ${paginas}`, ancho - MARGEN, 290, { align: 'right' })
  }

  const nombre = `foxpatata-reporte-${rango.desde}_${rango.hasta}.pdf`
  return { blob: doc.output('blob'), nombre }
}

function titulo(doc, texto, y) {
  if (y > LIMITE_Y - 25) {
    doc.addPage()
    y = 18
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...OSCURO)
  doc.text(texto, MARGEN, y)
  doc.setDrawColor(...NARANJA)
  doc.setLineWidth(0.5)
  doc.line(MARGEN, y + 1.8, MARGEN + 12, y + 1.8)
  return y + 6
}

function vacio(doc, texto, y) {
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(9)
  doc.setTextColor(...GRIS)
  doc.text(texto, MARGEN, y + 2)
  return y + 10
}

function graficoBarras(doc, serie, y, ancho) {
  const alto = 32
  const area = ancho - 2 * MARGEN
  const max = Math.max(...serie.map((d) => d.vendido), 1)
  const paso = area / serie.length
  const grosor = Math.max(Math.min(paso * 0.7, 8), 0.8)

  if (y + alto + 12 > LIMITE_Y) {
    doc.addPage()
    y = 18
  }

  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.2)
  doc.line(MARGEN, y + alto, MARGEN + area, y + alto)

  serie.forEach((dia, i) => {
    const h = dia.hayCierre ? Math.max((dia.vendido / max) * (alto - 4), 0.6) : 0.6
    const x = MARGEN + i * paso + (paso - grosor) / 2
    if (dia.hayCierre) doc.setFillColor(...NARANJA)
    else doc.setFillColor(203, 213, 225) // gris: día sin cierre
    doc.rect(x, y + alto - h, grosor, h, 'F')
  })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(...GRIS)
  doc.text(`Maximo: ${bs(max)}`, MARGEN, y + 2)
  doc.text(fechaCorta(serie[0].fecha), MARGEN, y + alto + 4)
  doc.text(fechaCorta(serie[serie.length - 1].fecha), MARGEN + area, y + alto + 4, { align: 'right' })
  doc.text('Gris = dia sin cierre', MARGEN + area / 2, y + alto + 4, { align: 'center' })
  return y + alto + 10
}

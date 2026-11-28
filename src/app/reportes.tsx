import { View, Alert, Platform, Animated, Modal } from 'react-native';
import { Button, Card, Chip, SegmentedButtons, Text, TextInput } from 'react-native-paper';
import { useMemo, useState, useCallback } from 'react';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';
import { File, Paths } from 'expo-file-system';

import { Pantalla, EstadoVacio } from '@/components/pantalla';
import { StatKpi } from '@/components/stat-kpi';
import { BarrasSimples, type DatoBarra } from '@/components/barras-simples';
import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt } from '@/constants/estilos';
import { formatearBs, formatearNumero, formatearPct } from '@/utils/calculos';
import { usePressScale } from '@/hooks/useMicrointeracciones';
import { rangoPeriodo, rangoPersonalizado, type TipoPeriodoRapido } from '@/utils/fechas';
import {
  reportePeriodo,
  reportePeriodoComparado,
  reportePorCategoria,
  type ReportePeriodo,
  type CategoriaReporte,
  listarProductos,
  listarCategorias,
} from '@/db/consultas';
import { useDatos } from '@/store/use-datos';
import { SFIcon } from '@/components/Icono';

type Periodo = 'dia' | 'semana' | 'mes' | 'año' | 'rango';
type Orden = 'ganancia' | 'unidades' | 'nombre';

export default function Reportes() {
  useDatos((s) => s.version);
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const [rango, setRango] = useState({ desde: '', hasta: '' });
  const [orden, setOrden] = useState<Orden>('ganancia');
  const [productoId, setProductoId] = useState<string | null>(null);
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [verComparativo, setVerComparativo] = useState(false);
  const [verCategorias, setVerCategorias] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pickerField, setPickerField] = useState<'desde' | 'hasta' | null>(null);

  // Press scale para botones de exportar usando hook
  const { onPressIn: onPDFPressIn, onPressOut: onPDFPressOut, estiloAnimado: btnPDFStyle } = usePressScale(0.96);
  const { onPressIn: onExcelPressIn, onPressOut: onExcelPressOut, estiloAnimado: btnExcelStyle } = usePressScale(0.96);

  const rangoCalculado = useMemo(() => {
    switch (periodo) {
      case 'dia': return rangoPeriodo('dia');
      case 'semana': return rangoPeriodo('semana');
      case 'mes': return rangoPeriodo('mes');
      case 'año': return rangoPeriodo('año');
      default: return rangoPersonalizado(rango.desde, rango.hasta);
    }
  }, [periodo, rango.desde, rango.hasta]);

  const filtros = useMemo(() => ({ productoId: productoId ?? undefined, categoriaId: categoriaId ?? undefined }), [productoId, categoriaId]);

  const reporte: ReportePeriodo | null =
    periodo === 'rango' && (!rango.desde || !rango.hasta)
      ? null
      : reportePeriodo(rangoCalculado, filtros);

  // Comparativo vs periodo anterior
  const comparativo = useMemo(() => {
    if (!reporte || periodo === 'rango') return null;
    const tipo = periodo as TipoPeriodoRapido;
    return reportePeriodoComparado(rangoCalculado, tipo, filtros);
  }, [reporte, periodo, rangoCalculado, filtros]);

  // Desglose por categoría
  const porCategoria = useMemo(() => {
    if (!reporte) return [];
    return reportePorCategoria(rangoCalculado);
  }, [reporte, rangoCalculado]);

  const barras: DatoBarra[] = reporte?.porDia.map((d) => ({
    etiqueta: d.etiqueta,
    valor: d.ganancia,
  })) ?? [];

  const productos = useMemo(() => {
    if (!reporte) return [];
    const arr = [...reporte.porProducto];
    if (orden === 'ganancia') return arr.sort((a, b) => b.ganancia - a.ganancia);
    if (orden === 'unidades') return arr.sort((a, b) => b.unidades - a.unidades);
    return arr.sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [reporte, orden]);

  // Para filtros UI
  const productosActivos = listarProductos();
  const categorias = listarCategorias();

  const exportarPDF = async () => {
    if (!reporte) return;
    if (Platform.OS === 'web') {
      Alert.alert('PDF', 'En web usá la impresión del navegador (Ctrl+P).');
      return;
    }
    try {
      const html = generarHTML(reporte, periodo, comparativo, porCategoria);
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Reporte PDF' });
    } catch {
      Alert.alert('Error', 'No se pudo generar el PDF');
    }
  };

  const exportarExcel = async () => {
    if (!reporte) return;
    try {
      const wb = XLSX.utils.book_new();

      // Hoja 1: Resumen KPIs
      const kpiData = [
        ['Concepto', 'Actual', comparativo ? 'Anterior' : '', comparativo ? 'Var. %' : ''],
        ['Ventas', formatearBs(reporte.kpi.ventas), comparativo ? formatearBs(comparativo.anterior.kpi.ventas) : '', comparativo ? `${comparativo.diff.ventasPct >= 0 ? '+' : ''}${formatearPct(comparativo.diff.ventasPct / 100)}` : ''],
        ['Costo', formatearBs(reporte.kpi.costo), comparativo ? formatearBs(comparativo.anterior.kpi.costo) : '', comparativo ? `${comparativo.diff.costoPct >= 0 ? '+' : ''}${formatearPct(comparativo.diff.costoPct / 100)}` : ''],
        ['Ganancia', formatearBs(reporte.kpi.ganancia), comparativo ? formatearBs(comparativo.anterior.kpi.ganancia) : '', comparativo ? `${comparativo.diff.gananciaPct >= 0 ? '+' : ''}${formatearPct(comparativo.diff.gananciaPct / 100)}` : ''],
        ['Unidades', formatearNumero(reporte.kpi.unidades), comparativo ? formatearNumero(comparativo.anterior.kpi.unidades) : '', comparativo ? `${comparativo.diff.unidadesPct >= 0 ? '+' : ''}${formatearPct(comparativo.diff.unidadesPct / 100)}` : ''],
      ];
      const wsKpi = XLSX.utils.aoa_to_sheet(kpiData);
      XLSX.utils.book_append_sheet(wb, wsKpi, 'Resumen');

      // Hoja 2: Por producto
      const prodData = [
        ['Producto', 'Unidades', 'Costo', 'Ventas', 'Ganancia'],
        ...productos.map(p => [p.nombre, formatearNumero(p.unidades), formatearBs(p.costo), formatearBs(p.ventas), formatearBs(p.ganancia)]),
      ];
      const wsProd = XLSX.utils.aoa_to_sheet(prodData);
      XLSX.utils.book_append_sheet(wb, wsProd, 'Por Producto');

      // Hoja 3: Por categoría
      if (porCategoria.length > 0) {
        const catData = [
          ['Categoría', 'Unidades', 'Costo', 'Ventas', 'Ganancia'],
          ...porCategoria.map(c => [c.nombre, formatearNumero(c.unidades), formatearBs(c.costo), formatearBs(c.ventas), formatearBs(c.ganancia)]),
        ];
        const wsCat = XLSX.utils.aoa_to_sheet(catData);
        XLSX.utils.book_append_sheet(wb, wsCat, 'Por Categoría');
      }

      // Hoja 4: Por día
      const diaData = [
        ['Fecha', 'Unidades', 'Costo', 'Ventas', 'Ganancia'],
        ...reporte.porDia.map(d => [d.fecha, formatearNumero(d.unidades), formatearBs(d.costo), formatearBs(d.ventas), formatearBs(d.ganancia)]),
      ];
      const wsDia = XLSX.utils.aoa_to_sheet(diaData);
      XLSX.utils.book_append_sheet(wb, wsDia, 'Por Día');

      const nombre = `reporte-${periodo}-${new Date().toISOString().slice(0, 10)}.xlsx`;
      const archivo = new File(Paths.document, nombre);
      const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
      await archivo.write(buffer);
      await Sharing.shareAsync(archivo.uri, { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', dialogTitle: 'Reporte Excel' });
    } catch {
      Alert.alert('Error', 'No se pudo generar el Excel');
    }
  };

  return (
    <Pantalla titulo="Reportes" subtitulo="Ganancias por periodo">
      {/* Periodo */}
      <SegmentedButtons
        value={periodo}
        onValueChange={(v) => setPeriodo(v as Periodo)}
        buttons={[
          { value: 'dia', label: 'Hoy' },
          { value: 'semana', label: 'Semana' },
          { value: 'mes', label: 'Mes' },
          { value: 'año', label: 'Año' },
          { value: 'rango', label: 'Rango' },
        ]}
        style={{ marginBottom: Esp.md }}
      />

      {periodo === 'rango' && (
        <View style={{ flexDirection: 'row', gap: Esp.md, marginBottom: Esp.md }}>
          <Button
            mode="outlined"
            onPress={() => { setPickerField('desde'); setShowDatePicker(true); }}
            style={{ flex: 1 }}
            contentStyle={{ borderRadius: Radio.md }}>
            <SFIcon nombre="calendar" tamaño={18} color={Paleta.terracota} peso="bold" />
            <Text style={{ marginLeft: Esp.xs }}>Desde: {rango.desde || 'Seleccionar'}</Text>
          </Button>
          <Button
            mode="outlined"
            onPress={() => { setPickerField('hasta'); setShowDatePicker(true); }}
            style={{ flex: 1 }}
            contentStyle={{ borderRadius: Radio.md }}>
            <SFIcon nombre="calendar" tamaño={18} color={Paleta.terracota} peso="bold" />
            <Text style={{ marginLeft: Esp.xs }}>Hasta: {rango.hasta || 'Seleccionar'}</Text>
          </Button>
        </View>
      )}

      {/* Modal para selector de fecha (nativo) */}
      <Modal
        visible={showDatePicker}
        transparent={false}
        animationType="slide"
        onRequestClose={() => setShowDatePicker(false)}>
        <View style={{ flex: 1, backgroundColor: Paleta.fondo }}>
          <View style={{ padding: Esp.lg, gap: Esp.md, backgroundColor: Paleta.superficie, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Esp.md }}>
              <Text style={txt.seccion()}>Seleccionar {pickerField === 'desde' ? 'fecha desde' : 'fecha hasta'}</Text>
              <Button mode="text" onPress={() => setShowDatePicker(false)}>
                <SFIcon nombre="xmark" tamaño={24} color={Paleta.tinta} peso="bold" />
              </Button>
            </View>
            <TextInput
              mode="outlined"
              label={pickerField === 'desde' ? 'Desde (YYYY-MM-DD)' : 'Hasta (YYYY-MM-DD)'}
              placeholder="YYYY-MM-DD"
              value={rango[pickerField!]}
              onChangeText={(v) => setRango((p) => ({ ...p, [pickerField!]: v }))}
              style={{ backgroundColor: Paleta.superficie }}
              outlineColor={Paleta.borde}
              activeOutlineColor={Paleta.terracota}
              keyboardType="default"
            />
            <View style={{ flexDirection: 'row', gap: Esp.md, marginTop: Esp.md }}>
              <Button mode="outlined" onPress={() => setShowDatePicker(false)} style={{ flex: 1 }} contentStyle={{ borderRadius: Radio.md }}>
                Cancelar
              </Button>
              <Button mode="contained" onPress={() => setShowDatePicker(false)} style={{ flex: 1 }} contentStyle={{ borderRadius: Radio.md }}>
                Confirmar
              </Button>
            </View>
          </View>
        </View>
      </Modal>

      {/* Filtros producto / categoría */}
      <View style={{ marginBottom: Esp.lg }}>
        <View style={{ flexDirection: 'row', gap: Esp.sm, flexWrap: 'wrap', marginBottom: Esp.sm }}>
          <Chip
            selected={categoriaId === null}
            onPress={() => { setCategoriaId(null); setProductoId(null); }}
            style={{ backgroundColor: categoriaId === null ? Paleta.terracota : Paleta.grisSuave }}
            textStyle={{ color: categoriaId === null ? '#fff' : Paleta.tinta, fontSize: 12 }}>
            Todas las categorías
          </Chip>
          {categorias.map((c) => (
            <Chip
              key={c.id}
              selected={categoriaId === c.id}
              onPress={() => { setCategoriaId(c.id); setProductoId(null); }}
              style={{ backgroundColor: categoriaId === c.id ? c.color : Paleta.grisSuave }}
              textStyle={{ color: categoriaId === c.id ? '#fff' : Paleta.tinta, fontSize: 12 }}>
              {c.nombre}
            </Chip>
          ))}
        </View>

        {categoriaId && (
          <View style={{ flexDirection: 'row', gap: Esp.sm, flexWrap: 'wrap' }}>
            <Chip
              selected={productoId === null}
              onPress={() => setProductoId(null)}
              style={{ backgroundColor: productoId === null ? Paleta.terracota : Paleta.grisSuave }}
              textStyle={{ color: productoId === null ? '#fff' : Paleta.tinta, fontSize: 12 }}>
              Todos los productos
            </Chip>
            {productosActivos
              .filter((p) => p.categoriaId === categoriaId)
              .map((p) => (
                <Chip
                  key={p.id}
                  selected={productoId === p.id}
                  onPress={() => setProductoId(p.id)}
                  style={{ backgroundColor: productoId === p.id ? p.categoriaColor : Paleta.grisSuave }}
                  textStyle={{ color: productoId === p.id ? '#fff' : Paleta.tinta, fontSize: 12 }}>
                  {p.nombre.length > 16 ? `${p.nombre.slice(0, 16)}…` : p.nombre}
                </Chip>
              ))}
          </View>
        )}
      </View>

      {reporte ? (
        <>
          {/* Toggles vista adicional */}
          <View style={{ flexDirection: 'row', gap: Esp.sm, marginBottom: Esp.lg }}>
            <Button
              mode={verComparativo ? 'contained' : 'outlined'}
              onPress={() => setVerComparativo(!verComparativo)}
              style={{ flex: 1 }}
              contentStyle={{ borderRadius: Radio.md }}>
              <SFIcon nombre="chart-bar" tamaño={16} color={Paleta.terracota} peso="bold" />
              <Text style={{ marginLeft: Esp.xs }}>Comparativo</Text>
            </Button>
            <Button
              mode={verCategorias ? 'contained' : 'outlined'}
              onPress={() => setVerCategorias(!verCategorias)}
              style={{ flex: 1 }}
              contentStyle={{ borderRadius: Radio.md }}>
              <SFIcon nombre="folder" tamaño={16} color={Paleta.terracota} peso="bold" />
              <Text style={{ marginLeft: Esp.xs }}>Por categoría</Text>
            </Button>
          </View>

          {/* KPIs principales */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Esp.md, marginBottom: Esp.lg }}>
            <StatKpi etiqueta="Ventas" valor={formatearBs(reporte.kpi.ventas)} />
            <StatKpi
              etiqueta="Ganancia"
              valor={formatearBs(reporte.kpi.ganancia)}
              color={reporte.kpi.ganancia >= 0 ? Paleta.verde : Paleta.rojo}
              detalle={`${formatearBs(reporte.kpi.costo)} costo`}
            />
          </View>

          {/* Comparativo vs periodo anterior */}
          {verComparativo && comparativo && (
            <Card style={[estilos.tarjeta, { marginBottom: Esp.lg }]}>
              <Text style={txt.seccion()}>📈 Comparativo vs periodo anterior</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Esp.md, marginTop: Esp.md }}>
                <StatKpiCompacto
                  etiqueta="Ventas"
                  actual={formatearBs(reporte.kpi.ventas)}
                  anterior={formatearBs(comparativo.anterior.kpi.ventas)}
                  diff={comparativo.diff.ventasPct}
                />
                <StatKpiCompacto
                  etiqueta="Costo"
                  actual={formatearBs(reporte.kpi.costo)}
                  anterior={formatearBs(comparativo.anterior.kpi.costo)}
                  diff={comparativo.diff.costoPct}
                />
                <StatKpiCompacto
                  etiqueta="Ganancia"
                  actual={formatearBs(reporte.kpi.ganancia)}
                  anterior={formatearBs(comparativo.anterior.kpi.ganancia)}
                  diff={comparativo.diff.gananciaPct}
                />
                <StatKpiCompacto
                  etiqueta="Unidades"
                  actual={formatearNumero(reporte.kpi.unidades)}
                  anterior={formatearNumero(comparativo.anterior.kpi.unidades)}
                  diff={comparativo.diff.unidadesPct}
                />
              </View>
            </Card>
          )}

          {/* Gráfico */}
          <Card style={[estilos.tarjeta, { marginBottom: Esp.lg }]}>
            <View style={estilos.filaEntre}>
              <Text style={txt.seccion()}>Ganancia por día</Text>
              <Text style={txt.caption()}>{formatearBs(reporte.kpi.unidades)} u</Text>
            </View>
            <BarrasSimples datos={barras} altura={120} />
          </Card>

          {/* Desglose por categoría */}
          {verCategorias && porCategoria.length > 0 && (
            <Card style={[estilos.tarjeta, { marginBottom: Esp.lg }]}>
              <Text style={txt.seccion()}>📁 Desglose por categoría</Text>
              <View style={{ gap: Esp.sm, marginTop: Esp.md }}>
                {porCategoria.map((c, i) => (
                  <View
                    key={c.nombre}
                    style={{
                      flexDirection: 'row',
                      padding: Esp.md,
                      backgroundColor: i % 2 ? Paleta.grisSuave : Paleta.superficie,
                      borderLeftWidth: 4,
                      borderLeftColor: c.color,
                    }}>
                    <View style={{ flex: 1 }}>
                      <Text style={[txt.cuerpo(), { fontSize: 13, fontWeight: '600' }]}>{c.nombre}</Text>
                      <Text style={txt.caption()}>{formatearNumero(c.unidades)} u · {formatearBs(c.ventas)} ventas</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[txt.cuerpo(), { fontWeight: '700', color: c.ganancia >= 0 ? Paleta.verde : Paleta.rojo }]}>
                        {c.ganancia >= 0 ? '+' : ''}{formatearBs(c.ganancia)}
                      </Text>
                      <Text style={txt.caption()}>Costo: {formatearBs(c.costo)}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </Card>
          )}

          {/* Tabla por producto */}
          <View style={estilos.filaEntre}>
            <Text style={txt.seccion()}>Por producto</Text>
            <SegmentedButtons
              value={orden}
              onValueChange={(v) => setOrden(v as Orden)}
              buttons={[
                { value: 'ganancia', label: 'Ganancia' },
                { value: 'unidades', label: 'Unid.' },
                { value: 'nombre', label: 'Nombre' },
              ]}
            />
          </View>

          <Card style={[estilos.tarjeta, { padding: 0, marginTop: Esp.md }]}>
            <View style={{ flexDirection: 'row', padding: Esp.md, backgroundColor: Paleta.grisSuave }}>
              <Text style={[txt.etiqueta(), { flex: 1 }]}>Producto</Text>
              <Text style={[txt.etiqueta(), { width: 48, textAlign: 'right' }]}>Unid.</Text>
              <Text style={[txt.etiqueta(), { width: 68, textAlign: 'right' }]}>Ganancia</Text>
            </View>
            {productos.map((p, i) => (
              <View
                key={`${p.nombre}-${i}`}
                style={{
                  flexDirection: 'row',
                  padding: Esp.md,
                  backgroundColor: i % 2 ? Paleta.grisSuave : Paleta.superficie,
                }}>
                <Text style={[txt.cuerpo(), { flex: 1, fontSize: 13 }]} numberOfLines={1}>{p.nombre}</Text>
                <Text style={[txt.cuerpo(), { width: 48, textAlign: 'right', fontSize: 13 }]}>
                  {formatearNumero(p.unidades, 0)}
                </Text>
                <Text
                  style={[
                    txt.cuerpo(),
                    {
                      width: 68,
                      textAlign: 'right',
                      fontSize: 13,
                      fontWeight: '700',
                      color: p.ganancia >= 0 ? Paleta.verde : Paleta.rojo,
                    },
                  ]}>
                  {p.ganancia >= 0 ? '+' : ''}{formatearBs(p.ganancia)}
                </Text>
              </View>
            ))}
            {productos.length === 0 && <EstadoVacio icono="chart-bar" titulo="Sin datos en este periodo" />}
          </Card>

          {/* Botones exportar */}
          <View style={{ flexDirection: 'row', gap: Esp.md, marginTop: Esp.lg }}>
            <Animated.View style={btnPDFStyle as any}>
              <Button
                mode="outlined"
                icon="file-pdf-box"
                onPress={exportarPDF}
                onPressIn={onPDFPressIn}
                onPressOut={onPDFPressOut}
                style={{ flex: 1 }}
                contentStyle={{ borderRadius: Radio.md, height: 48 }}>
                Exportar PDF
              </Button>
            </Animated.View>
            <Animated.View style={btnExcelStyle as any}>
              <Button
                mode="contained"
                icon="file-excel"
                onPress={exportarExcel}
                onPressIn={onExcelPressIn}
                onPressOut={onExcelPressOut}
                style={{ flex: 1 }}
                contentStyle={{ borderRadius: Radio.md, height: 48 }}>
                Exportar Excel
              </Button>
            </Animated.View>
          </View>
        </>
      ) : (
        <EstadoVacio icono="calendar-blank-outline" titulo="Elegí un periodo" detalle="Ingresá un rango válido para ver el reporte" />
      )}
    </Pantalla>
  );
}

function StatKpiCompacto({ etiqueta, actual, anterior, diff }: { etiqueta: string; actual: string; anterior: string; diff: number }) {
  const color = diff >= 0 ? Paleta.verde : Paleta.rojo;
  return (
    <View style={[estilos.tarjetaPlana, { flex: 1, minWidth: 120, padding: Esp.md }]}>
      <Text style={[txt.etiqueta(), { color: Paleta.tintaSecundaria }]}>{etiqueta}</Text>
      <Text style={[txt.valor(), { color: Paleta.tinta }]}>{actual}</Text>
      <Text style={txt.caption()}>Ant: {anterior}</Text>
      <Text style={{ ...txt.caption(), color, fontWeight: '700', marginTop: 2 }}>
        {diff >= 0 ? '▲' : '▼'} {Math.abs(diff).toFixed(1)}%
      </Text>
    </View>
  );
}

function generarHTML(rep: ReportePeriodo, periodo: Periodo, comparativo: ReturnType<typeof reportePeriodoComparado> | null, porCategoria: CategoriaReporte[]): string {
  const titulo = `Reporte ${periodo === 'dia' ? 'diario' : periodo === 'semana' ? 'semanal' : periodo === 'mes' ? 'mensual' : periodo === 'año' ? 'anual' : 'personalizado'}`;

  const filasProd = rep.porProducto
    .sort((a, b) => b.ganancia - a.ganancia)
    .map((p) => `
      <tr style="border-bottom:1px solid #E7DFD4;">
        <td style="padding:8px;text-align:left;">${p.nombre}</td>
        <td style="padding:8px;text-align:right;">${formatearNumero(p.unidades)}</td>
        <td style="padding:8px;text-align:right;">${formatearBs(p.costo)}</td>
        <td style="padding:8px;text-align:right;">${formatearBs(p.ventas)}</td>
        <td style="padding:8px;text-align:right;color:${p.ganancia >= 0 ? '#2E7D32' : '#C62828'};font-weight:600;">${p.ganancia >= 0 ? '+' : ''}${formatearBs(p.ganancia)}</td>
      </tr>`)
    .join('');

  const filasCat = porCategoria.length > 0 ? porCategoria
    .map((c) => `
      <tr style="border-bottom:1px solid #E7DFD4;">
        <td style="padding:8px;text-align:left;">${c.nombre}</td>
        <td style="padding:8px;text-align:right;">${formatearNumero(c.unidades)}</td>
        <td style="padding:8px;text-align:right;">${formatearBs(c.costo)}</td>
        <td style="padding:8px;text-align:right;">${formatearBs(c.ventas)}</td>
        <td style="padding:8px;text-align:right;color:${c.ganancia >= 0 ? '#2E7D32' : '#C62828'};font-weight:600;">${c.ganancia >= 0 ? '+' : ''}${formatearBs(c.ganancia)}</td>
      </tr>`)
    .join('') : '';

  const comparativoHtml = comparativo ? `
    <h2 style="color:#C4552D;margin-top:24px;">Comparativo vs periodo anterior</h2>
    <table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:12px">
      <thead><tr style="background:#EFEDEA;">
        <th style="padding:8px;text-align:left;">KPI</th>
        <th class="num" style="padding:8px;">Actual</th>
        <th class="num" style="padding:8px;">Anterior</th>
        <th class="num" style="padding:8px;">Var. %</th>
      </tr></thead>
      <tbody>
        <tr><td style="padding:8px;">Ventas</td><td class="num" style="padding:8px;">${formatearBs(rep.kpi.ventas)}</td><td class="num" style="padding:8px;">${formatearBs(comparativo.anterior.kpi.ventas)}</td><td class="num" style="padding:8px;color:${comparativo.diff.ventasPct >= 0 ? '#2E7D32' : '#C62828'}">${comparativo.diff.ventasPct >= 0 ? '+' : ''}${comparativo.diff.ventasPct.toFixed(1)}%</td></tr>
        <tr><td style="padding:8px;">Costo</td><td class="num" style="padding:8px;">${formatearBs(rep.kpi.costo)}</td><td class="num" style="padding:8px;">${formatearBs(comparativo.anterior.kpi.costo)}</td><td class="num" style="padding:8px;color:${comparativo.diff.costoPct >= 0 ? '#2E7D32' : '#C62828'}">${comparativo.diff.costoPct >= 0 ? '+' : ''}${comparativo.diff.costoPct.toFixed(1)}%</td></tr>
        <tr><td style="padding:8px;">Ganancia</td><td class="num" style="padding:8px;">${formatearBs(rep.kpi.ganancia)}</td><td class="num" style="padding:8px;">${formatearBs(comparativo.anterior.kpi.ganancia)}</td><td class="num" style="padding:8px;color:${comparativo.diff.gananciaPct >= 0 ? '#2E7D32' : '#C62828'}">${comparativo.diff.gananciaPct >= 0 ? '+' : ''}${comparativo.diff.gananciaPct.toFixed(1)}%</td></tr>
        <tr><td style="padding:8px;">Unidades</td><td class="num" style="padding:8px;">${formatearNumero(rep.kpi.unidades)}</td><td class="num" style="padding:8px;">${formatearNumero(comparativo.anterior.kpi.unidades)}</td><td class="num" style="padding:8px;color:${comparativo.diff.unidadesPct >= 0 ? '#2E7D32' : '#C62828'}">${comparativo.diff.unidadesPct >= 0 ? '+' : ''}${comparativo.diff.unidadesPct.toFixed(1)}%</td></tr>
      </tbody>
    </table>
  ` : '';

  const categoriasHtml = porCategoria.length > 0 ? `
    <h2 style="color:#C4552D;margin-top:24px;">Desglose por categoría</h2>
    <table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:12px">
      <thead><tr style="background:#EFEDEA;">
        <th style="padding:8px;text-align:left;">Categoría</th>
        <th class="num" style="padding:8px;">Unidades</th>
        <th class="num" style="padding:8px;">Costo</th>
        <th class="num" style="padding:8px;">Ventas</th>
        <th class="num" style="padding:8px;">Ganancia</th>
      </tr></thead>
      <tbody>${filasCat}</tbody>
    </table>
  ` : '';

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
    body{font-family:system-ui,sans-serif;margin:24px;color:#26221E}
    h1{color:#C4552D;margin-bottom:4px}
    h2{color:#C4552D;margin-top:24px;margin-bottom:8px}
    .meta{color:#736A60;margin-bottom:16px;font-size:13px}
    table{width:100%;border-collapse:collapse;margin-top:12px;font-size:12px}
    th{background:#EFEDEA;color:#736A60;text-transform:uppercase;font-size:10px;letter-spacing:.5px;padding:8px;text-align:left}
    th.num,td.num{text-align:right}
    .kpis{display:flex;gap:16px;margin:16px 0;flex-wrap:wrap}
    .kpi{background:#FAF6F1;border:1px solid #E7DFD4;border-radius:8px;padding:12px 16px;min-width:120px}
    .kpi .label{font-size:10px;color:#736A60;text-transform:uppercase;letter-spacing:.5px}
    .kpi .val{font-size:16px;font-weight:700;margin-top:4px}
  </style></head><body>
    <h1>${titulo}</h1>
    <div class="meta">Generado: ${new Date().toLocaleString('es-ES')}</div>
    <div class="kpis">
      <div class="kpi"><div class="label">Ventas</div><div class="val">${formatearBs(rep.kpi.ventas)}</div></div>
      <div class="kpi"><div class="label">Costo</div><div class="val">${formatearBs(rep.kpi.costo)}</div></div>
      <div class="kpi"><div class="label">Ganancia</div><div class="val" style="color:${rep.kpi.ganancia >= 0 ? '#2E7D32' : '#C62828'}">${rep.kpi.ganancia >= 0 ? '+' : ''}${formatearBs(rep.kpi.ganancia)}</div></div>
      <div class="kpi"><div class="label">Unidades</div><div class="val">${formatearNumero(rep.kpi.unidades)}</div></div>
    </div>
    <table><thead><tr><th>Producto</th><th class="num">Unid.</th><th class="num">Costo</th><th class="num">Ventas</th><th class="num">Ganancia</th></tr></thead><tbody>${filasProd}</tbody></table>
    ${comparativoHtml}
    ${categoriasHtml}
  </body></html>`;
}
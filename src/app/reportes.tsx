import { View, Alert, Platform } from 'react-native';
import { Button, Card, Chip, SegmentedButtons, Text, TextInput } from 'react-native-paper';
import { useMemo, useState } from 'react';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { Pantalla, EstadoVacio } from '@/components/pantalla';
import { StatKpi } from '@/components/stat-kpi';
import { BarrasSimples, type DatoBarra } from '@/components/barras-simples';
import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt } from '@/constants/estilos';
import { formatearBs, formatearNumero } from '@/utils/calculos';
import { rangoPeriodo, rangoPersonalizado } from '@/utils/fechas';
import { reportePeriodo, type ReportePeriodo, listarProductos, listarCategorias } from '@/db/consultas';
import { useDatos } from '@/store/use-datos';

type Periodo = 'dia' | 'semana' | 'mes' | 'rango';
type Orden = 'ganancia' | 'unidades' | 'nombre';

export default function Reportes() {
  useDatos((s) => s.version);
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const [rango, setRango] = useState({ desde: '', hasta: '' });
  const [orden, setOrden] = useState<Orden>('ganancia');
  const [productoId, setProductoId] = useState<string | null>(null);
  const [categoriaId, setCategoriaId] = useState<string | null>(null);

  const rangoCalculado = useMemo(() => {
    switch (periodo) {
      case 'dia': return rangoPeriodo('dia');
      case 'semana': return rangoPeriodo('semana');
      case 'mes': return rangoPeriodo('mes');
      default: return rangoPersonalizado(rango.desde, rango.hasta);
    }
  }, [periodo, rango.desde, rango.hasta]);

  const filtros = useMemo(() => ({ productoId: productoId ?? undefined, categoriaId: categoriaId ?? undefined }), [productoId, categoriaId]);

  const reporte: ReportePeriodo | null =
    periodo === 'rango' && (!rango.desde || !rango.hasta)
      ? null
      : reportePeriodo(rangoCalculado, filtros);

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
      const html = generarHTML(reporte, periodo);
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Reporte PDF' });
    } catch {
      Alert.alert('Error', 'No se pudo generar el PDF');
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
          { value: 'rango', label: 'Rango' },
        ]}
        style={{ marginBottom: Esp.md }}
      />

      {periodo === 'rango' && (
        <View style={{ flexDirection: 'row', gap: Esp.md, marginBottom: Esp.md }}>
          <TextInput
            mode="outlined"
            label="Desde"
            placeholder="YYYY-MM-DD"
            value={rango.desde}
            onChangeText={(v) => setRango((p) => ({ ...p, desde: v }))}
            style={{ flex: 1, backgroundColor: Paleta.superficie }}
          />
          <TextInput
            mode="outlined"
            label="Hasta"
            placeholder="YYYY-MM-DD"
            value={rango.hasta}
            onChangeText={(v) => setRango((p) => ({ ...p, hasta: v }))}
            style={{ flex: 1, backgroundColor: Paleta.superficie }}
          />
        </View>
      )}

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
          {/* KPIs */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Esp.md, marginBottom: Esp.lg }}>
            <StatKpi etiqueta="Ventas" valor={formatearBs(reporte.kpi.ventas)} />
            <StatKpi
              etiqueta="Ganancia"
              valor={formatearBs(reporte.kpi.ganancia)}
              color={reporte.kpi.ganancia >= 0 ? Paleta.verde : Paleta.rojo}
              detalle={`${formatearBs(reporte.kpi.costo)} costo`}
            />
          </View>

          {/* Gráfico */}
          <Card style={[estilos.tarjeta, { marginBottom: Esp.lg }]}>
            <View style={estilos.filaEntre}>
              <Text style={txt.seccion()}>Ganancia por día</Text>
              <Text style={txt.caption()}>{formatearBs(reporte.kpi.unidades)} u</Text>
            </View>
            <BarrasSimples datos={barras} altura={120} />
          </Card>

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
            {productos.length === 0 && <EstadoVacio icono="📊" titulo="Sin datos en este periodo" />}
          </Card>

          <Button
            mode="outlined"
            icon="file-pdf-box"
            onPress={exportarPDF}
            style={{ marginTop: Esp.lg }}
            contentStyle={{ borderRadius: Radio.md, height: 48 }}>
            Exportar PDF
          </Button>
        </>
      ) : (
        <EstadoVacio icono="📅" titulo="Elegí un periodo" detalle="Ingresá un rango válido para ver el reporte" />
      )}
    </Pantalla>
  );
}

function generarHTML(rep: ReportePeriodo, periodo: Periodo): string {
  const titulo = `Reporte ${periodo === 'dia' ? 'diario' : periodo === 'semana' ? 'semanal' : periodo === 'mes' ? 'mensual' : 'personalizado'}`;
  const filas = rep.porProducto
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

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
    body{font-family:system-ui,sans-serif;margin:24px;color:#26221E}
    h1{color:#C4552D;margin-bottom:4px}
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
    <table><thead><tr><th>Producto</th><th class="num">Unid.</th><th class="num">Costo</th><th class="num">Ventas</th><th class="num">Ganancia</th></tr></thead><tbody>${filas}</tbody></table>
  </body></html>`;
}

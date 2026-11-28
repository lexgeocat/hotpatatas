import { View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import { Link } from 'expo-router';
import { useState } from 'react';

import { Pantalla } from '@/components/pantalla';
import { StatKpi } from '@/components/stat-kpi';
import { BarrasSimples, type DatoBarra } from '@/components/barras-simples';
import { CardProducto } from '@/components/card-producto';
import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt } from '@/constants/estilos';
import { formatearBs, formatearNumero } from '@/utils/calculos';
import { datosInicio } from '@/db/consultas';
import { useDatos } from '@/store/use-datos';

export default function Dashboard() {
  const notificarCambio = useDatos((s) => s.notificarCambio);
  useDatos((s) => s.version);
  const kpis = datosInicio();
  const [refrescando, setRefrescando] = useState(false);

  const recargar = () => {
    setRefrescando(true);
    notificarCambio();
    setTimeout(() => setRefrescando(false), 300);
  };

  const barras: DatoBarra[] = kpis.ultimos7.map((d) => ({ etiqueta: d.etiqueta, valor: d.ganancia }));
  const total7 = kpis.ultimos7.reduce((a, b) => a + b.ganancia, 0);
  const hayStockBajo = kpis.stockBajo.length > 0;

  return (
    <Pantalla
      titulo="Hola 👋"
      subtitulo="Inventario"
      refrescando={refrescando}
      onRefrescar={recargar}>
      {/* KPIs — 2x2 compacto */}
      <View style={{ marginBottom: Esp.xl }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Esp.md, justifyContent: 'space-between' }}>
          <StatKpi
            etiqueta="Ganancia hoy"
            valor={formatearBs(kpis.gananciaHoy)}
            color={kpis.gananciaHoy >= 0 ? Paleta.verde : Paleta.rojo}
            detalle={kpis.gananciaAyer >= 0 ? `+${formatearBs(kpis.gananciaAyer)} ayer` : formatearBs(kpis.gananciaAyer)}
          />
          <StatKpi
            etiqueta="Ventas hoy"
            valor={formatearBs(kpis.ventasHoy)}
            detalle={`${formatearNumero(kpis.unidadesHoy)} u`}
          />
        </View>
      </View>

      {/* Gráfico última semana */}
      <Card style={estilos.tarjeta}>
        <View style={estilos.filaEntre}>
          <View>
            <Text style={txt.seccion()}>Ganancia · 7 días</Text>
            <Text style={txt.secundario()}>Total {formatearBs(total7)}</Text>
          </View>
          <Link href="/reportes" asChild>
            <Text style={{ color: Paleta.terracota, fontWeight: '600', fontSize: 11 }}>Ver más</Text>
          </Link>
        </View>
        <BarrasSimples datos={barras} altura={96} />
      </Card>

      {/* Stock por debajo del mínimo */}
      <View style={{ marginTop: Esp.xl, marginBottom: Esp.md }}>
        <View style={estilos.filaEntre}>
          <Text style={txt.seccion()}>{hayStockBajo ? '⚠ Reposición pendiente' : 'Inventario saludable'}</Text>
          {hayStockBajo && (
            <Link href="/inventario" asChild style={{ paddingVertical: Esp.sm }}>
              <Text style={{ color: Paleta.terracota, fontWeight: '600', fontSize: 11 }}>Ver todo</Text>
            </Link>
          )}
        </View>
        {hayStockBajo ? (
          kpis.stockBajo.map((p) => (
            <CardProducto key={p.id} producto={p} compacto />
          ))
        ) : null}
      </View>

      {/* Accesos rápidos */}
      <View style={{ marginTop: Esp.xl, gap: Esp.md }}>
        <Link href="/movimientos" asChild>
          <View style={{ backgroundColor: Paleta.superficie, borderRadius: Radio.lg, borderWidth: 1, borderColor: Paleta.borde, padding: Esp.lg, alignItems: 'center', justifyContent: 'center', minWidth: 140, height: 100 }}>
            <Text style={{ fontSize: 24 }}>🔄</Text>
            <Text style={txt.cuerpo({ fontWeight: '600', marginTop: Esp.xs })}>Movimientos</Text>
            <Text style={txt.secundario()}>Entradas y salidas</Text>
          </View>
        </Link>
        <Link href="/reportes" asChild>
          <View style={{ backgroundColor: Paleta.superficie, borderRadius: Radio.lg, borderWidth: 1, borderColor: Paleta.borde, padding: Esp.lg, alignItems: 'center', justifyContent: 'center', minWidth: 140, height: 100 }}>
            <Text style={{ fontSize: 24 }}>📊</Text>
            <Text style={txt.cuerpo({ fontWeight: '600', marginTop: Esp.xs })}>Reportes</Text>
            <Text style={txt.secundario()}>Día · semana · mes</Text>
          </View>
        </Link>
      </View>
    </Pantalla>
  );
}

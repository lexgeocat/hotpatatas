import { View, StyleSheet } from 'react-native';
import { Card, Text } from 'react-native-paper';
import { Link } from 'expo-router';
import { useState, useEffect, useRef } from 'react';

import { Pantalla } from '@/components/pantalla';
import { StatKpi } from '@/components/stat-kpi';
import { BarrasSimples, type DatoBarra } from '@/components/barras-simples';
import { CardProducto } from '@/components/card-producto';
import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt, Sombra } from '@/constants/estilos';
import { formatearBs, formatearNumero, formatearPct } from '@/utils/calculos';
import { datosInicio, presupuestoVigente, leerAjuste } from '@/db/consultas';
import { useDatos } from '@/store/use-datos';
import { SFIcon } from '@/components/Icono';

type EstadoPresupuesto = 'ok' | 'alerta' | 'excedido';

export default function Dashboard() {
  const notificarCambio = useDatos((s) => s.notificarCambio);
  useDatos((s) => s.version);
  const kpis = datosInicio();
  const presupuesto = presupuestoVigente();
  const valorPollo = parseFloat(leerAjuste('valorPollo', '28'));
  const [refrescando, setRefrescando] = useState(false);

  // Para animación de KPIs: guardar valores previos
  const gananciaHoyRef = useRef(kpis.gananciaHoy);
  const ventasHoyRef = useRef(kpis.ventasHoy);

  useEffect(() => {
    gananciaHoyRef.current = kpis.gananciaHoy;
    ventasHoyRef.current = kpis.ventasHoy;
  }, [kpis.gananciaHoy, kpis.ventasHoy]);

  const recargar = () => {
    setRefrescando(true);
    notificarCambio();
    setTimeout(() => setRefrescando(false), 300);
  };

  const barras: DatoBarra[] = kpis.ultimos7.map((d) => ({ etiqueta: d.etiqueta, valor: d.ganancia }));
  const total7 = kpis.ultimos7.reduce((a, b) => a + b.ganancia, 0);
  const hayStockBajo = kpis.stockBajo.length > 0;
  const pollosEquivalentes = kpis.gananciaHoy > 0 && valorPollo > 0 ? Math.floor(kpis.gananciaHoy / valorPollo) : 0;

  return (
    <Pantalla
      titulo="Hot Patatas"
      subtitulo="Control de insumos"
      refrescando={refrescando}
      onRefrescar={recargar}>
      {/* KPIs principales — 2 tarjetas (hero) */}
      <View style={styles.kpisContainer}>
        <View style={styles.kpisRow}>
          <StatKpi
            hero
            animar
            etiqueta="Margen de insumos — hoy"
            valor={formatearBs(kpis.gananciaHoy)}
            valorNumerico={kpis.gananciaHoy}
            color={kpis.gananciaHoy >= 0 ? Paleta.verde : Paleta.rojo}
            detalle={kpis.gananciaAyer >= 0 ? `+${formatearBs(kpis.gananciaAyer)} ayer` : formatearBs(kpis.gananciaAyer)}
          />
          <StatKpi
            hero
            animar
            etiqueta="Valor interno hoy"
            valor={formatearBs(kpis.ventasHoy)}
            valorNumerico={kpis.ventasHoy}
            detalle={`${formatearNumero(kpis.unidadesHoy)} u`}
          />
        </View>
      </View>

      {/* KPI extra: equivalente en pollos (referencial) */}
      {pollosEquivalentes > 0 && (
        <View style={styles.pollosContainer}>
          <Card style={[estilos.tarjetaHero, styles.kpiPollos]}>
            <View style={styles.pollosContenido}>
              <SFIcon nombre="fork-knife" tamaño={32} color={Paleta.terracota} peso="bold" />
              <View>
                <Text style={styles.pollosLabel}>Equivalente en pollos vendidos (referencial)</Text>
                <Text style={styles.pollosValor}>{pollosEquivalentes} pollos × Bs {valorPollo.toFixed(0)}</Text>
              </View>
            </View>
            <Text style={styles.pollosNota}>
              Basado en margen de insumos de hoy ÷ precio pollo (Bs {valorPollo.toFixed(0)}). Solo orientativo.
            </Text>
          </Card>
        </View>
      )}

      {/* Presupuesto vigente — tarjeta con espina de color según estado */}
      {presupuesto && (
        <View style={styles.presupuestoContainer}>
          <Link href="/presupuesto" asChild>
            <Card style={[estilos.tarjeta, styles.presupuestoCard, { borderLeftWidth: 3, borderLeftColor: colorEstado(presupuesto.estado as EstadoPresupuesto) }]}>
              <View style={styles.presupuestoHeader}>
                <Text style={styles.presupuestoTitulo}>Presupuesto del periodo</Text>
                <BadgeEstado estado={presupuesto.estado as EstadoPresupuesto} />
              </View>
              <Text style={styles.presupuestoPeriodo}>
                {new Date(presupuesto.desde).toLocaleDateString('es-BO', { day: '2-digit', month: 'short' })} —{' '}
                {new Date(presupuesto.hasta).toLocaleDateString('es-BO', { day: '2-digit', month: 'short', year: 'numeric' })}
              </Text>
              <View style={styles.presupuestoBarras}>
                <View style={styles.presupuestoItem}>
                  <Text style={styles.presupuestoLabel}>Asignado</Text>
                  <Text style={styles.presupuestoValor}>{formatearBs(presupuesto.montoAsignado)}</Text>
                </View>
                <View style={styles.presupuestoItem}>
                  <Text style={styles.presupuestoLabel}>Gastado</Text>
                  <Text style={styles.presupuestoValor}>{formatearBs(presupuesto.gastado)}</Text>
                </View>
                <View style={styles.presupuestoItem}>
                  <Text style={styles.presupuestoLabel}>Disponible</Text>
                  <Text style={[styles.presupuestoValor, styles.disponible]}>{formatearBs(presupuesto.disponible)}</Text>
                </View>
              </View>
              <View style={styles.presupuestoProgreso}>
                <View
                  style={[
                    styles.presupuestoBarra,
                    { backgroundColor: colorEstado(presupuesto.estado as EstadoPresupuesto) },
                    { width: `${Math.min(presupuesto.porcentajeUsado, 100)}%` },
                  ]}
                />
              </View>
              <Text style={[styles.presupuestoPct, { color: colorEstado(presupuesto.estado as EstadoPresupuesto) }]}>
                {formatearPct(presupuesto.porcentajeUsado / 100)} usado · Ver más
              </Text>
            </Card>
          </Link>
        </View>
      )}

      {/* Gráfico última semana */}
      <Card style={estilos.tarjeta}>
        <View style={estilos.filaEntre}>
          <View>
            <Text style={txt.seccion()}>Margen · 7 días</Text>
            <Text style={txt.secundario()}>Total {formatearBs(total7)}</Text>
          </View>
          <Link href="/reportes" asChild>
            <Text style={{ color: Paleta.terracota, fontWeight: '600', fontSize: 11 }}>Ver más</Text>
          </Link>
        </View>
        <BarrasSimples datos={barras} altura={96} />
      </Card>

      {/* Stock por debajo del mínimo — ícono vectorial */}
      <View style={styles.stockContainer}>
        <View style={estilos.filaEntre}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.xs }}>
            {hayStockBajo && <SFIcon nombre="alert-circle-outline" tamaño={18} color={Paleta.rojo} peso="bold" />}
            <Text style={txt.seccion()}>{hayStockBajo ? 'Reposición pendiente' : 'Inventario saludable'}</Text>
          </View>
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

      {/* Accesos rápidos — íconos vectoriales grandes */}
      <View style={styles.quickLinksContainer}>
        <Link href="/movimientos" asChild>
          <View style={styles.quickCard}>
            <SFIcon nombre="arrow-up-arc" tamaño={32} color={Paleta.terracota} peso="bold" />
            <Text style={txt.cuerpo({ fontWeight: '600', marginTop: Esp.xs })}>Movimientos</Text>
            <Text style={txt.secundario()}>Entradas y salidas</Text>
          </View>
        </Link>
        <Link href="/reportes" asChild>
          <View style={styles.quickCard}>
            <SFIcon nombre="chart-bar" tamaño={32} color={Paleta.terracota} peso="bold" />
            <Text style={txt.cuerpo({ fontWeight: '600', marginTop: Esp.xs })}>Reportes</Text>
            <Text style={txt.secundario()}>Día · semana · mes</Text>
          </View>
        </Link>
      </View>
    </Pantalla>
  );
}

function BadgeEstado({ estado }: { estado: EstadoPresupuesto }) {
  const colores = {
    ok: { bg: Paleta.verdeSuave, txt: Paleta.verdeOscuro, label: 'OK' },
    alerta: { bg: Paleta.amarilloSuave, txt: Paleta.amarilloOscuro, label: '⚠ 90%' },
    excedido: { bg: Paleta.rojoSuave, txt: Paleta.rojo, label: 'Excedido' },
  };
  const c = colores[estado];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[txt.caption(), { color: c.txt, fontWeight: '700' }]}>{c.label}</Text>
    </View>
  );
}

function colorEstado(estado: EstadoPresupuesto): string {
  if (estado === 'excedido') return Paleta.rojo;
  if (estado === 'alerta') return Paleta.amarillo;
  return Paleta.verde;
}

const styles = StyleSheet.create({
  kpisContainer: { marginBottom: Esp.lg },
  kpisRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Esp.md, justifyContent: 'space-between' },
  pollosContainer: { marginBottom: Esp.lg },
  kpiPollos: { backgroundColor: Paleta.terracotaMuySuave },
  pollosContenido: { flexDirection: 'row', alignItems: 'center', gap: Esp.md, marginBottom: Esp.xs },
  pollosLabel: { fontSize: 12, color: Paleta.tintaSecundaria },
  pollosValor: { fontSize: 18, fontWeight: '700', color: Paleta.terracota },
  pollosNota: { fontSize: 10, color: Paleta.tintaSecundaria, fontStyle: 'italic' },
  presupuestoContainer: { marginBottom: Esp.lg },
  presupuestoCard: {},
  presupuestoHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Esp.xs },
  presupuestoTitulo: { fontSize: 15, fontWeight: '700', color: Paleta.tinta },
  presupuestoPeriodo: { fontSize: 11, color: Paleta.tintaSecundaria, marginBottom: Esp.md },
  presupuestoBarras: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Esp.md },
  presupuestoItem: { alignItems: 'center', flex: 1 },
  presupuestoLabel: { fontSize: 10, color: Paleta.tintaSecundaria, marginBottom: 2 },
  presupuestoValor: { fontSize: 14, fontWeight: '700', color: Paleta.tinta },
  disponible: { color: Paleta.verde },
  presupuestoProgreso: { height: 6, backgroundColor: Paleta.borde, borderRadius: 3, overflow: 'hidden', marginBottom: Esp.xs },
  presupuestoBarra: { height: '100%', borderRadius: 3 },
  presupuestoPct: { textAlign: 'right', fontSize: 11, fontWeight: '600' },
  stockContainer: { marginTop: Esp.xl, marginBottom: Esp.md },
  quickLinksContainer: { marginTop: Esp.xl, gap: Esp.md },
  quickCard: {
    backgroundColor: Paleta.superficieElevada,
    borderRadius: Radio.lg,
    borderWidth: 0,
    padding: Esp.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 140,
    height: 100,
    flex: 1,
    ...Sombra.suave,
  },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
});
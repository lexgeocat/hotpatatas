import { View, Alert, ScrollView, StyleSheet } from 'react-native';
import { Button, Card, Text, TextInput } from 'react-native-paper';
import { useState } from 'react';

import { Pantalla } from '@/components/pantalla';
import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt } from '@/constants/estilos';
import {
  crearPresupuesto,
  presupuestoVigente,
  listarPresupuestos,
} from '@/db/consultas';
import { useDatos } from '@/store/use-datos';
import { formatearBs, formatearPct } from '@/utils/calculos';
import { SFIcon } from '@/components/Icono';

type EstadoPresupuesto = 'ok' | 'alerta' | 'excedido';

export default function Presupuesto() {
  const notificarCambio = useDatos((s) => s.notificarCambio);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [monto, setMonto] = useState('');
  const [nota, setNota] = useState('');

  useDatos((s) => s.version);
  const actual = presupuestoVigente();
  const historial = listarPresupuestos();

  const guardar = () => {
    if (!desde || !hasta || !monto.trim()) {
      Alert.alert('Faltan datos', 'Completa fecha desde, hasta y monto asignado.');
      return;
    }
    const r = crearPresupuesto({
      desde,
      hasta,
      montoAsignado: parseFloat(monto),
      nota: nota.trim() || undefined,
    });
    if (r.ok) {
      setMostrarFormulario(false);
      setDesde('');
      setHasta('');
      setMonto('');
      setNota('');
      notificarCambio();
      Alert.alert('Listo', 'Presupuesto guardado');
    } else {
      Alert.alert('Error', r.error);
    }
  };

  return (
    <Pantalla titulo="Presupuesto" subtitulo="Control del dinero asignado al supervisor">
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Tarjeta principal: presupuesto vigente */}
        {actual ? (
          <Card style={[estilos.tarjeta, styles.principal]}>
            <View style={styles.headerPrincipal}>
              <Text style={styles.tituloPrincipal}>Presupuesto vigente</Text>
              <View style={styles.badges}>
                <BadgeEstado estado={actual.estado as EstadoPresupuesto} />
              </View>
            </View>

            <Text style={styles.periodo}>
              {new Date(actual.desde).toLocaleDateString('es-BO', { day: '2-digit', month: 'long' })} —{' '}
              {new Date(actual.hasta).toLocaleDateString('es-BO', { day: '2-digit', month: 'long', year: 'numeric' })}
            </Text>

            <View style={styles.barrasContainer}>
              <View style={styles.barraItem}>
                <Text style={styles.barraLabel}>Asignado</Text>
                <Text style={styles.barraValor}>{formatearBs(actual.montoAsignado)}</Text>
              </View>
              <View style={styles.barraItem}>
                <Text style={styles.barraLabel}>Gastado</Text>
                <Text style={styles.barraValor}>{formatearBs(actual.gastado)}</Text>
              </View>
              <View style={styles.barraItem}>
                <Text style={styles.barraLabel}>Disponible</Text>
                <Text style={[styles.barraValor, styles.disponible]}>{formatearBs(actual.disponible)}</Text>
              </View>
            </View>

            {/* Barra de progreso */}
            <View style={styles.progresoContainer} key={actual.id}>
              <View style={styles.progresoLabels}>
                <Text style={txt.secundario()}>0%</Text>
                <Text style={txt.secundario()}>100%</Text>
              </View>
              <View style={styles.progresoBarra}>
                <View
                  style={[
                    styles.progresoRelleno,
                    { width: `${Math.min(actual.porcentajeUsado, 100)}%` },
                    { backgroundColor: colorEstado(actual.estado as EstadoPresupuesto) },
                  ]}
                />
              </View>
              <Text style={[styles.progresoTexto, { color: colorEstado(actual.estado as EstadoPresupuesto) }]}>
                {formatearPct(actual.porcentajeUsado / 100)} usado
              </Text>
            </View>

            {actual.nota && (
              <Text style={styles.nota}>📝 {actual.nota}</Text>
            )}
          </Card>
        ) : (
          <Card style={[estilos.tarjeta, styles.sinPresupuesto]}>
            <Text style={styles.sinTitulo}>Sin presupuesto activo</Text>
            <Text style={styles.sinTexto}>
              El dueño aún no ha asignado un presupuesto para el periodo actual.
            </Text>
          </Card>
        )}

        {/* Botón nuevo presupuesto */}
        <Button
          mode={mostrarFormulario ? 'outlined' : 'contained'}
          onPress={() => setMostrarFormulario(!mostrarFormulario)}
          style={styles.nuevoBtn}
          contentStyle={{ borderRadius: Radio.md, height: 48 }}>
          <Text style={{ fontSize: 15, fontWeight: '600' }}>
            {mostrarFormulario ? 'Cancelar' : '➕  Nuevo presupuesto'}
          </Text>
        </Button>

        {/* Formulario nuevo presupuesto */}
        {mostrarFormulario && (
          <Card style={estilos.tarjeta}>
            <Text style={txt.seccion()}>Nuevo presupuesto</Text>

            <View style={styles.filaCampos}>
              <View style={styles.campo}>
                <Text style={styles.etiqueta}>Desde</Text>
                <TextInput
                  mode="outlined"
                  value={desde}
                  onChangeText={setDesde}
                  placeholder="YYYY-MM-DD"
                  keyboardType="default"
                  style={{ backgroundColor: Paleta.superficie }}
                />
              </View>
              <View style={styles.campo}>
                <Text style={styles.etiqueta}>Hasta</Text>
                <TextInput
                  mode="outlined"
                  value={hasta}
                  onChangeText={setHasta}
                  placeholder="YYYY-MM-DD"
                  keyboardType="default"
                  style={{ backgroundColor: Paleta.superficie }}
                />
              </View>
            </View>

            <View style={styles.campoMonto}>
              <Text style={styles.etiqueta}>Monto asignado (Bs)</Text>
              <TextInput
                mode="outlined"
                value={monto}
                onChangeText={setMonto}
                placeholder="5000"
                keyboardType="decimal-pad"
                style={{ backgroundColor: Paleta.superficie }}
              />
            </View>

            <View style={styles.campoNota}>
              <Text style={styles.etiqueta}>Nota (opcional)</Text>
              <TextInput
                mode="outlined"
                value={nota}
                onChangeText={setNota}
                placeholder="Ej. Presupuesto mensual Julio"
                multiline
                numberOfLines={2}
                style={{ backgroundColor: Paleta.superficie }}
              />
            </View>

            <Button
              mode="contained"
              onPress={guardar}
              style={styles.guardarBtn}
              contentStyle={{ borderRadius: Radio.md }}>
              <Text style={{ fontSize: 15, fontWeight: '600' }}>Guardar</Text>
            </Button>
          </Card>
        )}

        {/* Historial */}
        {historial.length > 0 && (
          <View style={styles.historialContainer}>
            <Text style={txt.seccion()}>Historial de periodos</Text>
            {historial.map((p) => (
              <Card key={p.id} style={[estilos.tarjeta, styles.historialItem]} elevation={1}>
                <View style={styles.historialFila}>
                  <View>
                    <Text style={styles.historialTitulo}>
                      {new Date(p.desde).toLocaleDateString('es-BO', { month: 'short' })} —{' '}
                      {new Date(p.hasta).toLocaleDateString('es-BO', { month: 'short', year: 'numeric' })}
                    </Text>
                    {p.nota && <Text style={styles.historialNota}>{p.nota}</Text>}
                  </View>
                  <View style={styles.historialValores}>
                    <Text style={styles.historialMonto}>{formatearBs(p.gastado)} / {formatearBs(p.montoAsignado)}</Text>
                    <BadgeEstado estado={p.estado as EstadoPresupuesto} />
                  </View>
                </View>
                <View style={styles.historialProgreso}>
                  <View style={styles.historialBarra}>
                    <View
                      style={[
                        styles.historialRelleno,
                        { width: `${Math.min(p.porcentajeUsado, 100)}%` },
                        { backgroundColor: colorEstado(p.estado as EstadoPresupuesto) },
                      ]}
                    />
                  </View>
                  <Text style={[txt.secundario(), { color: colorEstado(p.estado as EstadoPresupuesto) }]}>
                    {formatearPct(p.porcentajeUsado / 100)} usado · {formatearBs(p.disponible)} disp.
                  </Text>
                </View>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>
    </Pantalla>
  );
}

function BadgeEstado({ estado }: { estado: EstadoPresupuesto }) {
  const colores = {
    ok: { bg: Paleta.verdeSuave, txt: Paleta.verdeOscuro, label: 'OK', icono: 'checkmark-circle-fill' },
    alerta: { bg: Paleta.amarilloSuave, txt: Paleta.amarilloOscuro, label: '90%', icono: 'alert-circle-outline' },
    excedido: { bg: Paleta.rojoSuave, txt: Paleta.rojo, label: 'Excedido', icono: 'alert-circle-fill' },
  };
  const c = colores[estado];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
        <SFIcon nombre={c.icono} tamaño={10} color={c.txt} peso="bold" />
        <Text style={[txt.caption(), { color: c.txt, fontWeight: '700' }]}>{c.label}</Text>
      </View>
    </View>
  );
}

function colorEstado(estado: EstadoPresupuesto): string {
  if (estado === 'excedido') return Paleta.rojo;
  if (estado === 'alerta') return Paleta.amarillo;
  return Paleta.verde;
}

const styles = StyleSheet.create({
  scrollContent: { paddingBottom: Esp.xl },
  principal: { marginBottom: Esp.md },
  headerPrincipal: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Esp.xs },
  tituloPrincipal: { fontSize: 18, fontWeight: '700', color: Paleta.tinta },
  badges: { flexDirection: 'row', gap: Esp.xs },
  periodo: { color: Paleta.tintaSecundaria, fontSize: 12, marginBottom: Esp.md },
  barrasContainer: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Esp.lg },
  barraItem: { alignItems: 'center', flex: 1 },
  barraLabel: { fontSize: 11, color: Paleta.tintaSecundaria, marginBottom: 2 },
  barraValor: { fontSize: 16, fontWeight: '700', color: Paleta.tinta },
  disponible: { color: Paleta.verde },
  progresoContainer: { marginTop: Esp.md },
  progresoLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  progresoBarra: { height: 10, backgroundColor: Paleta.borde, borderRadius: 5, overflow: 'hidden' },
  progresoRelleno: { height: '100%', borderRadius: 5 },
  progresoTexto: { textAlign: 'right', marginTop: 4, fontSize: 12, fontWeight: '600' },
  nota: { marginTop: Esp.md, fontSize: 12, color: Paleta.tintaSecundaria, fontStyle: 'italic' },
  sinPresupuesto: { alignItems: 'center', paddingVertical: Esp.xl },
  sinTitulo: { fontSize: 16, fontWeight: '700', color: Paleta.tinta, marginBottom: Esp.xs },
  sinTexto: { fontSize: 13, color: Paleta.tintaSecundaria, textAlign: 'center' },
  nuevoBtn: { marginTop: Esp.lg, marginBottom: Esp.md },
  filaCampos: { flexDirection: 'row', gap: Esp.md },
  campo: { flex: 1 },
  campoMonto: { marginTop: Esp.md },
  campoNota: { marginTop: Esp.md },
  etiqueta: { fontSize: 12, fontWeight: '600', color: Paleta.tinta, marginBottom: 4 },
  guardarBtn: { marginTop: Esp.lg },
  historialContainer: { marginTop: Esp.xl },
  historialItem: { marginBottom: Esp.md },
  historialFila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  historialTitulo: { fontSize: 14, fontWeight: '600', color: Paleta.tinta },
  historialNota: { fontSize: 11, color: Paleta.tintaSecundaria },
  historialValores: { alignItems: 'flex-end', gap: Esp.xs },
  historialMonto: { fontSize: 13, fontWeight: '600', color: Paleta.tinta },
  historialProgreso: { marginTop: Esp.sm },
  historialBarra: { height: 6, backgroundColor: Paleta.borde, borderRadius: 3, overflow: 'hidden' },
  historialRelleno: { height: '100%', borderRadius: 3 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
});
import { View, Alert, ScrollView } from 'react-native';
import { Button, Card, Text, TextInput } from 'react-native-paper';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Pantalla } from '@/components/pantalla';
import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt } from '@/constants/estilos';
import { formatearBs, formatearNumero } from '@/utils/calculos';
import { listarKitsVenta, registrarVentaKit, obtenerKitVenta } from '@/db/consultas';
import { useDatos } from '@/store/use-datos';
import { SFIcon } from '@/components/Icono';

export default function Ventas() {
  const { kit } = useLocalSearchParams<{ kit?: string }>();
  const notificarCambio = useDatos((s) => s.notificarCambio);
  const [kitId, setKitId] = useState<string | null>(kit ?? null);
  const [cantidad, setCantidad] = useState('');
  const [fecha] = useState(() => new Date());
  const [nota, setNota] = useState('');

  useDatos((s) => s.version);
  const kits = listarKitsVenta(true);
  const kitSeleccionado = kitId ? obtenerKitVenta(kitId) : null;

  const guardar = () => {
    if (!kitId) return Alert.alert('Falta kit', 'Seleccioná un kit de venta');
    if (!cantidad.trim() || parseFloat(cantidad) <= 0) return Alert.alert('Cantidad inválida', 'Debe ser mayor que 0');

    const r = registrarVentaKit(kitId, parseFloat(cantidad), fecha, nota.trim() || undefined);
    if (r.ok) {
      notificarCambio();
      setCantidad('');
      setNota('');
      Alert.alert('Venta registrada', `Se generaron ${r.data?.itemsGenerados} salidas automáticamente`);
      router.back();
    } else {
      Alert.alert('Error', r.error);
    }
  };

  return (
    <Pantalla
      titulo="Registrar venta"
      subtitulo="Automatizá el descuento de insumos"
      accion={<Button mode="text" icon="arrow-left" onPress={() => router.back()}>Atrás</Button>}>
      <ScrollView contentContainerStyle={{ paddingBottom: Esp.xl }}>
        {/* Selector de kit */}
        <Text style={[txt.etiqueta(), { marginBottom: Esp.sm }]}>Kit de venta</Text>
        <Card style={[estilos.tarjeta, { padding: Esp.sm, marginBottom: Esp.lg }]}>
          {kits.length === 0 ? (
            <Text style={txt.secundario()}>No hay kits activos. Andá a Kits de venta para crear uno.</Text>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Esp.sm }}>
              {kits.map((k) => (
                <Button
                  key={k.id}
                  mode={kitId === k.id ? 'contained' : 'outlined'}
                  onPress={() => setKitId(k.id)}
                  style={{ paddingHorizontal: Esp.md, paddingVertical: Esp.sm, minWidth: 0 }}
                  contentStyle={{ borderRadius: Radio.pill, minWidth: 0 }}>
                  <Text style={{ fontSize: 13 }}>{k.nombre}</Text>
                </Button>
              ))}
            </View>
          )}
        </Card>

        {kitSeleccionado && (
          <>
            {/* Preview del kit */}
            <Card style={[estilos.tarjetaPlana, { backgroundColor: Paleta.terracotaSuave, marginBottom: Esp.lg }]}>
              <View style={estilos.filaEntre}>
                <View>
                  <Text style={txt.etiqueta()}>Insumos que se descontarán por {kitSeleccionado.unidadVenta}:</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Esp.xs, marginTop: Esp.xs }}>
                    {kitSeleccionado.items.map((item) => (
                      <View key={item.id} style={[estilos.chip, { backgroundColor: Paleta.superficie, paddingHorizontal: Esp.sm, paddingVertical: Esp.xs }]}>
                        <Text style={{ fontSize: 11, color: Paleta.terracotaOscuro }}>
                          {item.productoNombre}: {item.cantidadPorVenta} {item.productoUnidad}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
                {kitSeleccionado.precioReferencia && (
                  <Text style={{ ...txt.cuerpo(), fontWeight: '700', color: Paleta.terracota }}>
                    Ref: {formatearBs(kitSeleccionado.precioReferencia)}/{kitSeleccionado.unidadVenta}
                  </Text>
                )}
              </View>
            </Card>

            {/* Cantidad de ventas */}
            <View style={{ marginBottom: Esp.lg }}>
              <Text style={[txt.etiqueta(), { marginBottom: Esp.sm }]}>
                Cantidad de {kitSeleccionado.unidadVenta}s vendidos
              </Text>
              <TextInput
                mode="outlined"
                keyboardType="decimal-pad"
                value={cantidad}
                onChangeText={setCantidad}
                placeholder="0"
                left={<View style={{ paddingRight: Esp.xs }}><SFIcon nombre="fork-knife" tamaño={18} color={Paleta.terracota} peso="bold" /></View>}
                style={{ backgroundColor: Paleta.superficie }}
                outlineColor={Paleta.borde}
                activeOutlineColor={Paleta.terracota}
              />
            </View>

            {/* Preview de stock a descontar */}
            {cantidad && kitSeleccionado && (
              <Card style={[estilos.tarjeta, { marginBottom: Esp.lg }]}>
                <Text style={txt.seccion()}>Vista previa de descuento</Text>
                <View style={{ gap: Esp.xs, marginTop: Esp.md }}>
                  {kitSeleccionado.items.map((item) => {
                    const total = item.cantidadPorVenta * parseFloat(cantidad);
                    const sinStock = item.stockActual < total;
                    return (
                      <View key={item.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: Esp.xs }}>
                        <Text style={{ color: sinStock ? Paleta.rojo : Paleta.tinta }}>
                          {item.productoNombre}: {formatearNumero(total)} {item.productoUnidad}
                        </Text>
                        <Text style={{ color: sinStock ? Paleta.rojo : Paleta.tintaSecundaria }}>
                          Stock: {formatearNumero(item.stockActual)} {sinStock ? ' ⚠ INSUFICIENTE' : ''}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </Card>
            )}

            {/* Fecha y nota */}
            <View style={{ flexDirection: 'row', gap: Esp.md, marginBottom: Esp.lg }}>
              <View style={{ flex: 1 }}>
                <Text style={[txt.etiqueta(), { marginBottom: Esp.sm }]}>Fecha</Text>
                <TextInput
                  mode="outlined"
                  value={fecha.toLocaleDateString('es-ES')}
                  editable={false}
                  style={{ backgroundColor: Paleta.superficie }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[txt.etiqueta(), { marginBottom: Esp.sm }]}>Nota (opcional)</Text>
                <TextInput
                  mode="outlined"
                  value={nota}
                  onChangeText={setNota}
                  placeholder="Observaciones..."
                  style={{ backgroundColor: Paleta.superficie }}
                />
              </View>
            </View>

            <Button
              mode="contained"
              icon="check"
              onPress={guardar}
              disabled={!kitId || !cantidad.trim()}
              style={{ backgroundColor: Paleta.terracota }}
              contentStyle={{ borderRadius: Radio.md, height: 52 }}>
              Registrar venta y descontar stock
            </Button>
          </>
        )}
      </ScrollView>
    </Pantalla>
  );
}
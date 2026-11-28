import { View, Alert, Pressable } from 'react-native';
import { Button, Card, Text, TextInput } from 'react-native-paper';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { BotonAtras, Pantalla } from '@/components/pantalla';
import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt } from '@/constants/estilos';
import { formatearBs, formatearCosto, parsearDecimal } from '@/utils/calculos';
import { listarProductos, registrarMovimiento, obtenerProducto, costoDeProducto } from '@/db/consultas';
import { useDatos } from '@/store/use-datos';

export default function MovimientoEntrada() {
  const { producto } = useLocalSearchParams<{ producto?: string }>();
  const notificarCambio = useDatos((s) => s.notificarCambio);
  useDatos((s) => s.version);
  const productos = listarProductos().filter((p) => p.activo);
  const [productoId, setProductoId] = useState<string | null>(producto ?? null);
  const [cantidad, setCantidad] = useState('');
  const [nota, setNota] = useState('');
  const [fecha] = useState(() => new Date());

  const seleccionado = productoId ? obtenerProducto(productoId) : null;
  const costoUnit = seleccionado ? costoDeProducto(seleccionado) : 0;
  const cant = parsearDecimal(cantidad);
  const costoTotal = cant > 0 ? cant * costoUnit : 0;

  const guardar = () => {
    if (!productoId) return Alert.alert('Falta producto', 'Elegí un producto');
    if (!(cant > 0)) return Alert.alert('Cantidad inválida', 'Debe ser mayor que 0');
    const r = registrarMovimiento({ productoId, tipo: 'entrada', cantidad: cant, fecha, nota: nota.trim() || null });
    if (r.ok) {
      notificarCambio();
      router.back();
    } else Alert.alert('Error', r.error);
  };

  return (
    <Pantalla
      titulo="Nueva entrada"
      subtitulo="Sumar stock al inventario"
      accion={<BotonAtras onPress={() => router.back()} />}>
      {/* Producto */}
      <Text style={[txt.etiqueta(), { marginBottom: Esp.sm }]}>Producto</Text>
      <Card style={[estilos.tarjeta, { padding: Esp.sm, marginBottom: Esp.lg }]}>
        {productos.length === 0 ? (
          <Text style={txt.secundario()}>No hay productos activos.</Text>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Esp.sm }}>
            {productos.map((p) => {
              const activo = productoId === p.id;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => setProductoId(p.id)}
                  style={{
                    paddingHorizontal: Esp.md,
                    paddingVertical: Esp.sm,
                    borderRadius: Radio.md,
                    backgroundColor: activo ? Paleta.terracota : Paleta.grisSuave,
                  }}>
                  <Text style={{ color: activo ? '#fff' : Paleta.tinta, fontSize: 13 }}>
                    {p.nombre}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </Card>

      {seleccionado && (
        <>
          {/* Cantidad */}
          <View style={{ flexDirection: 'row', gap: Esp.md, marginBottom: Esp.lg }}>
            <View style={{ flex: 1 }}>
              <Text style={[txt.etiqueta(), { marginBottom: Esp.sm }]}>Cantidad ({seleccionado.unidadVenta})</Text>
              <TextInput
                mode="outlined"
                keyboardType="decimal-pad"
                value={cantidad}
                onChangeText={setCantidad}
                placeholder="0"
                left={<TextInput.Affix text="+" />}
                style={{ backgroundColor: Paleta.superficie }}
                outlineColor={Paleta.borde}
                activeOutlineColor={Paleta.terracota}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[txt.etiqueta(), { marginBottom: Esp.sm }]}>Fecha</Text>
              <TextInput
                mode="outlined"
                value={fecha.toLocaleDateString('es-ES')}
                editable={false}
                style={{ backgroundColor: Paleta.superficie }}
              />
            </View>
          </View>

          {/* Preview */}
          <View style={[estilos.tarjetaPlana, { backgroundColor: Paleta.terracotaSuave, marginBottom: Esp.lg }]}>
            <Text style={txt.secundario()}>
              Costo unitario: {formatearCosto(costoUnit)} · Total: {formatearBs(costoTotal)}
            </Text>
          </View>

          {/* Nota */}
          <Text style={[txt.etiqueta(), { marginBottom: Esp.sm }]}>Nota (opcional)</Text>
          <TextInput
            mode="outlined"
            value={nota}
            onChangeText={setNota}
            placeholder="Proveedor, lote…"
            multiline
            numberOfLines={2}
            style={{ backgroundColor: Paleta.superficie, marginBottom: Esp.xl }}
            outlineColor={Paleta.borde}
            activeOutlineColor={Paleta.terracota}
          />

          <Button
            mode="contained"
            icon="check"
            onPress={guardar}
            disabled={!(cant > 0)}
            contentStyle={{ borderRadius: Radio.md, height: 52 }}>
            Registrar entrada
          </Button>
        </>
      )}
    </Pantalla>
  );
}

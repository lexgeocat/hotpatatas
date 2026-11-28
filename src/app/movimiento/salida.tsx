import { View, Alert, Pressable } from 'react-native';
import { Button, Card, SegmentedButtons, Text, TextInput } from 'react-native-paper';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';

import { BotonAtras, Pantalla } from '@/components/pantalla';
import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt } from '@/constants/estilos';
import { formatearBs, formatearCosto, formatearNumero, parsearDecimal, salidaSuperaStock } from '@/utils/calculos';
import { listarProductos, registrarMovimiento, obtenerProducto, costoDeProducto } from '@/db/consultas';
import { useDatos } from '@/store/use-datos';
import { SFIcon } from '@/components/Icono';
import { useBotonAccionPrincipal, haptoExito, haptoError, haptoAdvertencia } from '@/hooks/useMicrointeracciones';

type TipoSalida = 'salida' | 'merma';

export default function MovimientoSalida() {
  const { producto } = useLocalSearchParams<{ producto?: string }>();
  const notificarCambio = useDatos((s) => s.notificarCambio);
  const modoDueno = useDatos((s) => s.modoDueno);
  useDatos((s) => s.version);
  const productos = listarProductos().filter((p) => p.activo);
  const [productoId, setProductoId] = useState<string | null>(producto ?? null);
  const [cantidad, setCantidad] = useState('');
  const [nota, setNota] = useState('');
  const [fecha] = useState(() => new Date());
  const [tipo, setTipo] = useState<TipoSalida>('salida');

  // Microinteracciones para botón principal
  const { onPressIn, onPressOut, onSuccess, onError, onWarning, estiloAnimado } = useBotonAccionPrincipal();

  useEffect(() => {
    if (modoDueno) {
      Alert.alert('Modo dueño', 'Solo lectura. Desactivá el modo dueño en Ajustes para registrar movimientos.', [{ text: 'OK', onPress: () => router.back() }]);
    }
  }, [modoDueno]);

  const seleccionado = productoId ? obtenerProducto(productoId) : null;
  const costoUnit = seleccionado ? costoDeProducto(seleccionado) : 0;
  const precioVenta = seleccionado?.precioVenta ?? null;
  const cant = parsearDecimal(cantidad);
  const costoTotal = cant > 0 ? cant * costoUnit : 0;
  const valorTotal = cant > 0 && precioVenta != null && tipo === 'salida' ? cant * precioVenta : null;
  const gananciaTotal = valorTotal != null ? valorTotal - costoTotal : null;
  const excede = !!seleccionado && cant > 0 && salidaSuperaStock(seleccionado.stockActual, cant);

  const guardar = () => {
    if (modoDueno) return Alert.alert('Modo dueño', 'Solo lectura. Desactivá el modo dueño en Ajustes.');
    if (!productoId) return Alert.alert('Falta producto', 'Elegí un producto');
    if (!(cant > 0)) return Alert.alert('Cantidad inválida', 'Debe ser mayor que 0');
    if (excede) {
      haptoAdvertencia(); // háptica de advertencia para stock insuficiente
      return Alert.alert('Stock insuficiente', `Solo hay ${formatearNumero(seleccionado!.stockActual)} ${seleccionado!.unidadVenta}.`);
    }
    const r = registrarMovimiento({ productoId, tipo, cantidad: cant, fecha, nota: nota.trim() || null });
    if (r.ok) {
      notificarCambio();
      onSuccess(); // pop animation + haptic success
      setTimeout(() => router.back(), 300);
    } else {
      onError(); // haptic error
      Alert.alert('Error', r.error);
    }
  };

  if (modoDueno) {
    return (
      <Pantalla
        titulo="Nueva salida"
        subtitulo="Solo lectura (modo dueño)"
        accion={<BotonAtras onPress={() => router.back()} />}>
        <View style={estilos.centro}>
          <Text style={{ ...txt.cuerpo(), color: Paleta.tintaSecundaria, marginTop: Esp.xl }}>
            🔒 Modo dueño activo
          </Text>
          <Text style={{ ...txt.secundario(), marginTop: Esp.md, textAlign: 'center' }}>
            Desactivá el modo dueño en Ajustes para registrar salidas o mermas.
          </Text>
        </View>
      </Pantalla>
    );
  }

  return (
    <Pantalla
      titulo="Nueva salida"
      subtitulo={tipo === 'salida' ? 'Descontar stock por consumo' : 'Registrar merma / pérdida'}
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
              const sinStock = p.stockActual <= 0;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => setProductoId(p.id)}
                  style={{
                    paddingHorizontal: Esp.md,
                    paddingVertical: Esp.sm,
                    borderRadius: Radio.md,
                    backgroundColor: activo ? (excede ? Paleta.rojo : Paleta.terracota) : Paleta.grisSuave,
                    opacity: sinStock && !activo ? 0.5 : 1,
                  }}>
                  <Text style={{ color: activo ? '#fff' : Paleta.tinta, fontSize: 13 }}>
                    {p.nombre} · {formatearNumero(p.stockActual, 0)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </Card>

      {seleccionado && (
        <>
          {/* Tipo: Uso normal / Merma */}
          <View style={{ marginBottom: Esp.lg }}>
            <Text style={[txt.etiqueta(), { marginBottom: Esp.sm }]}>Tipo de movimiento</Text>
            <SegmentedButtons
              value={tipo}
              onValueChange={(v) => setTipo(v as TipoSalida)}
              buttons={[
                { value: 'salida', label: 'Uso normal' },
                { value: 'merma', label: 'Merma / pérdida' },
              ]}
            />
            <Text style={txt.secundario()}>
              {tipo === 'salida'
                ? 'Descuenta stock y genera margen si hay tarifa interna definida.'
                : 'Descuenta stock pero NO genera margen (rotura, caducidad, error).'}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: Esp.md, marginBottom: Esp.lg }}>
            <View style={{ flex: 1 }}>
              <Text style={[txt.etiqueta(), { marginBottom: Esp.sm }]}>
                Cantidad ({seleccionado.unidadVenta})
                {excede && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.xs }}>
                    <SFIcon nombre="alert-circle-outline" tamaño={14} color={Paleta.rojo} peso="bold" />
                    <Text style={{ color: Paleta.rojo }}>Stock insuficiente</Text>
                  </View>
                )}
              </Text>
              <TextInput
                mode="outlined"
                keyboardType="decimal-pad"
                value={cantidad}
                onChangeText={setCantidad}
                placeholder="0"
                left={<TextInput.Affix text="−" />}
                error={excede}
                style={{ backgroundColor: Paleta.superficie }}
                outlineColor={Paleta.borde}
                activeOutlineColor={excede ? Paleta.rojo : Paleta.terracota}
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
          <View style={[
            estilos.tarjetaPlana,
            {
              backgroundColor: excede ? Paleta.rojoSuave : (tipo === 'merma' ? Paleta.amarilloSuave : Paleta.terracotaSuave),
              marginBottom: Esp.lg,
            },
          ]}>
            <View style={estilos.filaEntre}>
              <Text style={[txt.secundario(), { color: excede ? Paleta.rojo : (tipo === 'merma' ? Paleta.amarilloOscuro : Paleta.tintaSecundaria) }]}>
                Stock: {formatearNumero(seleccionado.stockActual)} · Costo/u: {formatearCosto(costoUnit)}
              </Text>
              {tipo === 'salida' && precioVenta != null ? (
                <Text style={[txt.cuerpo(), { fontWeight: '700', color: (gananciaTotal ?? 0) >= 0 ? Paleta.verde : Paleta.rojo }]}>
                  {gananciaTotal != null ? `${gananciaTotal >= 0 ? '+' : ''}${formatearBs(gananciaTotal)}` : '—'}
                </Text>
              ) : tipo === 'merma' ? (
                <Text style={[txt.cuerpo(), { fontWeight: '700', color: Paleta.rojo }]}>
                  Costo perdido: {formatearBs(costoTotal)}
                </Text>
              ) : (
                <Text style={[txt.caption(), { color: Paleta.anbar }]}>Tarifa interna a definir</Text>
              )}
            </View>
          </View>

          <Text style={[txt.etiqueta(), { marginBottom: Esp.sm }]}>Nota (opcional)</Text>
          <TextInput
            mode="outlined"
            value={nota}
            onChangeText={setNota}
            placeholder="Motivo, cliente…"
            multiline
            numberOfLines={2}
            style={{ backgroundColor: Paleta.superficie, marginBottom: Esp.xl }}
            outlineColor={Paleta.borde}
            activeOutlineColor={Paleta.terracota}
          />

          <Animated.View style={estiloAnimado}>
            <Button
              mode="contained"
              icon="check"
              onPress={guardar}
              onPressIn={onPressIn}
              onPressOut={onPressOut}
              disabled={!(cant > 0) || excede}
              contentStyle={{ borderRadius: Radio.md, height: 52 }}>
              {tipo === 'salida' ? 'Registrar salida' : 'Registrar merma'}
            </Button>
          </Animated.View>
        </>
      )}
    </Pantalla>
  );
}

import { View, Alert } from 'react-native';
import { Button, Card, Text, TextInput } from 'react-native-paper';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { BotonAtras, Pantalla } from '@/components/pantalla';
import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt } from '@/constants/estilos';
import { formatearNumero } from '@/utils/calculos';
import { obtenerKitVenta, agregarItemKit, actualizarItemKit, eliminarItemKit, listarProductos } from '@/db/consultas';
import { useDatos } from '@/store/use-datos';
import { SFIcon } from '@/components/Icono';

export default function KitDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const notificarCambio = useDatos((s) => s.notificarCambio);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [editandoItem, setEditandoItem] = useState<{ id: string; cantidad: string } | null>(null);
  const [productoId, setProductoId] = useState<string>('');
  const [cantidad, setCantidad] = useState('');

  useDatos((s) => s.version);
  const kit = id ? obtenerKitVenta(id) : null;

  if (!kit) {
    return (
      <Pantalla titulo="Kit" accion={<BotonAtras onPress={() => router.back()} />}>
        <Text style={txt.secundario()}>Kit no encontrado.</Text>
      </Pantalla>
    );
  }

  const productosDisponibles = listarProductos().filter((p) => p.activo);

  const guardarItem = () => {
    if (!productoId) return Alert.alert('Falta producto', 'Elegí un insumo');
    if (!cantidad.trim() || parseFloat(cantidad) <= 0) return Alert.alert('Cantidad inválida', 'Debe ser mayor que 0');

    const r = editandoItem
      ? actualizarItemKit(editandoItem.id, parseFloat(cantidad))
      : agregarItemKit(kit.id, productoId, parseFloat(cantidad));

    if (r.ok) {
      setMostrarFormulario(false);
      setEditandoItem(null);
      setProductoId('');
      setCantidad('');
      notificarCambio();
      Alert.alert('Listo', editandoItem ? 'Item actualizado' : 'Item agregado');
    } else {
      Alert.alert('Error', r.error);
    }
  };

  const eliminar = (itemId: string, itemNombre: string) => {
    Alert.alert('Eliminar item', `¿Quitar "${itemNombre}" del kit?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => {
        const r = eliminarItemKit(itemId);
        if (r.ok) notificarCambio(); else Alert.alert('Error', r.error);
      }},
    ]);
  };

  return (
    <Pantalla titulo={kit.nombre} subtitulo={`Items del kit — Venta: ${kit.unidadVenta}`} accion={<BotonAtras onPress={() => router.back()} />}>
      {/* Botón nuevo item */}
      <Button
        mode={mostrarFormulario || editandoItem ? 'outlined' : 'contained'}
        onPress={() => {
          if (editandoItem) {
            setEditandoItem(null);
          } else {
            setMostrarFormulario(!mostrarFormulario);
          }
        }}
        style={{ marginBottom: Esp.lg }}
        contentStyle={{ borderRadius: Radio.md, height: 48 }}>
        <Text style={{ fontSize: 15, fontWeight: '600' }}>
          {editandoItem ? 'Cancelar edición' : mostrarFormulario ? 'Cancelar' : '➕  Agregar insumo'}
        </Text>
      </Button>

      {/* Formulario item */}
      {(mostrarFormulario || editandoItem) && (
        <Card style={[estilos.tarjeta, { marginBottom: Esp.lg }]}>
          <Text style={txt.seccion()}>{editandoItem ? 'Editar item' : 'Agregar insumo al kit'}</Text>

          <View style={{ marginTop: Esp.md }}>
            <Text style={txt.etiqueta()}>Insumo</Text>
            <TextInput
              mode="outlined"
              value={productoId ? productosDisponibles.find(p => p.id === productoId)?.nombre ?? '' : ''}
              onChangeText={() => {}}
              editable={false}
              style={{ backgroundColor: Paleta.grisSuave }}
            />
            <View style={{ marginTop: Esp.sm, flexDirection: 'row', flexWrap: 'wrap', gap: Esp.xs }}>
              {productosDisponibles.map((p) => (
                <Button
                  key={p.id}
                  mode={productoId === p.id ? 'contained' : 'outlined'}
                  onPress={() => setProductoId(p.id)}
                  style={{ paddingHorizontal: Esp.md, paddingVertical: Esp.xs, minWidth: 0 }}
                  contentStyle={{ borderRadius: Radio.pill, minWidth: 0 }}>
                  <Text style={{ fontSize: 11 }}>{p.nombre}</Text>
                </Button>
              ))}
            </View>
          </View>

          <View style={{ marginTop: Esp.md }}>
            <Text style={txt.etiqueta()}>Cantidad por {kit.unidadVenta}</Text>
            <TextInput
              mode="outlined"
              value={cantidad}
              onChangeText={setCantidad}
              placeholder="1"
              keyboardType="decimal-pad"
              style={{ backgroundColor: Paleta.superficie }}
            />
          </View>

          <View style={{ marginTop: Esp.lg, flexDirection: 'row', gap: Esp.sm }}>
            <Button mode="contained" onPress={guardarItem} style={{ flex: 1 }} contentStyle={{ borderRadius: Radio.md }}>
              {editandoItem ? 'Guardar cambios' : 'Agregar al kit'}
            </Button>
            {editandoItem && (
              <Button mode="outlined" onPress={() => setEditandoItem(null)} style={{ flex: 1 }} contentStyle={{ borderRadius: Radio.md }}>
                Cancelar
              </Button>
            )}
          </View>
        </Card>
      )}

      {/* Lista de items */}
      {kit.items.length === 0 ? (
        <Card style={estilos.tarjeta}>
          <View style={{ alignItems: 'center', paddingVertical: Esp.xxl, gap: Esp.md }}>
            <SFIcon nombre="shippingbox" tamaño={48} color={Paleta.terracota} peso="bold" />
            <Text style={txt.cuerpo()}>El kit no tiene insumos</Text>
            <Text style={txt.secundario()}>Agregá los productos que se consumen por cada {kit.unidadVenta}</Text>
          </View>
        </Card>
      ) : (
        <View style={{ gap: Esp.sm }}>
          {kit.items.map((item) => {
            const editando = editandoItem?.id === item.id;
            return (
              <Card key={item.id} style={[estilos.tarjeta, { padding: 0 }]} elevation={1}>
                {editando ? (
                  <View style={{ padding: Esp.md, gap: Esp.md }}>
                    <Text style={txt.seccion()}>Editar cantidad</Text>
                    <TextInput
                      mode="outlined"
                      value={cantidad}
                      onChangeText={setCantidad}
                      placeholder="1"
                      keyboardType="decimal-pad"
                      autoFocus
                      style={{ backgroundColor: Paleta.superficie }}
                    />
                    <View style={{ flexDirection: 'row', gap: Esp.sm }}>
                      <Button mode="contained" onPress={guardarItem} style={{ flex: 1 }} contentStyle={{ borderRadius: Radio.md }}>
                        Guardar
                      </Button>
                      <Button mode="outlined" onPress={() => setEditandoItem(null)} style={{ flex: 1 }} contentStyle={{ borderRadius: Radio.md }}>
                        Cancelar
                      </Button>
                    </View>
                  </View>
                ) : (
                  <View style={{ padding: Esp.md }}>
                    <View style={estilos.filaEntre}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.md, flex: 1 }}>
                        <Text style={{ ...txt.cuerpo(), fontWeight: '600' }}>{item.productoNombre}</Text>
                        <View style={[estilos.chip, { backgroundColor: Paleta.terracotaSuave }]}>
                          <Text style={{ fontSize: 11, color: Paleta.terracotaOscuro }}>
                            {item.cantidadPorVenta} {item.productoUnidad}/{kit.unidadVenta}
                          </Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', gap: Esp.xs }}>
                        <Text style={[txt.caption(), { color: item.stockActual < item.cantidadPorVenta * 10 ? Paleta.rojo : Paleta.tintaSecundaria }]}>
                          Stock: {formatearNumero(item.stockActual)} {item.productoUnidad}
                        </Text>
                        <Button mode="text" icon="pencil" onPress={() => setEditandoItem({ id: item.id, cantidad: String(item.cantidadPorVenta) })}>Editar</Button>
                        <Button mode="text" color={Paleta.rojo} icon="delete" onPress={() => eliminar(item.id, item.productoNombre)}>Borrar</Button>
                      </View>
                    </View>
                  </View>
                )}
              </Card>
            );
          })}
        </View>
      )}

      {/* Acceso rápido a ventas */}
      {kit.items.length > 0 && kit.activo && (
        <Button mode="contained" icon="cart-plus" style={{ backgroundColor: Paleta.terracota, marginTop: Esp.xl }} contentStyle={{ borderRadius: Radio.md, height: 52 }} onPress={() => router.push('/ventas' as any, { kit: kit.id } as any)}>
            <Text style={{ fontSize: 16, fontWeight: '600' }}>Registrar venta con este kit</Text>
          </Button>
      )}
    </Pantalla>
  );
}
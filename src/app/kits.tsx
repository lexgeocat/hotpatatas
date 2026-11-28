import { View, Alert, ScrollView } from 'react-native';
import { Button, Card, Text, TextInput } from 'react-native-paper';
import { router } from 'expo-router';
import { useState } from 'react';

import { Pantalla } from '@/components/pantalla';
import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt } from '@/constants/estilos';
import { listarKitsVenta, crearKitVenta, actualizarKitVenta, eliminarKitVenta } from '@/db/consultas';
import { useDatos } from '@/store/use-datos';
import { SFIcon } from '@/components/Icono';

export default function Kits() {
  const notificarCambio = useDatos((s) => s.notificarCambio);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [editando, setEditando] = useState<{ id: string; nombre: string; unidadVenta: string; precioReferencia: string } | null>(null);
  const [nombre, setNombre] = useState('');
  const [unidadVenta, setUnidadVenta] = useState('pollo');
  const [precioReferencia, setPrecioReferencia] = useState('');

  useDatos((s) => s.version);
  const kits = listarKitsVenta();

  const guardar = () => {
    if (!nombre.trim() || !unidadVenta.trim()) {
      Alert.alert('Faltan datos', 'Completá nombre y unidad de venta.');
      return;
    }
    const r = editando
      ? actualizarKitVenta(editando.id, {
          nombre: nombre.trim(),
          unidadVenta: unidadVenta.trim(),
          precioReferencia: precioReferencia.trim() ? parseFloat(precioReferencia) : null,
        })
      : crearKitVenta({
          nombre: nombre.trim(),
          unidadVenta: unidadVenta.trim(),
          precioReferencia: precioReferencia.trim() ? parseFloat(precioReferencia) : undefined,
        });
    if (r.ok) {
      setMostrarFormulario(false);
      setEditando(null);
      setNombre('');
      setUnidadVenta('pollo');
      setPrecioReferencia('');
      notificarCambio();
      Alert.alert('Listo', editando ? 'Kit actualizado' : 'Kit creado');
    } else {
      Alert.alert('Error', r.error);
    }
  };

  const eliminar = (id: string, kitNombre: string) => {
    Alert.alert('Eliminar kit', `¿Borrar "${kitNombre}" y sus items?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => {
        const r = eliminarKitVenta(id);
        if (r.ok) notificarCambio(); else Alert.alert('Error', r.error);
      }},
    ]);
  };

  const toggleActivo = (kit: ReturnType<typeof listarKitsVenta>[0]) => {
    actualizarKitVenta(kit.id, { activo: !kit.activo });
    notificarCambio();
  };

  return (
    <Pantalla titulo="Kits de venta" subtitulo="Automatizá el registro de salidas por venta">
      <ScrollView contentContainerStyle={{ paddingBottom: Esp.xl }}>
        {/* Botón nuevo kit */}
        <Button
          mode={mostrarFormulario || editando ? 'outlined' : 'contained'}
          onPress={() => {
            if (editando) {
              setEditando(null);
            } else {
              setMostrarFormulario(!mostrarFormulario);
            }
          }}
          style={{ marginBottom: Esp.lg }}
          contentStyle={{ borderRadius: Radio.md, height: 48 }}>
          <Text style={{ fontSize: 15, fontWeight: '600' }}>
            {editando ? 'Cancelar edición' : mostrarFormulario ? 'Cancelar' : '➕  Nuevo kit'}
          </Text>
        </Button>

        {/* Formulario nuevo/editar kit */}
        {(mostrarFormulario || editando) && (
          <Card style={[estilos.tarjeta, { marginBottom: Esp.lg }]}>
            <Text style={txt.seccion()}>{editando ? 'Editar kit' : 'Nuevo kit'}</Text>

            <View style={{ marginTop: Esp.md }}>
              <Text style={txt.etiqueta()}>Nombre del kit</Text>
              <TextInput
                mode="outlined"
                value={nombre}
                onChangeText={setNombre}
                placeholder="Ej. Kit pollo para llevar"
                style={{ backgroundColor: Paleta.superficie }}
              />
            </View>

            <View style={{ marginTop: Esp.md }}>
              <Text style={txt.etiqueta()}>Unidad de venta</Text>
              <TextInput
                mode="outlined"
                value={unidadVenta}
                onChangeText={setUnidadVenta}
                placeholder="pollo, combo, porción"
                style={{ backgroundColor: Paleta.superficie }}
              />
            </View>

            <View style={{ marginTop: Esp.md }}>
              <Text style={txt.etiqueta()}>Precio referencia (Bs) — opcional</Text>
              <TextInput
                mode="outlined"
                value={precioReferencia}
                onChangeText={setPrecioReferencia}
                placeholder="28"
                keyboardType="decimal-pad"
                style={{ backgroundColor: Paleta.superficie }}
              />
            </View>

            <View style={{ marginTop: Esp.lg, flexDirection: 'row', gap: Esp.sm }}>
              <Button mode="contained" onPress={guardar} style={{ flex: 1 }} contentStyle={{ borderRadius: Radio.md }}>
                {editando ? 'Guardar cambios' : 'Crear kit'}
              </Button>
              {editando && (
                <Button mode="outlined" onPress={() => setEditando(null)} style={{ flex: 1 }} contentStyle={{ borderRadius: Radio.md }}>
                  Cancelar
                </Button>
              )}
            </View>
          </Card>
        )}

        {/* Lista de kits */}
        {kits.length === 0 ? (
          <Card style={estilos.tarjeta}>
            <View style={{ alignItems: 'center', paddingVertical: Esp.xxl, gap: Esp.md }}>
              <SFIcon nombre="shippingbox" tamaño={48} color={Paleta.terracota} peso="bold" />
              <Text style={txt.cuerpo()}>No hay kits configurados</Text>
              <Text style={txt.secundario()}>Creá un kit para automatizar el registro de ventas</Text>
            </View>
          </Card>
        ) : (
          kits.map((kit) => (
            <Card key={kit.id} style={[estilos.tarjeta, { marginBottom: Esp.md }]} elevation={1}>
              <View style={estilos.filaEntre}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.md, flex: 1 }}>
                  <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: kit.activo ? Paleta.verde : Paleta.gris }} />
                  <View>
                    <Text style={{ ...txt.cuerpo(), fontWeight: '600' }}>{kit.nombre}</Text>
                    <Text style={txt.caption()}>{kit.items.length} item(s) · Venta: {kit.unidadVenta}</Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.sm }}>
                  {kit.precioReferencia && (
                    <Text style={{ ...txt.caption(), color: Paleta.terracota }}>Ref: {kit.precioReferencia.toFixed(2)}/{kit.unidadVenta}</Text>
                  )}
                  <Button mode="text" icon="pencil" onPress={() => setEditando({ id: kit.id, nombre: kit.nombre, unidadVenta: kit.unidadVenta, precioReferencia: kit.precioReferencia?.toString() ?? '' })}>Editar</Button>
                  <Button mode="text" color={Paleta.rojo} icon="delete" onPress={() => eliminar(kit.id, kit.nombre)}>Borrar</Button>
                  <Button mode="text" icon="arrow-right" onPress={() => router.push(`/kits/${kit.id}` as any)}>Items</Button>
                </View>
              </View>

              {/* Resumen items */}
              {kit.items.length > 0 && (
                <View style={{ marginTop: Esp.md, paddingTop: Esp.md, borderTopWidth: 1, borderTopColor: Paleta.borde }}>
                  <Text style={txt.caption()}>Items del kit:</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Esp.xs, marginTop: Esp.xs }}>
                    {kit.items.map((item) => (
                      <View key={item.id} style={[estilos.chip, { backgroundColor: Paleta.terracotaSuave, paddingHorizontal: Esp.sm, paddingVertical: Esp.xs }]}>
                        <Text style={{ fontSize: 11, color: Paleta.terracotaOscuro }}>
                          {item.productoNombre}: {item.cantidadPorVenta} {item.productoUnidad}/{kit.unidadVenta}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* Toggle activo */}
              <View style={{ marginTop: Esp.md, flexDirection: 'row', justifyContent: 'flex-end' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.sm }}>
                  <Text style={txt.caption()}>Activo</Text>
                  <Button
                    mode={kit.activo ? 'contained' : 'outlined'}
                    onPress={() => toggleActivo(kit)}
                    style={{ paddingHorizontal: 12, paddingVertical: 4, minWidth: 0 }}
                    contentStyle={{ borderRadius: Radio.pill, minWidth: 60 }}>
                    <Text style={{ fontSize: 11, fontWeight: '600' }}>{kit.activo ? 'Sí' : 'No'}</Text>
                  </Button>
                </View>
              </View>
            </Card>
          ))
        )}
      </ScrollView>
    </Pantalla>
  );
}
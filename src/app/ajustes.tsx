import { View, Alert, ScrollView } from 'react-native';
import { Button, Card, Text, TextInput } from 'react-native-paper';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { useState } from 'react';

import { Pantalla } from '@/components/pantalla';
import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt } from '@/constants/estilos';
import {
  listarCategorias,
  crearCategoria,
  renombrarCategoria,
  eliminarCategoria,
  leerAjuste,
  guardarAjuste,
  listarUnidadesMedida,
  agregarUnidadMedida,
  exportarCopiaJson,
} from '@/db/consultas';
import { useDatos } from '@/store/use-datos';

type Categoria = ReturnType<typeof listarCategorias>[0];

export default function Ajustes() {
  const notificarCambio = useDatos((s) => s.notificarCambio);
  const [nombre, setNombre] = useState(() => leerAjuste('nombreEstablecimiento', 'Mi Restaurante'));
  const [nuevaCategoria, setNuevaCategoria] = useState('');
  const [editando, setEditando] = useState<{ id: string; nombre: string } | null>(null);
  const [nuevaUnidad, setNuevaUnidad] = useState('');
  useDatos((s) => s.version); // recalcular al cambiar datos
  const categorias = listarCategorias();
  const unidades = listarUnidadesMedida();

  const guardarNombre = () => {
    guardarAjuste('nombreEstablecimiento', nombre.trim());
    notificarCambio();
    Alert.alert('Listo', 'Nombre actualizado');
  };

  const agregarCategoria = () => {
    if (!nuevaCategoria.trim()) return;
    const r = crearCategoria({ nombre: nuevaCategoria.trim(), color: Paleta.terracota, icono: 'folder' });
    if (r.ok) { setNuevaCategoria(''); notificarCambio(); }
    else Alert.alert('Error', r.error);
  };

  const guardarEdicion = () => {
    if (!editando?.nombre.trim()) return setEditando(null);
    const r = renombrarCategoria(editando.id, editando.nombre.trim());
    if (r.ok) notificarCambio();
    else Alert.alert('Error', r.error);
    setEditando(null);
  };

  const borrarCategoria = (c: Categoria) => {
    if (c.productos > 0) {
      return Alert.alert('No se puede', `Tiene ${c.productos} producto(s) asociados.`);
    }
    Alert.alert('Eliminar categoría', `¿Borrar "${c.nombre}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => {
        const r = eliminarCategoria(c.id);
        if (r.ok) notificarCambio(); else Alert.alert('Error', r.error);
      }},
    ]);
  };

  const agregarUnidad = () => {
    if (!nuevaUnidad.trim()) return;
    const r = agregarUnidadMedida(nuevaUnidad.trim());
    if (r.ok) { setNuevaUnidad(''); notificarCambio(); }
    else Alert.alert('Error', r.error);
  };

  const exportarBackup = async () => {
    try {
      const json = exportarCopiaJson();
      const archivo = new File(Paths.document, `backup-${new Date().toISOString().slice(0, 10)}.json`);
      await archivo.write(json);
      await Sharing.shareAsync(archivo.uri, { mimeType: 'application/json', dialogTitle: 'Copia de seguridad' });
    } catch {
      Alert.alert('Error', 'No se pudo exportar');
    }
  };

  return (
    <Pantalla titulo="Ajustes" subtitulo="Preferencias y datos de la app">
      {/* Nombre del establecimiento */}
      <Card style={[estilos.tarjeta, { marginBottom: Esp.lg }]}>
        <Text style={txt.seccion()}>Establecimiento</Text>
        <Text style={[txt.secundario(), { marginTop: 2, marginBottom: Esp.md }]}>
          Aparece en el encabezado y en los reportes.
        </Text>
        <TextInput
          mode="outlined"
          label="Nombre"
          value={nombre}
          onChangeText={setNombre}
          style={{ backgroundColor: Paleta.superficie }}
          outlineColor={Paleta.borde}
          activeOutlineColor={Paleta.terracota}
        />
        <Button mode="contained-tonal" onPress={guardarNombre} style={{ marginTop: Esp.md }} contentStyle={{ borderRadius: Radio.md }}>
          Guardar
        </Button>
      </Card>

      {/* Categorías */}
      <Card style={[estilos.tarjeta, { marginBottom: Esp.lg }]}>
        <Text style={txt.seccion()}>Categorías</Text>
        <View style={{ flexDirection: 'row', gap: Esp.sm, marginTop: Esp.md, marginBottom: Esp.md }}>
          <TextInput
            mode="outlined"
            placeholder="Nueva categoría"
            value={nuevaCategoria}
            onChangeText={setNuevaCategoria}
            onSubmitEditing={agregarCategoria}
            style={{ flex: 1, backgroundColor: Paleta.superficie }}
            outlineColor={Paleta.borde}
            activeOutlineColor={Paleta.terracota}
          />
          <Button mode="contained" onPress={agregarCategoria} contentStyle={{ borderRadius: Radio.md }}>
            Agregar
          </Button>
        </View>

        {categorias.map((c) => (
          <View key={c.id} style={{ borderTopWidth: 1, borderTopColor: Paleta.borde, paddingVertical: Esp.sm }}>
            {editando?.id === c.id ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.sm }}>
                <TextInput
                  mode="outlined"
                  value={editando.nombre}
                  onChangeText={(v) => setEditando({ ...editando, nombre: v })}
                  onSubmitEditing={guardarEdicion}
                  autoFocus
                  style={{ flex: 1, backgroundColor: Paleta.superficie }}
                />
                <Button mode="text" onPress={guardarEdicion}>OK</Button>
                <Button mode="text" onPress={() => setEditando(null)}>✕</Button>
              </View>
            ) : (
              <View style={estilos.filaEntre}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.md, flex: 1 }}>
                  <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.color }} />
                  <View style={{ flex: 1 }}>
                    <Text style={txt.cuerpo()}>{c.nombre}</Text>
                    <Text style={txt.caption()}>{c.productos} producto(s)</Text>
                  </View>
                </View>
                <Button mode="text" icon="pencil" onPress={() => setEditando({ id: c.id, nombre: c.nombre })}>
                  Editar
                </Button>
                <Button mode="text" icon="delete" color={Paleta.rojo} onPress={() => borrarCategoria(c)}>
                  Borrar
                </Button>
              </View>
            )}
          </View>
        ))}
      </Card>

      {/* Unidades */}
      <Card style={[estilos.tarjeta, { marginBottom: Esp.lg }]}>
        <Text style={txt.seccion()}>Unidades de medida</Text>
        <Text style={[txt.secundario(), { marginTop: 2, marginBottom: Esp.md }]}>
          Atajos para el formulario de productos.
        </Text>
        <View style={{ flexDirection: 'row', gap: Esp.sm, marginBottom: Esp.md }}>
          <TextInput
            mode="outlined"
            placeholder="Ej. bandeja, malla, rollo"
            value={nuevaUnidad}
            onChangeText={setNuevaUnidad}
            onSubmitEditing={agregarUnidad}
            style={{ flex: 1, backgroundColor: Paleta.superficie }}
            outlineColor={Paleta.borde}
            activeOutlineColor={Paleta.terracota}
          />
          <Button mode="contained" onPress={agregarUnidad} contentStyle={{ borderRadius: Radio.md }}>
            Agregar
          </Button>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: Esp.sm }}>
            {unidades.map((u) => (
              <View key={u.id} style={[estilos.chip, { backgroundColor: Paleta.grisSuave }]}>
                <Text style={txt.cuerpo()}>{u.nombre}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      </Card>

      {/* Backup */}
      <Card style={[estilos.tarjeta, { marginBottom: Esp.lg }]}>
        <Text style={txt.seccion()}>Copia de seguridad</Text>
        <Text style={[txt.secundario(), { marginTop: 2, marginBottom: Esp.md }]}>
          Exportá todos los datos en un archivo JSON.
        </Text>
        <Button mode="outlined" icon="download" onPress={exportarBackup} contentStyle={{ borderRadius: Radio.md }}>
          Exportar JSON
        </Button>
      </Card>

      <Text style={[txt.caption(), { textAlign: 'center', marginBottom: Esp.xl }]}>
        Inventario Restaurante v1.0 · Offline-first
      </Text>
    </Pantalla>
  );
}

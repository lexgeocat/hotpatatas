import { View, Alert, ScrollView } from 'react-native';
import { Button, Card, Text, TextInput, Switch } from 'react-native-paper';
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
import { SFIcon } from '@/components/Icono';

type Categoria = ReturnType<typeof listarCategorias>[0];

export default function Ajustes() {
  const notificarCambio = useDatos((s) => s.notificarCambio);
  const modoDueno = useDatos((s) => s.modoDueno);
  const activarModoDueno = useDatos((s) => s.activarModoDueno);
  const desactivarModoDueno = useDatos((s) => s.desactivarModoDueno);
  
  const [nombre, setNombre] = useState(() => leerAjuste('nombreEstablecimiento', 'Hot Patatas'));
  const [nuevaCategoria, setNuevaCategoria] = useState('');
  const [editando, setEditando] = useState<{ id: string; nombre: string } | null>(null);
  const [nuevaUnidad, setNuevaUnidad] = useState('');
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinActual, setPinActual] = useState('');
  const [mostrarPin, setMostrarPin] = useState(false);
  useDatos((s) => s.version);
  const categorias = listarCategorias();
  const unidades = listarUnidadesMedida();

  const pinGuardado = leerAjuste('pinDueno', '');
  const hayPin = pinGuardado.length > 0;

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

  const guardarPin = () => {
    if (!pin.trim() || !pinConfirm.trim()) return Alert.alert('Falta PIN', 'Completá ambos campos');
    if (pin !== pinConfirm) return Alert.alert('No coinciden', 'Los PINs no son iguales');
    if (pin.length < 4) return Alert.alert('Muy corto', 'El PIN debe tener al menos 4 dígitos');
    guardarAjuste('pinDueno', pin);
    notificarCambio();
    setPin('');
    setPinConfirm('');
    setMostrarPin(false);
    Alert.alert('Listo', 'PIN guardado correctamente');
  };

  const cambiarPin = () => {
    if (!pinActual.trim()) return Alert.alert('Falta PIN actual', 'Ingresá el PIN actual');
    if (pinActual !== pinGuardado) return Alert.alert('Incorrecto', 'El PIN actual no es válido');
    setMostrarPin(true);
    setPinActual('');
  };

  const quitarPin = () => {
    Alert.alert('Quitar PIN', '¿Eliminar el PIN y desactivar modo dueño?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => {
        guardarAjuste('pinDueno', '');
        notificarCambio();
        if (modoDueno) desactivarModoDueno();
        Alert.alert('Listo', 'PIN eliminado');
      }},
    ]);
  };

  const handleActivarModoDueno = (value: string) => {
    if (value === pinGuardado) {
      activarModoDueno();
    } else {
      Alert.alert('Incorrecto', 'PIN inválido');
    }
  };

  const toggleModoDueno = () => {
    if (modoDueno) {
      desactivarModoDueno();
    } else {
      if (!hayPin) {
        Alert.alert('Sin PIN', 'Primero configurá un PIN en "Configurar PIN"');
        return;
      }
      Alert.prompt(
        'Modo dueño',
        'Ingresá el PIN para activar el modo solo lectura',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Activar', onPress: handleActivarModoDueno },
        ],
        'secure-text',
        pinActual
      );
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

      {/* Modo Dueño / PIN */}
      <Card style={[estilos.tarjeta, { marginBottom: Esp.lg }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.xs }}>
          <SFIcon nombre="lock-fill" tamaño={18} color={Paleta.terracota} peso="bold" />
          <Text style={txt.seccion()}>Modo dueño (solo lectura)</Text>
        </View>
        <Text style={[txt.secundario(), { marginTop: 2, marginBottom: Esp.md }]}>
          Oculta botones de registrar entradas/salidas. Ideal para que el dueño audite sin cambios accidentales.
        </Text>

        <View style={{ marginBottom: Esp.md }}>
          <View style={estilos.filaEntre}>
            <Text style={txt.cuerpo()}>Modo dueño</Text>
            <Switch
              value={modoDueno}
              onValueChange={toggleModoDueno}
              color={Paleta.terracota}
              disabled={!hayPin}
            />
          </View>
          {!hayPin && (
            <Text style={{ ...txt.caption(), color: Paleta.anbar, marginTop: Esp.xs }}>
              Configurá un PIN para habilitar el modo dueño
            </Text>
          )}
        </View>

        {!mostrarPin ? (
          <View style={{ gap: Esp.sm }}>
            {hayPin ? (
              <>
                <Button mode="outlined" icon="key" onPress={cambiarPin} contentStyle={{ borderRadius: Radio.md }}>
                  Cambiar PIN
                </Button>
                <Button mode="text" color={Paleta.rojo} onPress={quitarPin}>Quitar PIN</Button>
              </>
            ) : (
              <Button mode="contained" icon="key" onPress={() => setMostrarPin(true)} contentStyle={{ borderRadius: Radio.md }}>
                Configurar PIN
              </Button>
            )}
          </View>
        ) : (
          <View style={{ gap: Esp.md, marginTop: Esp.md }}>
            <Text style={txt.seccion()}>Nuevo PIN (mín. 4 dígitos)</Text>
            <TextInput
              mode="outlined"
              label="PIN"
              placeholder="****"
              value={pin}
              onChangeText={setPin}
              keyboardType="numeric"
              secureTextEntry
              style={{ backgroundColor: Paleta.superficie }}
              outlineColor={Paleta.borde}
              activeOutlineColor={Paleta.terracota}
            />
            <TextInput
              mode="outlined"
              label="Confirmar PIN"
              placeholder="****"
              value={pinConfirm}
              onChangeText={setPinConfirm}
              keyboardType="numeric"
              secureTextEntry
              style={{ backgroundColor: Paleta.superficie }}
              outlineColor={Paleta.borde}
              activeOutlineColor={Paleta.terracota}
            />
            <View style={{ flexDirection: 'row', gap: Esp.sm }}>
              <Button mode="contained" onPress={guardarPin} style={{ flex: 1 }} contentStyle={{ borderRadius: Radio.md }}>
                Guardar
              </Button>
              <Button mode="outlined" onPress={() => { setMostrarPin(false); setPin(''); setPinConfirm(''); }} style={{ flex: 1 }} contentStyle={{ borderRadius: Radio.md }}>
                Cancelar
              </Button>
            </View>
          </View>
        )}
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
        Hot Patatas — Insumos v1.0 · Offline-first
      </Text>
    </Pantalla>
  );
}

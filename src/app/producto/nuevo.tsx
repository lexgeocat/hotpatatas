import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Alert, View } from 'react-native';
import { Text } from 'react-native-paper';

import { BotonAtras, Pantalla } from '@/components/pantalla';
import { FormProducto } from '@/components/form-producto';
import { listarCategorias, listarUnidadesMedida } from '@/db/consultas';
import { useDatos } from '@/store/use-datos';
import { Paleta } from '@/constants/tema';
import { Esp, estilos, txt } from '@/constants/estilos';

export default function ProductoNuevo() {
  const modoDueno = useDatos((s) => s.modoDueno);
  useDatos((s) => s.version);
  const categorias = listarCategorias();
  const unidades = listarUnidadesMedida();
  const defaultValues = useMemo(
    () => ({ categoriaId: categorias[0]?.id ?? '', stockMinimo: '0' }),
    [categorias],
  );

  useEffect(() => {
    if (modoDueno) {
      Alert.alert('Modo dueño', 'Solo lectura. Desactivá el modo dueño en Ajustes para crear productos.', [{ text: 'OK', onPress: () => router.back() }]);
    }
  }, [modoDueno]);

  if (modoDueno) {
    return (
      <Pantalla
        titulo="Nuevo producto"
        subtitulo="Solo lectura (modo dueño)"
        accion={<BotonAtras onPress={() => router.back()} />}>
        <View style={estilos.centro}>
          <Text style={{ ...txt.cuerpo(), color: Paleta.tintaSecundaria, marginTop: Esp.xl }}>
            🔒 Modo dueño activo
          </Text>
          <Text style={{ ...txt.secundario(), marginTop: Esp.md, textAlign: 'center' }}>
            Desactivá el modo dueño en Ajustes para crear productos.
          </Text>
        </View>
      </Pantalla>
    );
  }

  return (
    <Pantalla
      titulo="Nuevo producto"
      subtitulo="Cargá los datos de compra y venta"
      accion={<BotonAtras onPress={() => router.back()} />}>
      <FormProducto
        inicial={null}
        defaultValues={defaultValues}
        categorias={categorias}
        unidades={unidades}
      />
    </Pantalla>
  );
}

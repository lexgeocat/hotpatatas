import { Pressable, ScrollView, View, Text, Animated } from 'react-native';
import { Chip, FAB, TextInput } from 'react-native-paper';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMemo, useState } from 'react';

import { Pantalla, EstadoVacio } from '@/components/pantalla';
import { CardProducto } from '@/components/card-producto';
import { Paleta } from '@/constants/tema';
import { Esp, estilos } from '@/constants/estilos';
import { listarProductos, listarCategorias } from '@/db/consultas';
import { useDatos } from '@/store/use-datos';
import { usePressScale } from '@/hooks/useMicrointeracciones';

export default function Inventario() {
  const insets = useSafeAreaInsets();
  useDatos((s) => s.version);
  const [busqueda, setBusqueda] = useState('');
  const [categoriaId, setCategoriaId] = useState<string | null>(null);

  // Press scale para FAB usando hook
  const { onPressIn: onFABPressIn, onPressOut: onFABPressOut, estiloAnimado: fabStyle } = usePressScale(0.92);

  // Lazy initializers: la DB se consulta una sola vez al montar.
  const categorias = listarCategorias().map((c) => ({ id: c.id, nombre: c.nombre, color: c.color }));
  const productos = listarProductos({
    busqueda: busqueda.trim() || undefined,
    categoriaId,
  });

  const chips = useMemo(
    () => [
      { id: '', label: 'Todos', color: Paleta.terracota },
      ...categorias.map((c) => ({ ...c, label: c.nombre })),
    ],
    [categorias],
  );
  const total = productos.reduce((a, p) => a + p.stockActual, 0);

  return (
    <View style={[estilos.raiz, { flex: 1 }]}>
      <Pantalla
        titulo="Inventario"
        subtitulo={`${productos.length} productos · ${Math.round(total).toLocaleString('es-ES')} unidades`}>
        {/* Buscador */}
        <TextInput
          mode="outlined"
          placeholder="Buscar producto…"
          value={busqueda}
          onChangeText={setBusqueda}
          left={<TextInput.Icon icon="magnify" />}
          style={{ backgroundColor: Paleta.superficie, marginBottom: Esp.md }}
          outlineColor={Paleta.borde}
          activeOutlineColor={Paleta.terracota}
        />

        {/* Filtros por categoría */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: Esp.md }}>
          {chips.map((c) => {
            const activo = categoriaId === c.id;
            return (
              <Chip
                key={c.id || 'todos'}
                selected={activo}
                onPress={() => setCategoriaId(c.id || null)}
                style={{
                  marginRight: Esp.sm,
                  backgroundColor: activo ? Paleta.terracota : Paleta.grisSuave,
                }}
                textStyle={{ color: activo ? '#fff' : Paleta.tinta, fontSize: 13 }}>
                {c.label}
              </Chip>
            );
          })}
        </ScrollView>

        {/* Lista */}
        {productos.length === 0 ? (
          <EstadoVacio
            icono="magnifyingglass"
            titulo={busqueda || categoriaId ? 'Sin resultados' : 'Sin productos'}
            detalle={busqueda || categoriaId ? 'Probá con otra búsqueda' : 'Tocá + para agregar el primero'}
          />
        ) : (
          <View style={{ gap: 0 }}>
            {productos.map((p) => (
              <CardProducto key={p.id} producto={p} />
            ))}
          </View>
        )}
      </Pantalla>

      {/* FAB por encima de la barra inferior */}
      <Animated.View style={[{ position: 'absolute', right: Esp.lg, bottom: insets.bottom + Esp.lg }, fabStyle] as any}>
        <Pressable
          onPress={() => router.push('/producto/nuevo' as any)}
          onPressIn={onFABPressIn}
          onPressOut={onFABPressOut}
          style={{ backgroundColor: Paleta.terracota, borderRadius: 28, paddingHorizontal: 20, paddingVertical: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ fontSize: 24 }}>+</Text>
            <Text style={{ color: '#fff', fontWeight: '600', fontSize: 14 }}>Nuevo</Text>
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable, RefreshControl, ScrollView, StyleProp, View, ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native-paper';
import { SFIcon } from './Icono';

import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt } from '@/constants/estilos';

/**
 * Contenedor base de todas las pantallas.
 *
 * - Respeta la barra de estado (superior) y la barra de navegación / home
 *   indicator (inferior) usando `useSafeAreaInsets`.
 * - La prop `disableAutomaticContentInsets` en NativeTabs evita que el
 *   sistema aplique insets dobles: acá los controlamos nosotros.
 * - Padding horizontal y espaciado consistente vía tokens de diseño.
 */
export function Pantalla({
  children,
  titulo,
  subtitulo,
  accion,
  sinScroll = false,
  refrescando,
  onRefrescar,
  estiloContenido,
  paddingHorizontal = true,
}: {
  children: ReactNode;
  titulo?: string;
  subtitulo?: string;
  accion?: ReactNode;
  sinScroll?: boolean;
  refrescando?: boolean;
  onRefrescar?: () => void;
  estiloContenido?: StyleProp<ViewStyle>;
  paddingHorizontal?: boolean;
}) {
  const insets = useSafeAreaInsets();

  // NativeTabs usa `disableAutomaticContentInsets`, así que acá controlamos
  // ambos extremos: barra de estado arriba y home indicator abajo.
  const padArriba = insets.top + Esp.md;
  const padAbajo = insets.bottom + Esp.lg;
  const padHorizontal = paddingHorizontal ? Esp.lg : 0;

  const contenido = (
    <>
      {titulo ? (
        <View style={{ marginBottom: Esp.lg }}>
          <View style={estilos.filaEntre}>
            <Text style={txt.titulo()}>{titulo}</Text>
            {accion}
          </View>
          {subtitulo ? (
            <Text style={[txt.secundario(), { marginTop: Esp.xs }]}>{subtitulo}</Text>
          ) : null}
        </View>
      ) : null}
      {children}
    </>
  );

  const contentStyle: ViewStyle = {
    paddingTop: padArriba,
    paddingBottom: padAbajo,
    paddingHorizontal: padHorizontal,
  };

  if (sinScroll) {
    return (
      <View style={[estilos.raiz, estiloContenido]}>
        <View style={[{ flex: 1 }, contentStyle]}>{contenido}</View>
      </View>
    );
  }

  return (
    <View style={[estilos.raiz, estiloContenido]}>
      <ScrollView
        contentContainerStyle={contentStyle}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefrescar ? (
            <RefreshControl
              refreshing={refrescando ?? false}
              onRefresh={onRefrescar}
              colors={[Paleta.terracota]}
              tintColor={Paleta.terracota}
            />
          ) : undefined
        }>
        {contenido}
      </ScrollView>
    </View>
  );
}

/** Botón de retroceso para pantallas hijas (las tabs nativas no lo incluyen). */
export function BotonAtras({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Volver"
      hitSlop={12}
      style={({ pressed }) => ({
        width: 36,
        height: 36,
        borderRadius: Radio.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? Paleta.grisSuave : Paleta.terracotaSuave,
      })}>
      <SFIcon nombre="chevron.left" tamaño={24} color={Paleta.terracotaOscuro} peso="bold" />
    </Pressable>
  );
}

/** Estado vacío con ícono vectorial en círculo de superficie hundida. */
export function EstadoVacio({
  titulo,
  detalle,
  icono = 'cube-outline',
}: {
  titulo: string;
  detalle?: string;
  icono?: string;
}) {
  return (
    <View style={estilos.Vacio}>
      <View style={{
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: Paleta.superficieHundida,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: Esp.md,
      }}>
        <SFIcon nombre={icono} tamaño={28} color={Paleta.tintaSecundaria} peso="medium" />
      </View>
      <Text style={txt.seccion({ textAlign: 'center' })}>{titulo}</Text>
      {detalle ? <Text style={txt.secundario({ textAlign: 'center' })}>{detalle}</Text> : null}
    </View>
  );
}

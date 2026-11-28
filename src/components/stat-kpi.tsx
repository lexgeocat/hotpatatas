import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, interpolate, Extrapolate } from 'react-native-reanimated';

import { Paleta } from '@/constants/tema';
import { Esp, estilos, txt } from '@/constants/estilos';

/** Tarjeta de KPI compacta para dashboard y reportes — usa Space Grotesk para cifras. */
export function StatKpi({
  etiqueta,
  valor,
  detalle,
  color,
  hero = false,
  animar = false,
  valorNumerico,
}: {
  etiqueta: string;
  valor: string;
  detalle?: string;
  color?: string;
  /** Si true, usa radio XL y tipografía hero (dashboard principal). */
  hero?: boolean;
  /** Si true, anima el cambio de valor numérico. */
  animar?: boolean;
  /** Valor numérico para animación (si se provee, usa animación de conteo). */
  valorNumerico?: number;
}) {
  const valorAnimado = useSharedValue(valorNumerico ?? 0);
  const valorAnterior = useSharedValue(valorNumerico ?? 0);

  // Animar cuando cambia valorNumerico
  if (animar && valorNumerico !== undefined && valorNumerico !== valorAnterior.value) {
    valorAnimado.value = withTiming(valorNumerico, { duration: 400, easing: (t) => t * t * (3 - 2 * t) });
    valorAnterior.value = valorNumerico;
  }

  const estiloContador = useAnimatedStyle(() => ({
    opacity: 1, // placeholder para forzar re-render del texto animado
  }));

  const formatearConAnimacion = (val: number) => {
    // Formateo simple para mostrar durante animación
    return val.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  return (
    <View
      style={[
        hero ? estilos.tarjetaHero : estilos.tarjeta,
        {
          flex: 1,
          minWidth: hero ? 160 : 140,
          padding: hero ? Esp.xl : Esp.md,
          gap: 2,
        },
      ]}>
      <Text style={txt.etiqueta()}>{etiqueta}</Text>
      <Animated.Text
        style={[hero ? txt.kpiHero() : txt.kpi(), { color: color ?? Paleta.tinta, marginTop: hero ? Esp.xs : 2 }]}
        numberOfLines={1}>
        {animar && valorNumerico !== undefined
          ? formatearConAnimacion(valorAnimado.value)
          : valor}
      </Animated.Text>
      {detalle ? (
        <Text style={[txt.secundario(), { fontSize: hero ? 12 : 11 }]} numberOfLines={1}>
          {detalle}
        </Text>
      ) : null}
    </View>
  );
}

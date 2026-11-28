import { View } from 'react-native';
import { Text } from 'react-native-paper';

import { Paleta } from '@/constants/tema';
import { Esp, estilos, txt } from '@/constants/estilos';

/** Tarjeta de KPI compacta para dashboard y reportes — usa Space Grotesk para cifras. */
export function StatKpi({
  etiqueta,
  valor,
  detalle,
  color,
  hero = false,
}: {
  etiqueta: string;
  valor: string;
  detalle?: string;
  color?: string;
  /** Si true, usa radio XL y tipografía hero (dashboard principal). */
  hero?: boolean;
}) {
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
      <Text
        style={[hero ? txt.kpiHero() : txt.kpi(), { color: color ?? Paleta.tinta, marginTop: hero ? Esp.xs : 2 }]}
        numberOfLines={1}>
        {valor}
      </Text>
      {detalle ? (
        <Text style={[txt.secundario(), { fontSize: hero ? 12 : 11 }]} numberOfLines={1}>
          {detalle}
        </Text>
      ) : null}
    </View>
  );
}

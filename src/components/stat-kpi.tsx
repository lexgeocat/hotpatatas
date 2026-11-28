import { View } from 'react-native';
import { Text } from 'react-native-paper';

import { Paleta } from '@/constants/tema';
import { Esp, Tipografia, estilos } from '@/constants/estilos';

/** Tarjeta de KPI compacta para dashboard y reportes (plan §7). */
export function StatKpi({
  etiqueta,
  valor,
  detalle,
  color,
}: {
  etiqueta: string;
  valor: string;
  detalle?: string;
  color?: string;
}) {
  return (
    <View
      style={[
        estilos.tarjeta,
        {
          flex: 1,
          minWidth: 140,
          padding: Esp.md,
          gap: 2,
        },
      ]}>
      <Text style={Tipografia.etiqueta}>{etiqueta}</Text>
      <Text
        style={[Tipografia.kpi, { color: color ?? Paleta.tinta, marginTop: 2, fontSize: 18 }]}
        numberOfLines={1}>
        {valor}
      </Text>
      {detalle ? (
        <Text style={[Tipografia.secundario, { fontSize: 11 }]} numberOfLines={1}>
          {detalle}
        </Text>
      ) : null}
    </View>
  );
}

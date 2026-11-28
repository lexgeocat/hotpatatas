import { View } from 'react-native';
import { Text } from 'react-native-paper';

import { Paleta } from '@/constants/tema';
import { Esp, Radio } from '@/constants/estilos';

export interface DatoBarra {
  etiqueta: string;
  valor: number;
}

/**
 * Mini gráfico de barras con Views (sin react-native-svg) para no exigir
 * build nativo en Expo Go. Suficiente para ganancia por día (plan §7).
 */
export function BarrasSimples({
  datos,
  altura = 96,
  color = Paleta.terracota,
}: {
  datos: DatoBarra[];
  altura?: number;
  color?: string;
}) {
  const max = datos.reduce((acc, d) => Math.max(acc, d.valor), 0);
  const barraMax = altura - 22;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: Esp.xs,
        height: altura,
        marginTop: Esp.md,
      }}>
      {datos.map((d, i) => {
        const h = max > 0 ? Math.round((d.valor / max) * barraMax) : 0;
        const alto = d.valor > 0 ? Math.max(h, 5) : 3;
        return (
          <View key={`${d.etiqueta}-${i}`} style={{ flex: 1, height: altura, justifyContent: 'flex-end', alignItems: 'center' }}>
            <View
              style={{
                width: '70%',
                maxWidth: 26,
                height: alto,
                borderRadius: Radio.sm,
                backgroundColor: d.valor > 0 ? color : Paleta.borde,
              }}
            />
            <Text
              style={{ color: Paleta.tintaSecundaria, fontSize: 9, marginTop: 4, textAlign: 'center' }}
              numberOfLines={1}>
              {d.etiqueta}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

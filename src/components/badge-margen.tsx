import { Text } from 'react-native-paper';
import { View } from 'react-native';

import { Paleta } from '@/constants/tema';
import { formatearPct, nivelMargen } from '@/utils/calculos';

const COLORES_NIVEL = {
  alto: { texto: Paleta.verde, fondo: Paleta.verdeSuave },
  medio: { texto: Paleta.anbar, fondo: Paleta.anbarSuave },
  bajo: { texto: Paleta.rojo, fondo: Paleta.rojoSuave },
  ninguno: { texto: Paleta.gris, fondo: Paleta.grisSuave },
} as const;

function Pillo({ texto, textoColor, fondoColor }: { texto: string; textoColor: string; fondoColor: string }) {
  return (
    <View
      style={{
        backgroundColor: fondoColor,
        borderRadius: 999,
        paddingHorizontal: 9,
        paddingVertical: 3,
        alignSelf: 'flex-start',
      }}>
      <Text style={{ color: textoColor, fontSize: 12, fontWeight: '600' }}>{texto}</Text>
    </View>
  );
}

/**
 * Badge de margen (plan §9): verde si margen ≥ 30%, ámbar si ≥ 10%,
 * rojo si < 10%, gris si no hay precio de venta definido.
 */
export function BadgeMargen({
  margen,
  tienePrecioVenta,
  etiqueta,
}: {
  margen: number | null;
  tienePrecioVenta?: boolean;
  etiqueta?: string;
}) {
  if (tienePrecioVenta === false) {
    return <Pillo texto={etiqueta ?? 'A definir'} textoColor={COLORES_NIVEL.bajo.texto} fondoColor={COLORES_NIVEL.bajo.fondo} />;
  }
  const nivel = nivelMargen(margen);
  return <Pillo texto={etiqueta ?? formatearPct(margen)} textoColor={COLORES_NIVEL[nivel].texto} fondoColor={COLORES_NIVEL[nivel].fondo} />;
}
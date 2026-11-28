import { Text } from 'react-native-paper';
import { View } from 'react-native';
import { SFIcon } from './Icono';

import { Paleta } from '@/constants/tema';
import { formatearPct, nivelMargen } from '@/utils/calculos';

const COLORES_NIVEL = {
  alto: { texto: Paleta.verde, fondo: Paleta.verdeSuave, icono: 'checkmark-circle-fill' },
  medio: { texto: Paleta.anbar, fondo: Paleta.anbarSuave, icono: 'remove-circle-outline' },
  bajo: { texto: Paleta.rojo, fondo: Paleta.rojoSuave, icono: 'alert-circle-outline' },
  ninguno: { texto: Paleta.gris, fondo: Paleta.grisSuave, icono: 'help-circle-outline' },
} as const;

function Pillo({ texto, textoColor, fondoColor, icono }: { texto: string; textoColor: string; fondoColor: string; icono: string }) {
  return (
    <View
      style={{
        backgroundColor: fondoColor,
        borderRadius: 999,
        paddingHorizontal: 9,
        paddingVertical: 3,
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
      }}>
      <SFIcon nombre={icono} tamaño={12} color={textoColor} peso="bold" />
      <Text style={{ color: textoColor, fontSize: 12, fontWeight: '600' }}>{texto}</Text>
    </View>
  );
}

/**
 * Badge de margen (plan §9): verde si margen ≥ 30%, ámbar si ≥ 10%,
 * rojo si < 10%, gris si no hay precio de venta definido.
 * Incluye ícono para no depender solo del color (accesibilidad).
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
    return <Pillo texto={etiqueta ?? 'A definir'} textoColor={COLORES_NIVEL.bajo.texto} fondoColor={COLORES_NIVEL.bajo.fondo} icono={COLORES_NIVEL.bajo.icono} />;
  }
  const nivel = nivelMargen(margen);
  return <Pillo texto={etiqueta ?? formatearPct(margen)} textoColor={COLORES_NIVEL[nivel].texto} fondoColor={COLORES_NIVEL[nivel].fondo} icono={COLORES_NIVEL[nivel].icono} />;
}
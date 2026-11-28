import { Text } from 'react-native-paper';
import { Pressable } from 'react-native';

import { Paleta } from '@/constants/tema';

/**
 * Chip seleccionable con target táctil grande (plan §9 accesibilidad).
 * Se usa en filtros por categoría, unidades de medida, etc.
 */
export function ChipPulso({
  texto,
  color,
  activo = false,
  onPulsar,
}: {
  texto: string;
  /** Color de fondo cuando está activo (por defecto terracota). */
  color?: string;
  activo?: boolean;
  onPulsar?: () => void;
}) {
  const fondo = activo ? (color ?? Paleta.terracota) : Paleta.grisSuave;
  const textoColor = activo ? '#FFFFFF' : Paleta.tinta;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      onPress={onPulsar}
      style={({ pressed }) => ({
        backgroundColor: fondo,
        borderRadius: 999,
        paddingHorizontal: 14,
        paddingVertical: 10,
        marginRight: 8,
        opacity: pressed ? 0.8 : 1,
        borderWidth: 1,
        borderColor: activo ? 'transparent' : Paleta.borde,
      })}>
      <Text style={{ color: textoColor, fontSize: 13.5, fontWeight: '500' }}>{texto}</Text>
    </Pressable>
  );
}
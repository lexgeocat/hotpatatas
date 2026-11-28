import { Platform, View, ViewStyle, Pressable } from 'react-native';
import { useEffect, useState } from 'react';
import { Text } from 'react-native-paper';
import { Paleta } from '@/constants/tema';

/**
 * Wrapper para GlassView de iOS 26+ (Liquid Glass) con fallback automático.
 * 
 * En iOS 26+: usa GlassView nativo con UIVisualEffectView real
 * En Android / iOS < 26 / Reduce Transparency: cae a View sólida con estilos
 * 
 * Props:
 * - style: estilos adicionales (se combinan con el fallback)
 * - children: contenido del glass
 * - tintColor: color de tinte del vidrio (solo iOS 26+)
 * - intensity: 'clear' | 'regular' | 'prominent' (solo iOS 26+)
 * - interactive: si el vidrio responde a gestos (solo iOS 26+)
 * - fallbackStyle: estilos para el fallback (Android/iOS<26/reduceTransparency)
 */

type GlassIntensity = 'clear' | 'regular' | 'prominent';

interface GlassViewProps {
  children: React.ReactNode;
  style?: ViewStyle;
  tintColor?: string;
  intensity?: GlassIntensity;
  interactive?: boolean;
  fallbackStyle?: ViewStyle;
}

// Estado global para disponibilidad de GlassView
let GlassViewNative: any = null;
let GlassContainerNative: any = null;
let glassAvailable = false;

// Cargar módulo nativo solo en iOS
if (Platform.OS === 'ios') {
  Promise.resolve().then(() => {
    try {
      const glassModule = require('expo-glass-effect');
      GlassViewNative = glassModule.GlassView;
      GlassContainerNative = glassModule.GlassContainer;
      glassAvailable = true;
    } catch {
      // expo-glass-effect no disponible, usar fallback
    }
  });
}

// Hook para verificar disponibilidad de Liquid Glass
function useGlassAvailable() {
  const [available] = useState(() => Platform.OS === 'ios' && glassAvailable);
  return available;
}

export function GlassView({
  children,
  style,
  tintColor = Paleta.terracota,
  intensity = 'regular',
  interactive = true,
  fallbackStyle,
}: GlassViewProps) {
  const glassAvailable = useGlassAvailable();
  const shouldUseNative = glassAvailable && Platform.OS === 'ios';

  if (shouldUseNative && GlassViewNative) {
    return (
      <GlassViewNative
        style={[{ backgroundColor: 'transparent' }, style]}
        tintColor={tintColor}
        glassEffectStyle={intensity}
        isInteractive={interactive}>
        {children}
      </GlassViewNative>
    );
  }

  // Fallback: View con estilo sólido que imita el glass
  const fallbackBackground = intensity === 'clear' 
    ? 'rgba(255,255,255,0.85)' 
    : intensity === 'prominent' 
      ? 'rgba(255,255,255,0.95)' 
      : 'rgba(255,255,255,0.9)';

  return (
    <View
      style={[
        {
          backgroundColor: fallbackBackground,
          borderRadius: 16,
          borderWidth: 0.5,
          borderColor: 'rgba(0,0,0,0.05)',
          ...style,
        },
        fallbackStyle,
      ]}>
      {children}
    </View>
  );
}

/**
 * GlassContainer - agrupa múltiples GlassView para que se "funden" entre sí
 * En iOS 26+ usa GlassContainer nativo, en fallback usa View normal
 */
export function GlassContainer({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const available = useGlassAvailable();
  const shouldUseNative = available && Platform.OS === 'ios';

  if (shouldUseNative && GlassContainerNative) {
    return <GlassContainerNative style={style}>{children}</GlassContainerNative>;
  }

  return <View style={style}>{children}</View>;
}

/**
 * Componente FAB con GlassView en iOS 26+
 */
interface GlassFABProps {
  onPress: () => void;
  icon: string;
  label?: string;
  style?: ViewStyle;
  tintColor?: string;
  intensity?: GlassIntensity;
  accessibilityLabel?: string;
}

export function GlassFAB({
  onPress,
  icon,
  label,
  style,
  tintColor = Paleta.terracota,
  intensity = 'regular',
  accessibilityLabel,
}: GlassFABProps) {
  const glassAvailable = useGlassAvailable();
  const shouldUseNative = glassAvailable && Platform.OS === 'ios';

  if (shouldUseNative && GlassViewNative) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => ({
          opacity: pressed ? 0.8 : 1,
        })}>
        <GlassViewNative
          style={[{ 
            paddingHorizontal: 20, 
            paddingVertical: 12, 
            borderRadius: 28,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            ...style 
          }]}
          tintColor={tintColor}
          glassEffectStyle={intensity}
          isInteractive={true}>
          <Text style={{ fontSize: 24 }}>{icon}</Text>
          {label && <Text style={{ color: '#fff', fontWeight: '600', fontSize: 14 }}>{label}</Text>}
        </GlassViewNative>
      </Pressable>
    );
  }

  // Fallback
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => ({
        backgroundColor: pressed ? tintColor + 'CC' : tintColor,
        borderRadius: 28,
        paddingHorizontal: 20,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        ...style,
      })}>
      <Text style={{ fontSize: 22 }}>{icon}</Text>
      {label && <Text style={{ color: '#fff', fontWeight: '600', fontSize: 14 }}>{label}</Text>}
    </Pressable>
  );
}

// export { isLiquidGlassAvailable }; // deprecated - use useGlassAvailable() hook instead
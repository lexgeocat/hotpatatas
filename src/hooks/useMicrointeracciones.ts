import { useCallback, useRef, useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  withSpring,
  withTiming,
  withSequence,
  withDelay,
  runOnJS,
  useSharedValue,
  useAnimatedStyle,
  interpolate,
  Extrapolate,
} from 'react-native-reanimated';

/**
 * Hook centralizado para hápticas y microinteracciones.
 * Respeta automáticamente la configuración de accesibilidad "Reducir movimiento".
 */

// Cache de preferencias de accesibilidad
let reduceMotionCache: boolean | null = null;
let reduceTransparencyCache: boolean | null = null;

async function actualizarCacheAccesibilidad() {
  reduceMotionCache = await AccessibilityInfo.isReduceMotionEnabled();
  reduceTransparencyCache = await AccessibilityInfo.isReduceTransparencyEnabled();
}

// Inicializar cache
actualizarCacheAccesibilidad();

/** Háptica de éxito (guardado correcto) */
export function haptoExito() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

/** Háptica de advertencia (stock bajo, presupuesto excedido) */
export function haptoAdvertencia() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
}

/** Háptica de error (fallo al guardar) */
export function haptoError() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
}

/** Háptica ligera (tap en botón, cambio de tab) */
export function haptoLigero() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

/** Háptica media (FAB press) */
export function haptoMedio() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

/** Háptica fuerte (confirmaciones importantes) */
export function haptoFuerte() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
}

/**
 * Hook para animación de "pop" al guardar con éxito.
 * Escala: 0 → 1.1 → 1 con spring.
 * Devuelve el shared value para poder combinarlo con otras animaciones.
 */
export function usePopAnimation() {
  const scale = useSharedValue(1);
  const reduceMotion = reduceMotionCache ?? false;

  const animar = () => {
    if (reduceMotion) {
      scale.value = 1;
      return;
    }
    scale.value = withSequence(
      withSpring(1.1, { damping: 12, stiffness: 150 }),
      withSpring(1, { damping: 15, stiffness: 200 })
    );
  };

  const estiloAnimado = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return { animar, estiloAnimado, scale };
}

/**
 * Hook para animación de conteo numérico (KPIs).
 * Interpola de valor anterior a nuevo en ~400ms.
 */
export function useContadorAnimado(valorInicial = 0) {
  const valorAnimado = useSharedValue(valorInicial);
  const reduceMotion = reduceMotionCache ?? false;

  const animarA = (nuevoValor: number) => {
    if (reduceMotion) {
      valorAnimado.value = nuevoValor;
      return;
    }
    valorAnimado.value = withTiming(nuevoValor, { duration: 400, easing: (t) => t * t * (3 - 2 * t) });
  };

  return { valorAnimado, animarA };
}

/**
 * Hook para shake horizontal (alertas de stock bajo, presupuesto excedido).
 */
export function useShake() {
  const translateX = useSharedValue(0);
  const reduceMotion = reduceMotionCache ?? false;

  const animar = () => {
    if (reduceMotion) return;
    translateX.value = withSequence(
      withTiming(-8, { duration: 50 }),
      withTiming(8, { duration: 50 }),
      withTiming(-6, { duration: 50 }),
      withTiming(6, { duration: 50 }),
      withTiming(-4, { duration: 50 }),
      withTiming(4, { duration: 50 }),
      withTiming(-2, { duration: 50 }),
      withTiming(2, { duration: 50 }),
      withTiming(0, { duration: 50 })
    );
  };

  const estiloAnimado = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return { animar, estiloAnimado };
}

/**
 * Hook para escala al presionar (botones, FABs, tarjetas clickeables).
 * Devuelve el shared value para poder combinarlo con otras animaciones.
 */
export function usePressScale(factor = 0.96) {
  const scale = useSharedValue(1);
  const reduceMotion = reduceMotionCache ?? false;

  // No usar useCallback para permitir mutación del shared value
  const onPressIn = () => {
    if (reduceMotion) return;
    scale.value = withSpring(factor, { damping: 20, stiffness: 200 });
  };

  const onPressOut = () => {
    if (reduceMotion) return;
    scale.value = withSpring(1, { damping: 15, stiffness: 200 });
  };

  const estiloAnimado = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return { onPressIn, onPressOut, estiloAnimado, scale } as const;
}

/**
 * Hook para fade-in escalonado de listas (staggered entrance).
 */
export function useStaggeredFadeIn(index: number, delayBase = 50) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(12);
  const reduceMotion = reduceMotionCache ?? false;

  useEffect(() => {
    if (reduceMotion) {
      opacity.value = 1;
      translateY.value = 0;
      return;
    }
    opacity.value = withDelay(index * delayBase, withTiming(1, { duration: 300 }));
    translateY.value = withDelay(index * delayBase, withSpring(0, { damping: 20, stiffness: 150 }));
  }, [index]);

  const estiloAnimado = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return estiloAnimado;
}

/**
 * Escucha cambios en accesibilidad y actualiza cache.
 */
export function useAccesibilidadListener() {
  useEffect(() => {
    const suscripcionMotion = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => { reduceMotionCache = enabled; }
    );
    const suscripcionTransparency = AccessibilityInfo.addEventListener(
      'reduceTransparencyChanged',
      (enabled) => { reduceTransparencyCache = enabled; }
    );
    return () => {
      suscripcionMotion.remove();
      suscripcionTransparency.remove();
    };
  }, []);
}

import type { GestureResponderEvent } from 'react-native';

/**
 * Hook combinado para botones de acción principal (Guardar, Registrar, etc.)
 * Combina: háptica + pop animation + scale press
 */
export function useBotonAccionPrincipal() {
  const { onPressIn, onPressOut, scale: scalePress } = usePressScale(0.96);
  const { animar: animarPop, scale: scalePop } = usePopAnimation();

  const handlePressIn = useCallback((_e: GestureResponderEvent) => {
    onPressIn();
    haptoLigero();
  }, [onPressIn]);

  const handlePressOut = useCallback((_e: GestureResponderEvent) => {
    onPressOut();
  }, [onPressOut]);

  const handleSuccess = useCallback(() => {
    animarPop();
    haptoExito();
  }, [animarPop]);

  const handleWarning = useCallback(() => {
    haptoAdvertencia();
  }, []);

  const handleError = useCallback(() => {
    haptoError();
  }, []);

  // Combinar ambas escalas usando los shared values
  const estiloCombinado = useAnimatedStyle(() => {
    const escala = scalePress.value * scalePop.value;
    return { transform: [{ scale: escala }] };
  });

  return {
    onPressIn: handlePressIn,
    onPressOut: handlePressOut,
    onSuccess: handleSuccess,
    onWarning: handleWarning,
    onError: handleError,
    estiloAnimado: estiloCombinado,
  };
}

/**
 * Hook para tarjetas de KPI que animan su valor cuando cambia.
 */
export function useKPIAnimado(valorInicial: number) {
  const { valorAnimado, animarA } = useContadorAnimado(valorInicial);

  // Exponer valor formateado para mostrar
  const valorDisplay = useAnimatedStyle(() => ({
    opacity: 1, // placeholder para forzar re-render
  }));

  return { valorAnimado, animarA };
}

export default {
  haptoExito,
  haptoAdvertencia,
  haptoError,
  haptoLigero,
  haptoMedio,
  haptoFuerte,
  usePopAnimation,
  useContadorAnimado,
  useShake,
  usePressScale,
  useStaggeredFadeIn,
  useAccesibilidadListener,
  useBotonAccionPrincipal,
  useKPIAnimado,
};
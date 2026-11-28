import { StyleSheet } from 'react-native';
import { Paleta } from './tema';

/**
 * Sistema de diseño (plan §9) — una sola fuente de verdad para espaciado,
 * radios, tipografía y sombras. Evita valores arbitrarios y hace que la UI
 * se vea proporcional en todas las pantallas.
 *
 * Escala base 4dp: 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40
 */
export const Esp = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  xxxxl: 40,
} as const;

export const Radio = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const Tipografia = {
  // Plus Jakarta Sans (UI, formularios, listas)
  titulo: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 24,
    fontWeight: '700' as const,
    color: Paleta.tinta,
    letterSpacing: -0.3,
  },
  subtitulo: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 18,
    fontWeight: '600' as const,
    color: Paleta.tinta,
  },
  tituloSeccion: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 15,
    fontWeight: '700' as const,
    color: Paleta.tinta,
  },
  cuerpo: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    color: Paleta.tinta,
  },
  secundario: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    color: Paleta.tintaSecundaria,
  },
  caption: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 11,
    color: Paleta.tintaSecundaria,
    letterSpacing: 0.4,
  },
  etiqueta: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 11,
    color: Paleta.tintaSecundaria,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.6,
    fontWeight: '600' as const,
  },
  // Space Grotesk (números grandes / KPIs / cifras destacadas)
  kpi: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 20,
    fontWeight: '700' as const,
    color: Paleta.tinta,
    fontVariant: ['tabular-nums'] as any,
  },
  kpiHero: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 28,
    fontWeight: '700' as const,
    color: Paleta.tinta,
    fontVariant: ['tabular-nums'] as any,
  },
  valor: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 15,
    fontWeight: '700' as const,
    color: Paleta.tinta,
    fontVariant: ['tabular-nums'] as any,
  },
} as const;

/** Sombras suaves: solo elevación sutil, sin recargar la UI. */
export const Sombra = {
  suave: {
    shadowColor: Paleta.tinta,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  media: {
    shadowColor: Paleta.tinta,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
} as const;

export const sombra = Sombra; // alias para uso como estilos.sombra.suave

export const estilos = StyleSheet.create({
  raiz: {
    flex: 1,
    backgroundColor: Paleta.fondo,
  },
  // Tarjeta estándar (contenido) — Nivel 1: reposo
  tarjeta: {
    backgroundColor: Paleta.superficieElevada,
    borderRadius: Radio.lg,
    borderWidth: 0,
    padding: Esp.lg,
    ...Sombra.suave,
  },
  // Tarjeta hero / CTA principal — Nivel Hero
  tarjetaHero: {
    backgroundColor: Paleta.superficieElevada,
    borderRadius: Radio.xl,
    borderWidth: 0,
    padding: Esp.xl,
    ...Sombra.suave,
  },
  // Tarjeta fila densa / tabla — Nivel 0: en el flujo
  tarjetaFila: {
    backgroundColor: Paleta.superficie,
    borderRadius: Radio.sm,
    borderWidth: 0,
    paddingVertical: Esp.md,
    paddingHorizontal: Esp.md,
  },
  tarjetaPlana: {
    backgroundColor: Paleta.superficieElevada,
    borderRadius: Radio.lg,
    padding: Esp.lg,
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  filaEntre: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  separador: {
    height: 1,
    backgroundColor: Paleta.borde,
  },
  centro: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  Vacio: {
    alignItems: 'center',
    paddingVertical: Esp.xxxl,
    gap: Esp.sm,
  },
  chip: {
    borderRadius: Radio.pill,
    paddingHorizontal: Esp.md,
    paddingVertical: Esp.sm,
  },
  // Espina de color (borde izquierdo 3px según tipo/categoría/estado)
  espinaVerde: { borderLeftWidth: 3, borderLeftColor: Paleta.verde },
  espinaRoja: { borderLeftWidth: 3, borderLeftColor: Paleta.rojo },
  espinaAmbar: { borderLeftWidth: 3, borderLeftColor: Paleta.anbar },
});

/** Helpers de texto con estilo consistente */
export const txt = {
  titulo: (extra = {}) => ({ ...Tipografia.titulo, ...extra }),
  seccion: (extra = {}) => ({ ...Tipografia.tituloSeccion, ...extra }),
  cuerpo: (extra = {}) => ({ ...Tipografia.cuerpo, ...extra }),
  secundario: (extra = {}) => ({ ...Tipografia.secundario, ...extra }),
  caption: (extra = {}) => ({ ...Tipografia.caption, ...extra }),
  etiqueta: (extra = {}) => ({ ...Tipografia.etiqueta, ...extra }),
  valor: (extra = {}) => ({ ...Tipografia.valor, ...extra }),
  kpi: (extra = {}) => ({ ...Tipografia.kpi, ...extra }),
  kpiHero: (extra = {}) => ({ ...Tipografia.kpiHero, ...extra }),
};

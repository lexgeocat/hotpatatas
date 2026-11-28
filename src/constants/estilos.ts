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
  titulo: {
    fontSize: 24,
    fontWeight: '700' as const,
    color: Paleta.tinta,
    letterSpacing: -0.3,
  },
  subtitulo: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Paleta.tinta,
  },
  tituloSeccion: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: Paleta.tinta,
  },
  cuerpo: {
    fontSize: 14,
    color: Paleta.tinta,
  },
  secundario: {
    fontSize: 13,
    color: Paleta.tintaSecundaria,
  },
  caption: {
    fontSize: 11,
    color: Paleta.tintaSecundaria,
    letterSpacing: 0.4,
  },
  etiqueta: {
    fontSize: 11,
    color: Paleta.tintaSecundaria,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.6,
    fontWeight: '600' as const,
  },
  kpi: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: Paleta.tinta,
  },
  valor: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: Paleta.tinta,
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

export const estilos = StyleSheet.create({
  raiz: {
    flex: 1,
    backgroundColor: Paleta.fondo,
  },
  tarjeta: {
    backgroundColor: Paleta.superficie,
    borderRadius: Radio.lg,
    borderWidth: 1,
    borderColor: Paleta.borde,
    padding: Esp.lg,
  },
  tarjetaPlana: {
    backgroundColor: Paleta.superficie,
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
};

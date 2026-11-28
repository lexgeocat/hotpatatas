import { MD3DarkTheme, MD3LightTheme } from 'react-native-paper';

/**
 * Paleta de marca (plan §9): tonos cálidos tipo restaurante.
 * - Terracota/naranja = color primario (CTAs, FAB, resaltados)
 * - Verde = ganancia positiva
 * - Ámbar/rojo = alertas de stock bajo / rentabilidad
 * - Fondo neutro cálido
 */
export const Paleta = {
  terracota: '#C4552D',
  terracotaOscuro: '#A8431F',
  terracotaClaro: '#E07A5F',
  terracotaSuave: '#FBE7DE',
  terracotaMuySuave: '#FEF5F0',
  verde: '#2E7D32',
  verdeSuave: '#DFF0DF',
  verdeOscuro: '#1B5E20',
  anbar: '#B26A00',
  anbarSuave: '#FBEBC9',
  amarillo: '#F57F17',
  amarilloSuave: '#FFF8E1',
  amarilloOscuro: '#E65100',
  rojo: '#C62828',
  rojoSuave: '#F8DCDC',
  tinta: '#26221E',
  tintaSecundaria: '#736A60',
  fondo: '#FAF6F1',
  superficie: '#FFFFFF',
  superficieElevada: '#FFFCFA',   // tarjetas que "flotan" (ligerísimo tinte cálido)
  superficieHundida: '#F6F1EA',   // zonas de agrupación (cabecera de tabla)
  borde: '#E7DFD4',
  gris: '#8A8178',
  grisSuave: '#EFEDEA',
} as const;

const coloresClaro = {
  primary: Paleta.terracota,
  onPrimary: '#FFFFFF',
  primaryContainer: Paleta.terracotaSuave,
  onPrimaryContainer: '#5A210B',
  secondary: '#7A5C48',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#F3E4D8',
  onSecondaryContainer: '#3D2A1D',
  background: Paleta.fondo,
  onBackground: Paleta.tinta,
  surface: Paleta.superficie,
  onSurface: Paleta.tinta,
  surfaceContainerLowest: Paleta.superficieElevada,
  surfaceContainer: Paleta.superficieHundida,
  surfaceContainerHigh: '#F1EAE1',
  outline: Paleta.borde,
  outlineVariant: '#EAE3D9',
  error: Paleta.rojo,
  onError: '#FFFFFF',
};

const coloresOscuro = {
  primary: Paleta.terracotaClaro,
  onPrimary: '#FFFFFF',
  primaryContainer: '#5A210B',
  onPrimaryContainer: Paleta.terracotaSuave,
  secondary: '#D8B9A6',
  onSecondary: '#2A170B',
  secondaryContainer: '#3A2A1D',
  onSecondaryContainer: '#F3E4D8',
  background: '#171310',
  onBackground: '#F1EAE1',
  surface: '#1F1A15',
  onSurface: '#F1EAE1',
  surfaceContainerLowest: '#1A1612',      // equivalente a superficieElevada en dark
  surfaceContainer: '#231D18',            // equivalente a superficieHundida en dark
  surfaceContainerHigh: '#2E2822',
  outline: '#4D443A',
  outlineVariant: '#352E26',
  error: Paleta.rojo,
  onError: '#FFFFFF',
};

/** Tema claro de Material 3 tintado a la marca (react-native-paper). */
export const TemaAppClaro = {
  ...MD3LightTheme,
  colors: { ...MD3LightTheme.colors, ...coloresClaro },
};

/** Tema oscuro (opcional, plan §9). */
export const TemaAppOscuro = {
  ...MD3DarkTheme,
  colors: { ...MD3DarkTheme.colors, ...coloresOscuro },
};
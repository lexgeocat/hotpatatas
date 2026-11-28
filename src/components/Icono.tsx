import Ionicons from '@expo/vector-icons/Ionicons';

import { Paleta } from '@/constants/tema';

/**
 * Componente de ícono unificado que usa Ionicons en todas las plataformas
 * para consistencia. SF Symbols (expo-symbols) se puede habilitar en el futuro
 * cuando la dependencia esté correctamente instalada.
 *
 * Uso: <Icono nombre="chart-bar" tamaño={24} color={Paleta.terracota} peso="bold" />
 */
type PesoIcono = 'ultralight' | 'thin' | 'light' | 'regular' | 'medium' | 'semibold' | 'bold' | 'heavy' | 'black';

interface IconoProps {
  /** Nombre del ícono (formato SF Symbols, ej: "chart-bar", "cube", "magnifyingglass") */
  nombre: string;
  /** Tamaño en puntos */
  tamaño?: number;
  /** Color del ícono */
  color?: string;
  /** Peso (solo informativo, Ionicons no usa peso) */
  peso?: PesoIcono;
  /** Estilos adicionales */
  style?: any;
  /** Si true, intenta usar versión "fill" del ícono */
  relleno?: boolean;
}

const mapeoIonicons: Record<string, string> = {
  // Búsqueda / lupa
  'magnifyingglass': 'search-outline',
  'magnify': 'search-outline',
  // Caja / inventario
  'cube': 'cube-outline',
  'cube.fill': 'cube',
  // Portapapeles / lista
  'clipboard.text': 'clipboard-text-outline',
  'doc.text': 'document-text-outline',
  // Gráficos / reportes
  'chart.bar': 'bar-chart-outline',
  'chart.bar.fill': 'bar-chart',
  'chart.line': 'stats-chart-outline',
  // Calendario / fechas
  'calendar': 'calendar-outline',
  'calendar.badge.plus': 'calendar-plus-outline',
  // Intercambio / movimientos
  'arrow.up.arrow.down': 'swap-vertical-outline',
  'repeat': 'refresh-outline',
  // Alerta / advertencia
  'exclamationmark.triangle': 'alert-circle-outline',
  'exclamationmark.triangle.fill': 'alert-circle',
  // Pollo / venta
  'fork.knife': 'restaurant-outline',
  'cart': 'cart-outline',
  'cart.fill': 'cart',
  // Paquete / kit
  'shippingbox': 'package-outline',
  'shippingbox.fill': 'package',
  // Usuario / perfil
  'person': 'person-outline',
  'person.fill': 'person',
  // Configuración
  'gearshape': 'settings-outline',
  'gearshape.fill': 'settings',
  // Ojo
  'eye': 'eye-outline',
  'eye.fill': 'eye',
  'eye.slash': 'eye-off-outline',
  // Flechas
  'chevron.left': 'chevron-back-outline',
  'chevron.right': 'chevron-forward-outline',
  'chevron.up': 'chevron-up-outline',
  'chevron.down': 'chevron-down-outline',
  // Check / éxito
  'checkmark': 'checkmark-outline',
  'checkmark.circle': 'checkmark-circle-outline',
  'checkmark.circle.fill': 'checkmark-circle',
  // X / cerrar
  'xmark': 'close-outline',
  'xmark.circle': 'close-circle-outline',
  // Más / agregar
  'plus': 'add-outline',
  'plus.circle': 'add-circle-outline',
  'plus.circle.fill': 'add-circle',
  // Editar
  'pencil': 'create-outline',
  // Eliminar
  'trash': 'trash-outline',
  'trash.fill': 'trash',
  // Descargar / backup
  'arrow.down.doc': 'download-outline',
  // Menú
  'line.3.horizontal': 'menu-outline',
  // Home
  'house': 'home-outline',
  'house.fill': 'home',
  // Info
  'info.circle': 'information-circle-outline',
  // Advertencia
  'exclamationmark.circle': 'alert-circle-outline',
  'exclamationmark.circle.fill': 'alert-circle',
};

function obtenerNombreIonicons(nombreSF: string, relleno: boolean): string {
  const clave = relleno ? (nombreSF.endsWith('.fill') ? nombreSF : `${nombreSF}.fill`) : nombreSF;
  return mapeoIonicons[clave] ?? mapeoIonicons[nombreSF] ?? nombreSF.replace(/\./g, '-');
}

export function Icono({
  nombre,
  tamaño = 24,
  color = Paleta.tinta,
  peso = 'medium',
  relleno = false,
  style,
}: IconoProps) {
  const colorFinal = color;
  const nombreIonicons = obtenerNombreIonicons(nombre, relleno);

  return <Ionicons name={nombreIonicons as any} size={tamaño} color={colorFinal} style={style} />;
}

/** Versión simplificada para cuando solo se necesita el nombre SF Symbol */
export function SFIcon({ nombre, tamaño = 24, color = Paleta.tinta, peso = 'medium' as PesoIcono, style }: Omit<IconoProps, 'relleno'>) {
  const nombreIonicons = obtenerNombreIonicons(nombre, false);
  return <Ionicons name={nombreIonicons as any} size={tamaño} color={color} style={style} />;
}

/** Mapeo semántico para alertas/estados (evita emojis) */
export const IconosAlerta = {
  exito: 'checkmark-circle-fill',
  advertencia: 'alert-circle-outline',
  error: 'alert-circle-fill',
  info: 'information-circle-outline',
  stockBajo: 'alert-circle-outline',
  presupuestoExcedido: 'alert-circle-fill',
} as const;
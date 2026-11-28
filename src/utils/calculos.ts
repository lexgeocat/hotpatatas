/**
 * Fórmulas de costo y ganancia (plan §5).
 *
 * Todas las funciones son puras y sin dependencias de React Native,
 * para que puedan probarse con Jest plano.
 *
 * Reglas de redondeo (plan §4):
 *  - Costo unitario: se guarda con hasta 4 decimales (Bs 0,4125 por plato).
 *  - Totales (costo/valor/ganancia): 2 decimales.
 */

export type ModoCalculo = 'unidades' | 'volumen';

/** Unidades de venta que rinde un lote en modo `unidades`. */
export interface CostoPorUnidades {
  modo: 'unidades';
  precioCompra: number;
  /** Unidades individuales que trae el lote (ej. 400 platos, 100 guantes). */
  rendimientoUnidades: number;
  /**
   * Conversión unidad-de-compra → unidad-de-venta.
   * 1 = el lote rinde unidades iguales a las que se venden;
   * 2 = el lote rinde la mitad de unidades (ej. 1 par = 2 guantes).
   */
  conversionUnidad?: number;
}

/** Unidades de venta que rinde un lote en modo `volumen` (plan §5.1). */
export interface CostoPorVolumen {
  modo: 'volumen';
  precioCompra: number;
  /** Cantidad comprada en la unidad del producto (ej. 5 litros en un bidón). */
  cantidadCompra: number;
  /** Tamaño de cada porción vendida (ej. 0,5 litros por botellón). */
  tamanoPorcion: number;
}

export type DatosCosto = CostoPorUnidades | CostoPorVolumen;

/** Redondea a `decimales` decimales (sin error de float visible). */
export function redondear(valor: number, decimales = 2): number {
  if (!Number.isFinite(valor)) return 0;
  const factor = 10 ** decimales;
  return Math.round((valor + Number.EPSILON) * factor) / factor;
}

/**
 * Convierte texto a número decimal.
 * Acepta coma o punto decimal ("12,5" o "12.5"); devuelve 0 si no es válido.
 */
export function parsearDecimal(texto: string | number | null | undefined): number {
  if (typeof texto === 'number') return Number.isFinite(texto) ? texto : 0;
  if (texto == null) return 0;
  const Limpio = String(texto).trim().replace(/\s/g, '').replace(',', '.');
  if (Limpio === '') return 0;
  const n = Number(Limpio);
  return Number.isFinite(n) ? n : 0;
}

/** Modo volumen: `rendimiento = cantidad_compra / tamano_porcion` (plan §5.1). */
export function rendimientoPorVolumen(cantidadCompra: number, tamanoPorcion: number): number {
  if (!(cantidadCompra > 0) || !(tamanoPorcion > 0)) return 0;
  return cantidadCompra / tamanoPorcion;
}

/** Unidades de venta que da un lote, según el modo de cálculo. */
export function unidadesDeVenta(datos: DatosCosto): number {
  if (datos.modo === 'volumen') {
    return rendimientoPorVolumen(datos.cantidadCompra, datos.tamanoPorcion);
  }
  const rendimiento = datos.rendimientoUnidades;
  if (!(rendimiento > 0)) return 0;
  const conversion = datos.conversionUnidad ?? 1;
  if (!(conversion > 0)) return rendimiento;
  return rendimiento / conversion;
}

/**
 * `costo_unitario = precio_compra / rendimiento_unidades` (plan §5.1).
 * Devuelve el costo por unidad de venta, con 4 decimales.
 */
export function costoUnitario(datos: DatosCosto): number {
  const unidades = unidadesDeVenta(datos);
  if (!(unidades > 0) || !(datos.precioCompra >= 0)) return 0;
  return redondear(datos.precioCompra / unidades, 4);
}

/** `ganancia = venta - costo` (plan §5.2). */
export function gananciaUnitaria(precioVenta: number, costoUnitarioValor: number): number {
  return redondear(precioVenta - costoUnitarioValor, 4);
}

/** `margen_pct = (ganancia / costo) * 100` (plan §5.2). */
export function margenPct(ganancia: number, costo: number): number {
  if (!(costo > 0)) return 0;
  return redondear((ganancia / costo) * 100, 1);
}

/** Margen a partir de precio de venta y costo (utilidad compuesta). */
export function calcularMargen(precioVenta: number, costoUnitarioValor: number): number {
  return margenPct(gananciaUnitaria(precioVenta, costoUnitarioValor), costoUnitarioValor);
}

export interface ResumenMovimiento {
  costoTotal: number;
  /** null cuando el producto no tiene precio de venta definido todavía. */
  valorTotal: number | null;
  /** null cuando el producto no tiene precio de venta definido todavía. */
  gananciaTotal: number | null;
}

/**
 * Totales de un movimiento (plan §5.3):
 * costo_total  = N × costo_unitario_snapshot
 * valor_total  = N × precio_venta_snapshot
 * ganancia_total = valor_total − costo_total
 */
export function resumenMovimiento(
  cantidad: number,
  costoUnitarioValor: number,
  precioVenta: number | null,
): ResumenMovimiento {
  const c = redondear(cantidad * costoUnitarioValor, 2);
  if (precioVenta == null) {
    return { costoTotal: c, valorTotal: null, gananciaTotal: null };
  }
  const v = redondear(cantidad * precioVenta, 2);
  return { costoTotal: c, valorTotal: v, gananciaTotal: redondear(v - c, 2) };
}

/** Stock disponible después de una salida de `cantidad` unidades. */
export function stockDespuesDeSalida(stockActual: number, cantidad: number): number {
  return redondear(stockActual - cantidad, 4);
}

/** ¿Intento de salida mayor al stock disponible? (tolerancia a float) */
export function salidaSuperaStock(stockActual: number, cantidad: number): boolean {
  return cantidad > stockActual + 1e-9;
}

export function stockDespuesDeEntrada(stockActual: number, cantidad: number): number {
  return redondear(stockActual + cantidad, 4);
}

/**
 * Nivel de rentabilidad para el badge de margen (plan §9:
 * verde = buena, ámbar = media, rojo = baja).
 */
export type NivelMargen = 'alto' | 'medio' | 'bajo' | 'ninguno';

export function nivelMargen(margen: number | null): NivelMargen {
  if (margen == null) return 'ninguno';
  if (margen >= 30) return 'alto';
  if (margen >= 10) return 'medio';
  return 'bajo';
}

/** "Bs 0,4125" para costos (mantiene decimales significativos en valores pequeños). */
export function formatearCosto(valor: number | null | undefined): string {
  if (valor == null || !Number.isFinite(valor)) return '—';
  const decimales = Math.abs(valor) < 1 ? 4 : 2;
  return `Bs ${valor.toFixed(decimales).replace('.', ',')}`;
}

/** "Bs 12,50" para montos. */
export function formatearBs(valor: number | null | undefined): string {
  if (valor == null || !Number.isFinite(valor)) return '—';
  return `Bs ${valor.toFixed(2).replace('.', ',')}`;
}

/** "1,234" numérico (sin moneda). */
export function formatearNumero(valor: number | null | undefined, decimales = 2): string {
  if (valor == null || !Number.isFinite(valor)) return '—';
  return valor.toFixed(decimales).replace('.', ',');
}

/** "165" / "0,4125" / "13,5" — valor numérico en formato de entrada de teclado. */
export function formatoEditable(valor: number | null | undefined, decimales = 4): string {
  if (valor == null || !Number.isFinite(valor)) return '';
  let s = redondear(valor, decimales).toFixed(decimales);
  if (s.includes('.')) s = s.replace(/\.?0+$/, '');
  return s.replace('.', ',');
}

/** "21,2 %" */
export function formatearPct(valor: number | null | undefined): string {
  if (valor == null || !Number.isFinite(valor)) return '—';
  return `${valor.toFixed(1).replace('.', ',')} %`;
}
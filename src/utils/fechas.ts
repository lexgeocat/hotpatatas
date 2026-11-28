import {
  differenceInCalendarDays,
  endOfDay,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subDays,
} from 'date-fns';
import { es } from 'date-fns/locale';

/**
 * Fechas y periodos de reportes (plan §5.4).
 * Las fechas se guardan en SQLite como texto ISO local "YYYY-MM-DDTHH:mm:ss",
 * de modo que la comparación lexicográfica coincide con el orden cronológico.
 */

const FORMATO_GUARDADO = "yyyy-MM-dd'T'HH:mm:ss";

export interface RangoFechas {
  /** ISO local inclusivo inicial. */
  desde: string;
  /** ISO local inclusivo final. */
  hasta: string;
}

export function formatearFechaGuardable(fecha: Date): string {
  return format(fecha, FORMATO_GUARDADO);
}

export function esFechaValida(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const d = parseISO(texto);
  return !Number.isNaN(d.getTime()) && format(d, 'yyyy-MM-dd') === texto;
}

function normalizar(fecha: Date | null | undefined): Date {
  if (!fecha || Number.isNaN(fecha.getTime())) return new Date();
  return fecha;
}

export type TipoPeriodoRapido = 'dia' | 'semana' | 'mes' | 'año';

/** Rango completo (inclusive) para un periodo rápido anclado a `fecha`. */
export function rangoPeriodo(tipo: TipoPeriodoRapido, fecha?: Date): RangoFechas {
  const base = normalizar(fecha);
  switch (tipo) {
    case 'dia':
      return { desde: format(startOfDay(base), FORMATO_GUARDADO), hasta: format(endOfDay(base), FORMATO_GUARDADO) };
    case 'semana':
      return {
        desde: format(startOfWeek(base, { weekStartsOn: 1 }), FORMATO_GUARDADO),
        hasta: format(endOfWeek(base, { weekStartsOn: 1 }), FORMATO_GUARDADO),
      };
    case 'mes':
      return {
        desde: format(startOfMonth(base), FORMATO_GUARDADO),
        hasta: format(endOfMonth(base), FORMATO_GUARDADO),
      };
    case 'año':
      return {
        desde: format(startOfYear(base), FORMATO_GUARDADO),
        hasta: format(endOfYear(base), FORMATO_GUARDADO),
      };
    default:
      return { desde: format(startOfDay(base), FORMATO_GUARDADO), hasta: format(endOfDay(base), FORMATO_GUARDADO) };
  }
}

const FORMATO_TEXTO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Rango personalizado a partir de textos "YYYY-MM-DD" (rango completo, inclusive). */
export function rangoPersonalizado(desdeTexto: string, hastaTexto: string, referencia?: Date): RangoFechas {
  const base = normalizar(referencia);
  let desde: Date = base;
  let hasta: Date = base;
  if (FORMATO_TEXTO_FECHA.test(desdeTexto)) desde = startOfDay(parseISO(desdeTexto));
  if (FORMATO_TEXTO_FECHA.test(hastaTexto)) hasta = endOfDay(parseISO(hastaTexto));
  if (desde > hasta) [desde, hasta] = [hasta, desde];
  return { desde: format(desde, FORMATO_GUARDADO), hasta: format(hasta, FORMATO_GUARDADO) };
}

/** Clave de día "YYYY-MM-DD" a partir de una fecha guardada ISO local. */
export function claveDia(fechaGuardada: string): string {
  return fechaGuardada.slice(0, 10);
}

/** Nombre corto del día de la semana: "lun 3" (español, día lunes = inicio de semana). */
export function etiquetaDia(corto: string, fechaGuardada: string): string {
  try {
    return format(parseISO(`${fechaGuardada}T12:00:00`), 'EEE. d', { locale: es });
  } catch {
    return corto;
  }
}

/** "sábado, 28 de noviembre de 2026" */
export function etiquetaFechaLarga(fecha?: Date): string {
  return format(normalizar(fecha), 'EEEE, d de MMMM de yyyy', { locale: es }).replace(' de de ', ' de ');
}

/** "hace 2 s" / "hoy 09:12" / "ayer" / "12/03" para la lista de movimientos. */
export function fechaRelativa(fechaGuardada: string): string {
  try {
    const d = parseISO(fechaGuardada);
    const ahora = new Date();
    const dias = differenceInCalendarDays(ahora, d);
    if (dias === 0) return `hoy ${format(d, 'HH:mm')}`;
    if (dias === 1) return `ayer ${format(d, 'HH:mm')}`;
    if (dias < 7) return format(d, 'EEE d', { locale: es });
    return format(d, 'dd/MM/yyyy');
  } catch {
    return fechaGuardada;
  }
}

/** Calcula el rango del periodo anterior del mismo tipo y duración. */
export function rangoPeriodoAnterior(tipo: TipoPeriodoRapido, fecha?: Date): RangoFechas {
  const base = normalizar(fecha);
  let inicio: Date;
  let fin: Date;

  switch (tipo) {
    case 'dia':
      inicio = subDays(startOfDay(base), 1);
      fin = endOfDay(subDays(base, 1));
      break;
    case 'semana':
      inicio = subDays(startOfWeek(base, { weekStartsOn: 1 }), 7);
      fin = endOfWeek(subDays(base, 7), { weekStartsOn: 1 });
      break;
    case 'mes':
      inicio = subDays(startOfMonth(base), 1); // primer día del mes anterior
      // necesito calcular correctamente: ir al primer día del mes anterior
      const primerDiaMesActual = startOfMonth(base);
      const primerDiaMesAnterior = subDays(primerDiaMesActual, 1);
      inicio = startOfMonth(primerDiaMesAnterior);
      fin = endOfMonth(primerDiaMesAnterior);
      break;
    case 'año':
      inicio = startOfYear(subDays(base, 1)); // 1 enero del año anterior
      fin = endOfYear(subDays(base, 1));
      break;
    default:
      inicio = subDays(startOfDay(base), 1);
      fin = endOfDay(subDays(base, 1));
  }

  return { desde: format(inicio, FORMATO_GUARDADO), hasta: format(fin, FORMATO_GUARDADO) };
}
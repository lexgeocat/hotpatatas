import { fechaCorta } from './format'

const dos = (n) => String(n).padStart(2, '0')

/** Date -> "YYYY-MM-DD" en hora local. */
export function fechaISO(d) {
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
}

/** "YYYY-MM-DD" -> Date local (sin desfase UTC). */
export function aFecha(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Fecha local de un timestamp (timestamptz) devuelto por la base de datos. */
export function fechaLocalDe(valor) {
  return fechaISO(new Date(valor))
}

export function sumarDias(iso, dias) {
  const f = aFecha(iso)
  f.setDate(f.getDate() + dias)
  return fechaISO(f)
}

/** Cantidad de días del rango, ambos extremos incluidos. */
export function diasEntre(desde, hasta) {
  return Math.round((aFecha(hasta) - aFecha(desde)) / 86_400_000) + 1
}

export function listarFechas(desde, hasta) {
  const salida = []
  let f = desde
  for (let i = 0; i < 400 && f <= hasta; i += 1) {
    salida.push(f)
    f = sumarDias(f, 1)
  }
  return salida
}

export function inicioMes(iso) {
  return `${String(iso).slice(0, 7)}-01`
}

export function rangoMesAnterior(hoy) {
  const inicio = aFecha(inicioMes(hoy))
  const fin = new Date(inicio.getFullYear(), inicio.getMonth(), 0)
  const ini = new Date(fin.getFullYear(), fin.getMonth(), 1)
  return { desde: fechaISO(ini), hasta: fechaISO(fin) }
}

export const PRESETS = [
  { id: '7d', texto: '7 días' },
  { id: '30d', texto: '30 días' },
  { id: 'mes', texto: 'Este mes' },
  { id: 'mes_ant', texto: 'Mes anterior' },
]

export function rangoDePreset(id, hoy) {
  switch (id) {
    case '7d':
      return { desde: sumarDias(hoy, -6), hasta: hoy }
    case 'mes':
      return { desde: inicioMes(hoy), hasta: hoy }
    case 'mes_ant':
      return rangoMesAnterior(hoy)
    case '30d':
    default:
      return { desde: sumarDias(hoy, -29), hasta: hoy }
  }
}

/** Rango de igual duración inmediatamente anterior (para comparar períodos). */
export function rangoAnterior({ desde, hasta }) {
  const n = diasEntre(desde, hasta)
  return { desde: sumarDias(desde, -n), hasta: sumarDias(desde, -1) }
}

export function etiquetaRango({ desde, hasta }) {
  return `${fechaCorta(desde)} al ${fechaCorta(hasta)}`
}

const moneda = new Intl.NumberFormat('es-BO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: 'always', // "1.400,00" también para 4 dígitos (es-BO por defecto no agrupa)
})

const cantidad = new Intl.NumberFormat('es-BO', {
  maximumFractionDigits: 2,
  useGrouping: 'always',
})

/** Formatea un monto como "Bs 1.400,00" */
export function bs(valor) {
  const n = Number(valor)
  return `Bs ${moneda.format(Number.isFinite(n) ? n : 0)}`
}

/** Formatea una cantidad sin símbolo de moneda */
export function num(valor) {
  const n = Number(valor)
  return cantidad.format(Number.isFinite(n) ? n : 0)
}

/** Fecha de hoy en formato YYYY-MM-DD (hora local, no UTC) */
export function hoyISO() {
  const d = new Date()
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  const dia = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mes}-${dia}`
}

/** "2026-11-28" -> "28/11/2026" (sin desfase de zona horaria) */
export function fechaCorta(iso) {
  if (!iso) return '—'
  const [y, m, d] = String(iso).slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

/** "2026-11-28" -> "vie 28 nov" */
export function fechaCortaTexto(iso) {
  if (!iso) return '—'
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-BO', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

/** "2026-11-01" -> "nov 2026" */
export function mesTexto(iso) {
  if (!iso) return '—'
  const [y, m] = String(iso).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('es-BO', {
    month: 'short',
    year: 'numeric',
  })
}

export function hoyTexto() {
  return new Date().toLocaleDateString('es-BO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function redondear(n, decimales = 2) {
  const f = 10 ** decimales
  return Math.round((Number(n) + Number.EPSILON) * f) / f
}

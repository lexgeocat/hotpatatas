const ESTADOS_REINTENTABLES = new Set([0, 408, 429])

/** Error de sesión vencida (JWT). El registro NO es inválido: se debe reintentar. */
export function esErrorDeSesion(error) {
  if (!error) return false
  return (
    error.code === 'PGRST301' ||
    error.status === 401 ||
    /jwt expired/i.test(String(error.message ?? ''))
  )
}

/**
 * Error transitorio (sin internet, servidor caído, sesión por renovar).
 * Estos errores se encolan y se reintentan; el resto son errores reales.
 */
export function esErrorDeRed(error) {
  if (!error) return false
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  if (error instanceof TypeError) return true
  if (esErrorDeSesion(error)) return true
  const estado = typeof error.status === 'number' ? error.status : null
  if (estado !== null && (ESTADOS_REINTENTABLES.has(estado) || estado >= 500)) return true
  const mensaje = String(error.message ?? error)
  return /failed to fetch|network|fetch failed|load failed|timeout|timed out|internet/i.test(
    mensaje
  )
}

const CODIGOS_ESQUEMA = new Set(['42883', '42703', '42P01', 'PGRST202', 'PGRST204', 'PGRST205'])

/** Convierte errores de Supabase/Postgres en mensajes claros para el usuario. */
export function mensajeError(error, porDefecto = 'Ocurrió un error inesperado.') {
  if (!error) return porDefecto
  if (esErrorDeSesion(error)) return 'Tu sesión venció. Cierra sesión y vuelve a entrar.'
  if (esErrorDeRed(error)) {
    return 'Sin conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'
  }
  if (CODIGOS_ESQUEMA.has(error.code)) {
    return 'La base de datos no está actualizada. Ejecuta supabase/schema.sql en Supabase.'
  }
  switch (error.code) {
    case '23505':
      return 'Ya existe un registro con esos datos.'
    case '23503':
      return 'No se puede completar: hay registros que dependen de este dato.'
    case '23514':
      return 'Algún valor no es válido (por ejemplo, un número negativo).'
    case '42501':
      return 'No tienes permiso para hacer esta acción.'
    default:
      return error.message || porDefecto
  }
}

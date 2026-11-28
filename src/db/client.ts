import * as SQLite from 'expo-sqlite';
import { drizzle } from 'drizzle-orm/expo-sqlite';

import { cargarSemilla } from '@/seed/productos-iniciales';

import { ESQUEMA_SQL } from './esquema-sql';
import * as schema from './schema';

const NOMBRE_BASE = 'inventario_restaurante.db';

let instancia: ReturnType<typeof drizzle> | null = null;

function crearInstancia() {
  const sqlite = SQLite.openDatabaseSync(NOMBRE_BASE);
  // Esquema idempotente (CREATE IF NOT EXISTS) + índices (plan §4).
  sqlite.execSync(ESQUEMA_SQL);
  const db = drizzle(sqlite, { schema });
  if (baseVacía(sqlite)) {
    // Primer lanzamiento: carga el catálogo de 16 productos (plan §6).
    cargarSemilla(db);
  }
  return db;
}

function baseVacía(sqlite: SQLite.SQLiteDatabase): boolean {
  try {
    const fila = sqlite.getFirstSync<{ c: number }>('SELECT COUNT(*) AS c FROM categorias');
    return (fila?.c ?? 0) === 0;
  } catch {
    // Tabla aún no existe (no debería pasar: se crea arriba).
    return true;
  }
}

/**
 * Instancia única de la base de datos. Se crea perezosamente la primera vez
 * que la app la necesita; aplica el esquema y siembra el catálogo inicial.
 */
export function obtenerDb() {
  if (!instancia) {
    instancia = crearInstancia();
  }
  return instancia;
}

/** Reinicia la instancia (útil tras errores de apertura en pruebas). */
export function reiniciarConexiónDb(): void {
  instancia = null;
}

/** Tipo de la instancia de base de datos Drizzle. */
export type DB = ReturnType<typeof obtenerDb>;
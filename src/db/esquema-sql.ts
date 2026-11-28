/**
 * Esquema SQL inicial para SQLite, ejecutado con CREATE IF NOT EXISTS
 * en cada arranque (idempotente). Debe mantenerse sincronizado con
 * `src/db/schema.ts` — la migración equivalente generada por drizzle-kit
 * vive en `src/db/migrations/0000_inicial.sql`.
 */
export const ESQUEMA_SQL = `
CREATE TABLE IF NOT EXISTS categorias (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,
  color TEXT NOT NULL DEFAULT '#C4552D',
  icono TEXT NOT NULL DEFAULT 'folder'
);

CREATE TABLE IF NOT EXISTS unidades_medida (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS ajustes (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS productos (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  categoria_id TEXT NOT NULL REFERENCES categorias(id) ON DELETE RESTRICT,
  codigo_barras TEXT UNIQUE,
  unidad_venta TEXT NOT NULL DEFAULT 'unidad',
  modo_calculo TEXT NOT NULL DEFAULT 'unidades' CHECK (modo_calculo IN ('unidades', 'volumen')),
  precio_compra REAL NOT NULL,
  cantidad_compra REAL,
  tamano_porcion REAL,
  rendimiento_unidades REAL NOT NULL DEFAULT 1,
  conversion_unidad REAL NOT NULL DEFAULT 1,
  stock_actual REAL NOT NULL DEFAULT 0,
  stock_minimo REAL NOT NULL DEFAULT 0,
  precio_venta REAL,
  observaciones TEXT,
  activo INTEGER NOT NULL DEFAULT 1,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_productos_categoria ON productos(categoria_id);

CREATE TABLE IF NOT EXISTS movimientos (
  id TEXT PRIMARY KEY,
  producto_id TEXT NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('entrada', 'salida')),
  cantidad REAL NOT NULL,
  fecha TEXT NOT NULL,
  costo_unitario_snapshot REAL NOT NULL,
  precio_venta_snapshot REAL,
  costo_total REAL NOT NULL,
  valor_total REAL,
  ganancia_total REAL,
  nota TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_movimientos_fecha ON movimientos(fecha);
CREATE INDEX IF NOT EXISTS idx_movimientos_producto ON movimientos(producto_id);
`;
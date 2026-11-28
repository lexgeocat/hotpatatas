import { sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Esquema Drizzle (plan §4). Los montos en Bs se guardan como REAL
 * (SQLite no tiene DECIMAL; se redondea al guardar: 4 decimales en costos,
 * 2 en totales).
 */

export const categorias = sqliteTable('categorias', {
  id: text('id').primaryKey(),
  nombre: text('nombre').notNull().unique(),
  color: text('color').notNull().default('#C4552D'),
  icono: text('icono').notNull().default('folder'),
});

export const unidadesMedida = sqliteTable('unidades_medida', {
  id: text('id').primaryKey(),
  nombre: text('nombre').notNull().unique(),
});

/** Configuración simple clave → valor (plan §7 Ajustes). */
export const ajustes = sqliteTable('ajustes', {
  clave: text('clave').primaryKey(),
  valor: text('valor').notNull(),
});

export const productos = sqliteTable(
  'productos',
  {
    id: text('id').primaryKey(),
    nombre: text('nombre').notNull(),
    categoriaId: text('categoria_id')
      .notNull()
      .references(() => categorias.id, { onDelete: 'restrict' }),
    codigoBarras: text('codigo_barras').unique(),
    /** Unidad de venta: "unidad", "par", "bolsa", "botellón 500 ml", etc. */
    unidadVenta: text('unidad_venta').notNull().default('unidad'),
    modoCalculo: text('modo_calculo', { enum: ['unidades', 'volumen'] }).notNull().default('unidades'),
    /** Precio total pagado por el lote de compra (Bs). */
    precioCompra: real('precio_compra').notNull(),
    /** Modo volumen: cantidad comprada (litros, kg, …). */
    cantidadCompra: real('cantidad_compra'),
    /** Modo volumen: tamaño de cada porción vendida (misma unidad). */
    tamanoPorcion: real('tamano_porcion'),
    /** Unidades que trae el lote (para modo volumen, las unidades de venta). */
    rendimientoUnidades: real('rendimiento_unidades').notNull().default(1),
    /** Conversión compra → venta (1 par = 2 guantes → 2). Modo unidades. */
    conversionUnidad: real('conversion_unidad').notNull().default(1),
    stockActual: real('stock_actual').notNull().default(0),
    stockMinimo: real('stock_minimo').notNull().default(0),
    /** Precio de venta/descuento interno por unidad. null = pendiente de definir. */
    precioVenta: real('precio_venta'),
    observaciones: text('observaciones'),
    /** Soft delete. */
    activo: integer('activo', { mode: 'boolean' }).notNull().default(true),
    creadoEn: text('creado_en')
      .notNull()
      .default(sql`(datetime('now'))`),
    actualizadoEn: text('actualizado_en')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [index('idx_productos_categoria').on(t.categoriaId)],
);

export const movimientos = sqliteTable(
  'movimientos',
  {
    id: text('id').primaryKey(),
    productoId: text('producto_id')
      .notNull()
      .references(() => productos.id, { onDelete: 'cascade' }),
    tipo: text('tipo', { enum: ['entrada', 'salida', 'merma'] }).notNull(),
    cantidad: real('cantidad').notNull(),
    /** ISO local "YYYY-MM-DDTHH:mm:ss" (para agrupar por día/semana/mes). */
    fecha: text('fecha').notNull(),
    /** Snapshots del momento (plan §4.4): el histórico no se recalcula. */
    costoUnitarioSnapshot: real('costo_unitario_snapshot').notNull(),
    precioVentaSnapshot: real('precio_venta_snapshot'),
    costoTotal: real('costo_total').notNull(),
    valorTotal: real('valor_total'),
    gananciaTotal: real('ganancia_total'),
    nota: text('nota'),
    creadoEn: text('creado_en')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [
    index('idx_movimientos_fecha').on(t.fecha),
    index('idx_movimientos_producto').on(t.productoId),
  ],
);

/** Presupuestos del supervisor (Fase 1). */
export const presupuestos = sqliteTable(
  'presupuestos',
  {
    id: text('id').primaryKey(),
    /** Inicio del periodo (ISO date). */
    desde: text('desde').notNull(),
    /** Fin del periodo (ISO date). */
    hasta: text('hasta').notNull(),
    /** Monto asignado por el dueño (Bs). */
    montoAsignado: real('monto_asignado').notNull(),
    /** Nota opcional. */
    nota: text('nota'),
    creadoEn: text('creado_en')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [index('idx_presupuestos_fecha').on(t.desde)],
);

/** Kits de consumo por venta (Fase 5).
 *  Define cuántas unidades de cada insumo se consumen por cada "venta" (ej. 1 pollo).
 *  Permite automatizar el registro de salidas: "hoy se vendieron 85 pollos" → descuenta stock de todos los items del kit.
 */
export const kitsVenta = sqliteTable(
  'kits_venta',
  {
    id: text('id').primaryKey(),
    /** Nombre del kit (ej. "Kit pollo para llevar"). */
    nombre: text('nombre').notNull().unique(),
    /** Qué se considera "una venta" para este kit (ej. "pollo", "combo"). */
    unidadVenta: text('unidad_venta').notNull().default('pollo'),
    /** Precio de referencia por unidad de venta (para KPIs). */
    precioReferencia: real('precio_referencia'),
    /** Activo para aparecer en la pantalla de carga. */
    activo: integer('activo', { mode: 'boolean' }).notNull().default(true),
    creadoEn: text('creado_en')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [index('idx_kits_venta_activo').on(t.activo)],
);

/** Items que componen un kit (Fase 5). */
export const kitsVentaItems = sqliteTable(
  'kits_venta_items',
  {
    id: text('id').primaryKey(),
    kitId: text('kit_id')
      .notNull()
      .references(() => kitsVenta.id, { onDelete: 'cascade' }),
    /** Producto insumo que se descuenta. */
    productoId: text('producto_id')
      .notNull()
      .references(() => productos.id, { onDelete: 'cascade' }),
    /** Cuántas unidades de este producto se consumen por cada "venta". */
    cantidadPorVenta: real('cantidad_por_venta').notNull(),
    creadoEn: text('creado_en')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [
    index('idx_kits_items_kit').on(t.kitId),
    index('idx_kits_items_producto').on(t.productoId),
  ],
);

export type KitVenta = typeof kitsVenta.$inferSelect;
export type NuevoKitVenta = typeof kitsVenta.$inferInsert;
export type KitVentaItem = typeof kitsVentaItems.$inferSelect;
export type NuevoKitVentaItem = typeof kitsVentaItems.$inferInsert;

export type Presupuesto = typeof presupuestos.$inferSelect;
export type NuevoPresupuesto = typeof presupuestos.$inferInsert;

export type Categoria = typeof categorias.$inferSelect;
export type NuevaCategoria = typeof categorias.$inferInsert;
export type Producto = typeof productos.$inferSelect;
export type NuevoProducto = typeof productos.$inferInsert;
export type Movimiento = typeof movimientos.$inferSelect;
export type NuevoMovimiento = typeof movimientos.$inferInsert;
export type UnidadMedida = typeof unidadesMedida.$inferSelect;
export type Ajuste = typeof ajustes.$inferSelect;
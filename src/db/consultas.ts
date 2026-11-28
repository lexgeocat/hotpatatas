import { addDays, endOfDay, format, parseISO, startOfDay, subDays } from 'date-fns';
import { and, asc, desc, eq, gte, inArray, like, lte, or, sql, type SQL } from 'drizzle-orm';

import { claveDia, formatearFechaGuardable, rangoPeriodo, rangoPeriodoAnterior } from '@/utils/fechas';
import {
  calcularMargen,
  costoUnitario,
  gananciaUnitaria,
  redondear,
  resumenMovimiento,
  salidaSuperaStock,
  stockDespuesDeEntrada,
  stockDespuesDeSalida,
  type DatosCosto,
} from '@/utils/calculos';
import { nuevoId } from '@/utils/id';

import { obtenerDb } from './client';
import {
  ajustes,
  categorias,
  movimientos,
  productos,
  unidadesMedida,
  presupuestos,
  kitsVenta,
  kitsVentaItems,
  type Categoria,
  type KitVenta,
  type KitVentaItem,
  type Movimiento,
  type Producto,
  type UnidadMedida,
} from './schema';

// ---------------------------------------------------------------------------
// Productos
// ---------------------------------------------------------------------------

export interface ProductoEnriquecido extends Producto {
  categoriaNombre: string;
  categoriaColor: string;
  categoriaIcono: string;
  /** Costo por unidad de venta (plan §5.1). */
  costoUnit: number;
  /** null: precio de venta pendiente de definir. */
  gananciaUnit: number | null;
  /** null: precio de venta pendiente de definir. */
  margen: number | null;
  stockBajo: boolean;
}

/** Costo de un producto a partir de sus campos de compra (plan §5.1). */
export function costoDeProducto(p: Pick<Producto, 'modoCalculo' | 'precioCompra' | 'cantidadCompra' | 'tamanoPorcion' | 'rendimientoUnidades' | 'conversionUnidad'>): number {
  const datos: DatosCosto =
    p.modoCalculo === 'volumen'
      ? {
          modo: 'volumen',
          precioCompra: p.precioCompra,
          cantidadCompra: p.cantidadCompra ?? 0,
          tamanoPorcion: p.tamanoPorcion ?? 0,
        }
      : {
          modo: 'unidades',
          precioCompra: p.precioCompra,
          rendimientoUnidades: p.rendimientoUnidades,
          conversionUnidad: p.conversionUnidad,
        };
  return costoUnitario(datos);
}

function enriquecer(p: Producto, categoria: { nombre: string; color: string; icono: string } | null): ProductoEnriquecido {
  const costo = costoDeProducto(p);
  const ganancia = p.precioVenta != null ? gananciaUnitaria(p.precioVenta, costo) : null;
  return {
    ...p,
    categoriaNombre: categoria?.nombre ?? 'Sin categoría',
    categoriaColor: categoria?.color ?? '#8A8178',
    categoriaIcono: categoria?.icono ?? 'folder',
    costoUnit: costo,
    gananciaUnit: ganancia,
    margen: ganancia != null && p.precioVenta != null ? calcularMargen(p.precioVenta, costo) : null,
    stockBajo: p.stockMinimo > 0 && p.stockActual <= p.stockMinimo,
  };
}

export interface FiltroProductos {
  busqueda?: string;
  categoriaId?: string | null;
  incluirInactivos?: boolean;
}

export function listarProductos(filtro: FiltroProductos = {}): ProductoEnriquecido[] {
  const busqueda = filtro.busqueda?.trim();
  const conds: SQL[] = [];
  if (!filtro.incluirInactivos) conds.push(eq(productos.activo, true));
  if (filtro.categoriaId) conds.push(eq(productos.categoriaId, filtro.categoriaId));
  if (busqueda) {
    const pat = `%${busqueda}%`;
    const likeNombre = like(productos.nombre, pat);
    const likeCodigo = like(sql`coalesce(${productos.codigoBarras}, '')`, pat);
    conds.push(or(likeNombre, likeCodigo)!);
  }

  const filas = obtenerDb()
    .select({
      id: productos.id,
      nombre: productos.nombre,
      categoriaId: productos.categoriaId,
      codigoBarras: productos.codigoBarras,
      unidadVenta: productos.unidadVenta,
      modoCalculo: productos.modoCalculo,
      precioCompra: productos.precioCompra,
      cantidadCompra: productos.cantidadCompra,
      tamanoPorcion: productos.tamanoPorcion,
      rendimientoUnidades: productos.rendimientoUnidades,
      conversionUnidad: productos.conversionUnidad,
      stockActual: productos.stockActual,
      stockMinimo: productos.stockMinimo,
      precioVenta: productos.precioVenta,
      observaciones: productos.observaciones,
      activo: productos.activo,
      creadoEn: productos.creadoEn,
      actualizadoEn: productos.actualizadoEn,
      catNombre: sql<string | null>`${categorias.nombre}`,
      catColor: sql<string | null>`${categorias.color}`,
      catIcono: sql<string | null>`${categorias.icono}`,
    })
    .from(productos)
    .leftJoin(categorias, eq(productos.categoriaId, categorias.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(productos.nombre))
    .all();

  return filas.map((f: typeof filas[0]) =>
    enriquecer(
      {
        id: f.id,
        nombre: f.nombre,
        categoriaId: f.categoriaId,
        codigoBarras: f.codigoBarras,
        unidadVenta: f.unidadVenta,
        modoCalculo: f.modoCalculo,
        precioCompra: f.precioCompra,
        cantidadCompra: f.cantidadCompra,
        tamanoPorcion: f.tamanoPorcion,
        rendimientoUnidades: f.rendimientoUnidades,
        conversionUnidad: f.conversionUnidad,
        stockActual: f.stockActual,
        stockMinimo: f.stockMinimo,
        precioVenta: f.precioVenta,
        observaciones: f.observaciones,
        activo: f.activo,
        creadoEn: f.creadoEn,
        actualizadoEn: f.actualizadoEn,
      },
      f.catNombre ? { nombre: f.catNombre, color: f.catColor ?? '', icono: f.catIcono ?? '' } : null,
    ),
  );
}

export function obtenerProducto(id: string): ProductoEnriquecido | null {
  const fila = obtenerDb()
    .select({
      id: productos.id,
      nombre: productos.nombre,
      categoriaId: productos.categoriaId,
      codigoBarras: productos.codigoBarras,
      unidadVenta: productos.unidadVenta,
      modoCalculo: productos.modoCalculo,
      precioCompra: productos.precioCompra,
      cantidadCompra: productos.cantidadCompra,
      tamanoPorcion: productos.tamanoPorcion,
      rendimientoUnidades: productos.rendimientoUnidades,
      conversionUnidad: productos.conversionUnidad,
      stockActual: productos.stockActual,
      stockMinimo: productos.stockMinimo,
      precioVenta: productos.precioVenta,
      observaciones: productos.observaciones,
      activo: productos.activo,
      creadoEn: productos.creadoEn,
      actualizadoEn: productos.actualizadoEn,
      catNombre: sql<string | null>`${categorias.nombre}`,
      catColor: sql<string | null>`${categorias.color}`,
      catIcono: sql<string | null>`${categorias.icono}`,
    })
    .from(productos)
    .leftJoin(categorias, eq(productos.categoriaId, categorias.id))
    .where(eq(productos.id, id))
    .get();
  if (!fila) return null;
  return enriquecer(
    {
      id: fila.id,
      nombre: fila.nombre,
      categoriaId: fila.categoriaId,
      codigoBarras: fila.codigoBarras,
      unidadVenta: fila.unidadVenta,
      modoCalculo: fila.modoCalculo,
      precioCompra: fila.precioCompra,
      cantidadCompra: fila.cantidadCompra,
      tamanoPorcion: fila.tamanoPorcion,
      rendimientoUnidades: fila.rendimientoUnidades,
      conversionUnidad: fila.conversionUnidad,
      stockActual: fila.stockActual,
      stockMinimo: fila.stockMinimo,
      precioVenta: fila.precioVenta,
      observaciones: fila.observaciones,
      activo: fila.activo,
      creadoEn: fila.creadoEn,
      actualizadoEn: fila.actualizadoEn,
    },
    fila.catNombre ? { nombre: fila.catNombre, color: fila.catColor ?? '', icono: fila.catIcono ?? '' } : null,
  );
}

/** Datos que acepta el formulario de alta/edición (plan §7). */
export interface DatosProductoForm {
  nombre: string;
  categoriaId: string;
  codigoBarras: string | null;
  unidadVenta: string;
  modoCalculo: 'unidades' | 'volumen';
  precioCompra: number;
  cantidadCompra: number | null;
  tamanoPorcion: number | null;
  rendimientoUnidades: number;
  conversionUnidad: number;
  precioVenta: number | null;
  observaciones: string | null;
  /** Solo en creación: stock con el que arranca (genera una entrada de "stock inicial"). */
  stockInicial: number;
  stockMinimo: number;
}

type Resultado<T> = { ok: true; data: T } | { ok: false; error: string };

function camposDeProducto(d: {
  nombre: string;
  categoriaId: string;
  codigoBarras: string | null;
  unidadVenta: string;
  modoCalculo: 'unidades' | 'volumen';
  precioCompra: number;
  cantidadCompra: number | null;
  tamanoPorcion: number | null;
  rendimientoUnidades: number;
  conversionUnidad: number;
  precioVenta: number | null;
  observaciones: string | null;
  stockMinimo: number;
}) {
  return {
    nombre: d.nombre,
    categoriaId: d.categoriaId,
    codigoBarras: d.codigoBarras,
    unidadVenta: d.unidadVenta,
    modoCalculo: d.modoCalculo,
    precioCompra: redondear(d.precioCompra, 4),
    cantidadCompra: d.cantidadCompra,
    tamanoPorcion: d.tamanoPorcion,
    rendimientoUnidades: redondear(d.rendimientoUnidades, 4),
    conversionUnidad: redondear(d.conversionUnidad, 4) || 1,
    precioVenta: d.precioVenta != null ? redondear(d.precioVenta, 4) : null,
    observaciones: d.observaciones,
    stockMinimo: redondear(d.stockMinimo, 4),
  };
}

/** Registra stock inicial como movimiento de entrada (histórico coherente). */
function registrarEntradaStockInicial(productoId: string, stock: number, costo: number, precioVenta: number | null, fecha: Date): void {
  const f = formatearFechaGuardable(fecha);
  const res = resumenMovimiento(stock, costo, precioVenta);
  obtenerDb()
    .insert(movimientos)
    .values({
      id: nuevoId(),
      productoId,
      tipo: 'entrada',
      cantidad: stock,
      fecha: f,
      costoUnitarioSnapshot: costo,
      precioVentaSnapshot: precioVenta,
      costoTotal: res.costoTotal,
      valorTotal: null,
      gananciaTotal: null,
      nota: 'Stock inicial',
      creadoEn: f,
    })
    .run();
}

export function crearProducto(d: DatosProductoForm): Resultado<{ id: string }> {
  try {
    const db = obtenerDb();
    const ahora = new Date();
    const f = formatearFechaGuardable(ahora);
    const id = nuevoId();
    const campos = camposDeProducto(d);
    const stockInicial = Math.max(0, redondear(d.stockInicial, 4));
    db.insert(productos)
      .values({ id, ...campos, stockActual: stockInicial, activo: true, creadoEn: f, actualizadoEn: f })
      .run();
    if (stockInicial > 0) {
      registrarEntradaStockInicial(id, stockInicial, costoDeProducto(campos), campos.precioVenta, ahora);
    }
    return { ok: true, data: { id } };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

export function actualizarProducto(id: string, d: Omit<DatosProductoForm, 'stockInicial'>): Resultado<void> {
  try {
    obtenerDb()
      .update(productos)
      .set({ ...camposDeProducto(d), actualizadoEn: formatearFechaGuardable(new Date()) })
      .where(eq(productos.id, id))
      .run();
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

export function setActivoProducto(id: string, activo: boolean): void {
  obtenerDb()
    .update(productos)
    .set({ activo, actualizadoEn: formatearFechaGuardable(new Date()) })
    .where(eq(productos.id, id))
    .run();
}

export function borrarProducto(id: string): void {
  obtenerDb().delete(productos).where(eq(productos.id, id)).run();
}

// ---------------------------------------------------------------------------
// Movimientos
// ---------------------------------------------------------------------------

export interface MovimientoEnriquecido extends Movimiento {
  productoNombre: string;
  unidadVenta: string;
}

export interface FiltroMovimientos {
  productoId?: string;
  tipo?: 'entrada' | 'salida' | 'merma' | null;
  limite?: number;
}

export function listarMovimientos(filtro: FiltroMovimientos = {}): MovimientoEnriquecido[] {
  const conds: SQL[] = [];
  if (filtro.productoId) conds.push(eq(movimientos.productoId, filtro.productoId));
  if (filtro.tipo) conds.push(eq(movimientos.tipo, filtro.tipo));
  const filas = obtenerDb()
    .select({
      id: movimientos.id,
      productoId: movimientos.productoId,
      tipo: movimientos.tipo,
      cantidad: movimientos.cantidad,
      fecha: movimientos.fecha,
      costoUnitarioSnapshot: movimientos.costoUnitarioSnapshot,
      precioVentaSnapshot: movimientos.precioVentaSnapshot,
      costoTotal: movimientos.costoTotal,
      valorTotal: movimientos.valorTotal,
      gananciaTotal: movimientos.gananciaTotal,
      nota: movimientos.nota,
      creadoEn: movimientos.creadoEn,
      productoNombre: sql<string>`coalesce(${productos.nombre}, 'Producto eliminado')`,
      unidadVenta: sql<string>`coalesce(${productos.unidadVenta}, 'unidad')`,
    })
    .from(movimientos)
    .leftJoin(productos, eq(movimientos.productoId, productos.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(movimientos.fecha), desc(movimientos.creadoEn))
    .limit(filtro.limite ?? 200)
    .all();
  return filas;
}

export interface ArgumentosMovimiento {
  productoId: string;
  tipo: 'entrada' | 'salida' | 'merma';
  cantidad: number;
  fecha: Date;
  nota?: string | null;
}

/**
 * Registra un movimiento en transacción (plan §5.3):
 * guarda snapshots de costo/venta vigentes y actualiza el stock.
 * - entrada: suma stock, genera ganancia si hay precioVenta
 * - salida: resta stock, genera ganancia si hay precioVenta
 * - merma: resta stock, NO genera ganancia (pérdida/daño)
 */
export function registrarMovimiento(args: ArgumentosMovimiento): Resultado<void> {
  const cantidad = redondear(args.cantidad, 4);
  if (!(cantidad > 0)) return { ok: false, error: 'La cantidad debe ser mayor que 0.' };

  return obtenerDb().transaction((tx: any) => {
    const fila = tx.select().from(productos).where(eq(productos.id, args.productoId)).get();
    if (!fila) return { ok: false, error: 'El producto ya no existe.' };
    if (!fila.activo) return { ok: false, error: 'El producto está desactivado.' };

    const costo = costoDeProducto(fila);
    const res = resumenMovimiento(cantidad, costo, fila.precioVenta);

    let stockNuevo: number;
    let costoTotal: number;
    let valorTotal: number | null;
    let gananciaTotal: number | null;

    if (args.tipo === 'salida') {
      if (salidaSuperaStock(fila.stockActual, cantidad)) {
        return { ok: false, error: `Stock insuficiente: hay ${String(fila.stockActual).replace('.', ',')} ${fila.unidadVenta} (necesitas ${String(cantidad).replace('.', ',')}).` };
      }
      stockNuevo = stockDespuesDeSalida(fila.stockActual, cantidad);
      costoTotal = res.costoTotal;
      valorTotal = res.valorTotal;
      gananciaTotal = res.gananciaTotal;
    } else if (args.tipo === 'merma') {
      // Merma: descuenta stock, registra costo, pero NO genera ganancia
      if (salidaSuperaStock(fila.stockActual, cantidad)) {
        return { ok: false, error: `Stock insuficiente para merma: hay ${String(fila.stockActual).replace('.', ',')} ${fila.unidadVenta}.` };
      }
      stockNuevo = stockDespuesDeSalida(fila.stockActual, cantidad);
      costoTotal = res.costoTotal;
      valorTotal = null;
      gananciaTotal = null;
    } else {
      // entrada
      stockNuevo = stockDespuesDeEntrada(fila.stockActual, cantidad);
      costoTotal = res.costoTotal;
      valorTotal = res.valorTotal;
      gananciaTotal = res.gananciaTotal;
    }

    const f = formatearFechaGuardable(args.fecha);
    tx.insert(movimientos)
      .values({
        id: nuevoId(),
        productoId: fila.id,
        tipo: args.tipo,
        cantidad,
        fecha: f,
        costoUnitarioSnapshot: costo,
        precioVentaSnapshot: args.tipo === 'merma' ? null : fila.precioVenta,
        costoTotal,
        valorTotal,
        gananciaTotal,
        nota: args.nota ?? null,
        creadoEn: f,
      })
      .run();
    tx.update(productos)
      .set({ stockActual: stockNuevo, actualizadoEn: f })
      .where(eq(productos.id, fila.id))
      .run();
    return { ok: true, data: undefined };
  });
}

// ---------------------------------------------------------------------------
// Reportes (plan §5.4)
// ---------------------------------------------------------------------------

export interface DiaReporte {
  /** "YYYY-MM-DD" */
  fecha: string;
  etiqueta: string;
  ventas: number;
  costo: number;
  ganancia: number;
  unidades: number;
}

export interface ProductoReporte {
  nombre: string;
  unidades: number;
  costo: number;
  ventas: number;
  ganancia: number;
}

export interface ReportePeriodo {
  desde: string;
  hasta: string;
  kpi: { ventas: number; costo: number; ganancia: number; unidades: number };
  porDia: DiaReporte[];
  porProducto: ProductoReporte[];
}

export interface CategoriaReporte {
  nombre: string;
  color: string;
  unidades: number;
  costo: number;
  ventas: number;
  ganancia: number;
}

/** Desglose por categoría para un rango de fechas. */
export function reportePorCategoria(rango: { desde: string; hasta: string }): CategoriaReporte[] {
  const salidas = salidasEnRango(rango.desde, rango.hasta);
  const porCat = new Map<string, CategoriaReporte>();

  for (const m of salidas) {
    const prod = obtenerProducto(m.productoId);
    const catNombre = prod?.categoriaNombre ?? 'Sin categoría';
    const catColor = prod?.categoriaColor ?? '#8A8178';
    const cat = porCat.get(catNombre) ?? { nombre: catNombre, color: catColor, unidades: 0, costo: 0, ventas: 0, ganancia: 0 };
    cat.unidades = redondear(cat.unidades + m.cantidad, 2);
    cat.costo = redondear(cat.costo + (m.costoTotal ?? 0), 2);
    cat.ventas = redondear(cat.ventas + (m.valorTotal ?? 0), 2);
    cat.ganancia = redondear(cat.ganancia + (m.gananciaTotal ?? 0), 2);
    porCat.set(catNombre, cat);
  }

  return [...porCat.values()].sort((a, b) => b.ganancia - a.ganancia);
}

function salidasEnRango(desde: string, hasta: string, filtros?: { productoId?: string; categoriaId?: string }): Movimiento[] {
  const db = obtenerDb();
  const conds = [eq(movimientos.tipo, 'salida'), gte(movimientos.fecha, desde), lte(movimientos.fecha, hasta)];

  if (filtros?.productoId) {
    conds.push(eq(movimientos.productoId, filtros.productoId));
  } else if (filtros?.categoriaId) {
    // Filtrar por categoría: obtener IDs de productos de esa categoría
    const productosIds = db
      .select({ id: productos.id })
      .from(productos)
      .where(eq(productos.categoriaId, filtros.categoriaId))
      .all()
      .map((p) => p.id);

    if (productosIds.length === 0) return [];
    conds.push(inArray(movimientos.productoId, productosIds));
  }

  return db
    .select()
    .from(movimientos)
    .where(and(...conds))
    .all();
}

/** Σ ganancia_total de salidas en el rango (null → 0). */
export function gananciaEnRango(rango: { desde: string; hasta: string }): number {
  const salidas = salidasEnRango(rango.desde, rango.hasta);
  return redondear(salidas.reduce((acc, m) => acc + (m.gananciaTotal ?? 0), 0), 2);
}

export interface FiltroReporte {
  productoId?: string;
  categoriaId?: string;
}

export function reportePeriodo(rango: { desde: string; hasta: string }, filtros?: FiltroReporte): ReportePeriodo {
  const salidas = salidasEnRango(rango.desde, rango.hasta, filtros);

  const porDia = new Map<string, DiaReporte>();
  const porProducto = new Map<string, ProductoReporte>();
  const kpi = { ventas: 0, costo: 0, ganancia: 0, unidades: 0 };

  for (const m of salidas) {
    const dia = claveDia(m.fecha);
    const d = porDia.get(dia) ?? {
      fecha: dia,
      // Días 01..31: etiquetas cortas para el gráfico de barras.
      etiqueta: dia.slice(8, 10),
      ventas: 0,
      costo: 0,
      ganancia: 0,
      unidades: 0,
    };
    d.ventas = redondear(d.ventas + (m.valorTotal ?? 0), 2);
    d.costo = redondear(d.costo + (m.costoTotal ?? 0), 2);
    d.ganancia = redondear(d.ganancia + (m.gananciaTotal ?? 0), 2);
    d.unidades = redondear(d.unidades + m.cantidad, 2);
    porDia.set(dia, d);

    // Nombre del producto (snapshot no crítico: si se eliminó, se omite).
    const prod = obtenerProducto(m.productoId);
    const claveProd = prod?.id ?? m.productoId;
    const pp = porProducto.get(claveProd) ?? { nombre: prod?.nombre ?? 'Producto eliminado', unidades: 0, costo: 0, ventas: 0, ganancia: 0 };
    pp.unidades = redondear(pp.unidades + m.cantidad, 2);
    pp.costo = redondear(pp.costo + (m.costoTotal ?? 0), 2);
    pp.ventas = redondear(pp.ventas + (m.valorTotal ?? 0), 2);
    pp.ganancia = redondear(pp.ganancia + (m.gananciaTotal ?? 0), 2);
    porProducto.set(claveProd, pp);

    kpi.ventas = redondear(kpi.ventas + (m.valorTotal ?? 0), 2);
    kpi.costo = redondear(kpi.costo + (m.costoTotal ?? 0), 2);
    kpi.ganancia = redondear(kpi.ganancia + (m.gananciaTotal ?? 0), 2);
    kpi.unidades = redondear(kpi.unidades + m.cantidad, 2);
  }

  // Días sin salidas → 0 (gráfico continuo, plan §7 Reportes).
  let cursor = startOfDay(parseISO(rango.desde));
  const fin = startOfDay(parseISO(rango.hasta));
  while (cursor <= fin) {
    const k = format(cursor, 'yyyy-MM-dd');
    if (!porDia.has(k)) {
      porDia.set(k, { fecha: k, etiqueta: k.slice(8, 10), ventas: 0, costo: 0, ganancia: 0, unidades: 0 });
    }
    cursor = addDays(cursor, 1);
  }
  const porDiaOrdenado = [...porDia.values()].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));

  return {
    desde: rango.desde,
    hasta: rango.hasta,
    kpi,
    porDia: porDiaOrdenado,
    porProducto: [...porProducto.values()].sort((a, b) => b.ganancia - a.ganancia),
  };
}

/** Comparativo: reporte del periodo actual vs anterior (mismo tipo/duración). */
export interface ReporteComparativo {
  actual: ReportePeriodo;
  anterior: ReportePeriodo;
  diff: {
    ventas: number;
    costo: number;
    ganancia: number;
    unidades: number;
    ventasPct: number;
    costoPct: number;
    gananciaPct: number;
    unidadesPct: number;
  };
}

export function reportePeriodoComparado(rangoActual: { desde: string; hasta: string }, tipo: 'dia' | 'semana' | 'mes' | 'año', filtros?: FiltroReporte): ReporteComparativo {
  const actual = reportePeriodo(rangoActual, filtros);
  const anteriorRango = rangoPeriodoAnterior(tipo, parseISO(rangoActual.desde));
  const anterior = reportePeriodo(anteriorRango, filtros);

  const diff = {
    ventas: redondear(actual.kpi.ventas - anterior.kpi.ventas, 2),
    costo: redondear(actual.kpi.costo - anterior.kpi.costo, 2),
    ganancia: redondear(actual.kpi.ganancia - anterior.kpi.ganancia, 2),
    unidades: redondear(actual.kpi.unidades - anterior.kpi.unidades, 2),
    ventasPct: anterior.kpi.ventas !== 0 ? redondear(((actual.kpi.ventas - anterior.kpi.ventas) / anterior.kpi.ventas) * 100, 1) : 0,
    costoPct: anterior.kpi.costo !== 0 ? redondear(((actual.kpi.costo - anterior.kpi.costo) / anterior.kpi.costo) * 100, 1) : 0,
    gananciaPct: anterior.kpi.ganancia !== 0 ? redondear(((actual.kpi.ganancia - anterior.kpi.ganancia) / anterior.kpi.ganancia) * 100, 1) : 0,
    unidadesPct: anterior.kpi.unidades !== 0 ? redondear(((actual.kpi.unidades - anterior.kpi.unidades) / anterior.kpi.unidades) * 100, 1) : 0,
  };

  return { actual, anterior, diff };
}

/** Ganancia de los últimos N días (con días vacíos a 0), para el dashboard. */
export function gananciaUltimosDias(n: number): DiaReporte[] {
  const hoy = new Date();
  const inicio = subDays(startOfDay(hoy), n - 1);
  const rango = {
    desde: format(inicio, "yyyy-MM-dd'T'HH:mm:ss"),
    hasta: format(endOfDay(hoy), "yyyy-MM-dd'T'HH:mm:ss"),
  };
  return reportePeriodo(rango).porDia;
}

export function datosInicio() {
  const hoy = new Date();
  const rHoy = rangoPeriodo('dia', hoy);
  const rAyer = rangoPeriodo('dia', subDays(hoy, 1));
  const salidasHoy = salidasEnRango(rHoy.desde, rHoy.hasta);
  const salidasAyer = salidasEnRango(rAyer.desde, rAyer.hasta);
  const suma = (xs: Movimiento[]) => redondear(xs.reduce((acc, m) => acc + (m.gananciaTotal ?? 0), 0), 2);
  return {
    gananciaHoy: suma(salidasHoy),
    gananciaAyer: suma(salidasAyer),
    ventasHoy: redondear(salidasHoy.reduce((acc, m) => acc + (m.valorTotal ?? 0), 0), 2),
    unidadesHoy: redondear(salidasHoy.reduce((acc, m) => acc + m.cantidad, 0), 2),
    totalProductos: listarProductos().length,
    ultimos7: gananciaUltimosDias(7),
    stockBajo: listarProductos()
      .filter((p) => p.stockBajo)
      .sort((a, b) => a.stockActual - b.stockActual)
      .slice(0, 5),
  };
}

// ---------------------------------------------------------------------------
// Categorías y ajustes
// ---------------------------------------------------------------------------

export type CategoriaConUso = Categoria & { productos: number };

export function listarCategorias(): CategoriaConUso[] {
  return obtenerDb()
    .select({
      id: categorias.id,
      nombre: categorias.nombre,
      color: categorias.color,
      icono: categorias.icono,
      productos: sql<number>`count(${productos.id})`,
    })
    .from(categorias)
    .leftJoin(productos, and(eq(productos.categoriaId, categorias.id), eq(productos.activo, true)))
    .groupBy(categorias.id)
    .orderBy(asc(categorias.nombre))
    .all();
}

export function crearCategoria(d: { nombre: string; color: string; icono: string }): Resultado<void> {
  try {
    obtenerDb()
      .insert(categorias)
      .values({ id: nuevoId(), nombre: d.nombre, color: d.color, icono: d.icono })
      .run();
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

export function renombrarCategoria(id: string, nombre: string): Resultado<void> {
  try {
    obtenerDb().update(categorias).set({ nombre }).where(eq(categorias.id, id)).run();
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

export function eliminarCategoria(id: string): Resultado<void> {
  const enUsa = obtenerDb()
    .select({ id: productos.id })
    .from(productos)
    .where(eq(productos.categoriaId, id))
    .all();
  if (enUsa.length > 0) {
    return { ok: false, error: `No se puede eliminar: tiene ${enUsa.length} producto(s) asociados.` };
  }
  try {
    obtenerDb().delete(categorias).where(eq(categorias.id, id)).run();
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

export function leerAjuste(clave: string, porDefecto = ''): string {
  const f = obtenerDb().select().from(ajustes).where(eq(ajustes.clave, clave)).get();
  return f ? f.valor : porDefecto;
}

export function guardarAjuste(clave: string, valor: string): void {
  const db = obtenerDb();
  const yaExiste = db.select().from(ajustes).where(eq(ajustes.clave, clave)).get();
  if (yaExiste) {
    db.update(ajustes).set({ valor }).where(eq(ajustes.clave, clave)).run();
  } else {
    db.insert(ajustes).values({ clave, valor }).run();
  }
}

/* --------------------------------------------------------------
   Presupuestos (Fase 1)
   -------------------------------------------------------------- */

export interface PresupuestoVigente {
  id: string;
  desde: string;
  hasta: string;
  montoAsignado: number;
  gastado: number;
  disponible: number;
  porcentajeUsado: number;
  nota: string | null;
  estado: 'ok' | 'alerta' | 'excedido'; // < 90% ok, 90-100% alerta, > 100% excedido
}

export function crearPresupuesto(d: { desde: string; hasta: string; montoAsignado: number; nota?: string }): Resultado<void> {
  try {
    obtenerDb()
      .insert(presupuestos)
      .values({ id: nuevoId(), desde: d.desde, hasta: d.hasta, montoAsignado: d.montoAsignado, nota: d.nota ?? null })
      .run();
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

function gastoEntradasEnRango(desde: string, hasta: string): number {
  const db = obtenerDb();
  const filas = db
    .select({ costoTotal: movimientos.costoTotal })
    .from(movimientos)
    .where(and(eq(movimientos.tipo, 'entrada'), gte(movimientos.fecha, desde), lte(movimientos.fecha, hasta)))
    .all();
  return filas.reduce((acc, f) => acc + (f.costoTotal ?? 0), 0);
}

export function presupuestoVigente(fecha = new Date()): PresupuestoVigente | null {
  const iso = fecha.toISOString().slice(0, 10);
  const fila = obtenerDb()
    .select()
    .from(presupuestos)
    .where(and(lte(presupuestos.desde, iso), gte(presupuestos.hasta, iso)))
    .orderBy(desc(presupuestos.creadoEn))
    .get();

  if (!fila) return null;

  const gastado = gastoEntradasEnRango(fila.desde, fila.hasta);
  const disponible = fila.montoAsignado - gastado;
  const porcentajeUsado = fila.montoAsignado > 0 ? (gastado / fila.montoAsignado) * 100 : 0;

  let estado: PresupuestoVigente['estado'] = 'ok';
  if (porcentajeUsado >= 100) estado = 'excedido';
  else if (porcentajeUsado >= 90) estado = 'alerta';

  return {
    id: fila.id,
    desde: fila.desde,
    hasta: fila.hasta,
    montoAsignado: fila.montoAsignado,
    gastado,
    disponible,
    porcentajeUsado,
    nota: fila.nota,
    estado,
  };
}

export function listarPresupuestos(): PresupuestoVigente[] {
  const filas = obtenerDb().select().from(presupuestos).orderBy(desc(presupuestos.creadoEn)).all();
  return filas.map((f) => {
    const gastado = gastoEntradasEnRango(f.desde, f.hasta);
    const disponible = f.montoAsignado - gastado;
    const porcentajeUsado = f.montoAsignado > 0 ? (gastado / f.montoAsignado) * 100 : 0;
    let estado: PresupuestoVigente['estado'] = 'ok';
    if (porcentajeUsado >= 100) estado = 'excedido';
    else if (porcentajeUsado >= 90) estado = 'alerta';
    return {
      id: f.id,
      desde: f.desde,
      hasta: f.hasta,
      montoAsignado: f.montoAsignado,
      gastado,
      disponible,
      porcentajeUsado,
      nota: f.nota,
      estado,
    };
  });
}

export function listarUnidadesMedida(): UnidadMedida[] {
  return obtenerDb().select().from(unidadesMedida).orderBy(asc(unidadesMedida.nombre)).all();
}

export function agregarUnidadMedida(nombre: string): Resultado<void> {
  const limpio = nombre.trim();
  if (!limpio) return { ok: false, error: 'Escribe un nombre para la unidad.' };
  const existe = listarUnidadesMedida().some((u) => u.nombre.toLowerCase() === limpio.toLowerCase());
  if (existe) return { ok: false, error: 'Esa unidad ya existe.' };
  try {
    obtenerDb().insert(unidadesMedida).values({ id: nuevoId(), nombre: limpio }).run();
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

// ---------------------------------------------------------------------------
// Kits de consumo por venta (Fase 5)
// ---------------------------------------------------------------------------

export interface KitItemConProducto extends KitVentaItem {
  productoNombre: string;
  productoUnidad: string;
  stockActual: number;
}

export interface KitConItems extends KitVenta {
  items: KitItemConProducto[];
}

export function listarKitsVenta(activos = true): KitConItems[] {
  const db = obtenerDb();
  const kits = db
    .select()
    .from(kitsVenta)
    .where(activos ? eq(kitsVenta.activo, true) : undefined)
    .orderBy(desc(kitsVenta.creadoEn))
    .all();

  return kits.map((kit) => {
    const items = db
      .select({
        id: kitsVentaItems.id,
        kitId: kitsVentaItems.kitId,
        productoId: kitsVentaItems.productoId,
        cantidadPorVenta: kitsVentaItems.cantidadPorVenta,
        creadoEn: kitsVentaItems.creadoEn,
        productoNombre: sql<string>`coalesce(${productos.nombre}, 'Producto eliminado')`,
        productoUnidad: sql<string>`coalesce(${productos.unidadVenta}, 'unidad')`,
        stockActual: sql<number>`coalesce(${productos.stockActual}, 0)`,
      })
      .from(kitsVentaItems)
      .leftJoin(productos, eq(kitsVentaItems.productoId, productos.id))
      .where(eq(kitsVentaItems.kitId, kit.id))
      .all();
    return { ...kit, items };
  });
}

export function obtenerKitVenta(id: string): KitConItems | null {
  const db = obtenerDb();
  const kit = db.select().from(kitsVenta).where(eq(kitsVenta.id, id)).get();
  if (!kit) return null;
  const items = db
    .select({
      id: kitsVentaItems.id,
      kitId: kitsVentaItems.kitId,
      productoId: kitsVentaItems.productoId,
      cantidadPorVenta: kitsVentaItems.cantidadPorVenta,
      creadoEn: kitsVentaItems.creadoEn,
      productoNombre: sql<string>`coalesce(${productos.nombre}, 'Producto eliminado')`,
      productoUnidad: sql<string>`coalesce(${productos.unidadVenta}, 'unidad')`,
      stockActual: sql<number>`coalesce(${productos.stockActual}, 0)`,
    })
    .from(kitsVentaItems)
    .leftJoin(productos, eq(kitsVentaItems.productoId, productos.id))
    .where(eq(kitsVentaItems.kitId, kit.id))
    .all();
  return { ...kit, items };
}

export function crearKitVenta(d: { nombre: string; unidadVenta: string; precioReferencia?: number }): Resultado<void> {
  try {
    obtenerDb()
      .insert(kitsVenta)
      .values({ id: nuevoId(), nombre: d.nombre, unidadVenta: d.unidadVenta, precioReferencia: d.precioReferencia ?? null })
      .run();
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

export function actualizarKitVenta(id: string, d: { nombre?: string; unidadVenta?: string; precioReferencia?: number | null; activo?: boolean }): Resultado<void> {
  try {
    const valores: Record<string, any> = {};
    if (d.nombre !== undefined) valores.nombre = d.nombre;
    if (d.unidadVenta !== undefined) valores.unidadVenta = d.unidadVenta;
    if (d.precioReferencia !== undefined) valores.precioReferencia = d.precioReferencia;
    if (d.activo !== undefined) valores.activo = d.activo;
    if (Object.keys(valores).length === 0) return { ok: true, data: undefined };
    obtenerDb().update(kitsVenta).set(valores).where(eq(kitsVenta.id, id)).run();
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

export function eliminarKitVenta(id: string): Resultado<void> {
  try {
    obtenerDb().delete(kitsVentaItems).where(eq(kitsVentaItems.kitId, id)).run();
    obtenerDb().delete(kitsVenta).where(eq(kitsVenta.id, id)).run();
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

export function agregarItemKit(kitId: string, productoId: string, cantidadPorVenta: number): Resultado<void> {
  if (cantidadPorVenta <= 0) return { ok: false, error: 'La cantidad debe ser mayor que 0.' };
  try {
    obtenerDb()
      .insert(kitsVentaItems)
      .values({ id: nuevoId(), kitId, productoId, cantidadPorVenta })
      .run();
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

export function actualizarItemKit(id: string, cantidadPorVenta: number): Resultado<void> {
  if (cantidadPorVenta <= 0) return { ok: false, error: 'La cantidad debe ser mayor que 0.' };
  try {
    obtenerDb().update(kitsVentaItems).set({ cantidadPorVenta }).where(eq(kitsVentaItems.id, id)).run();
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

export function eliminarItemKit(id: string): Resultado<void> {
  try {
    obtenerDb().delete(kitsVentaItems).where(eq(kitsVentaItems.id, id)).run();
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: mensajeError(e) };
  }
}

/** Registra una venta (ej. 85 pollos) y genera automáticamente las salidas de todos los items del kit. */
export function registrarVentaKit(kitId: string, cantidadVentas: number, fecha: Date, nota?: string): Resultado<{ itemsGenerados: number }> {
  if (cantidadVentas <= 0) return { ok: false, error: 'La cantidad de ventas debe ser mayor que 0.' };

  const kit = obtenerKitVenta(kitId);
  if (!kit) return { ok: false, error: 'Kit no encontrado.' };
  if (kit.items.length === 0) return { ok: false, error: 'El kit no tiene items configurados.' };

  // Validar stock suficiente para todos los items
  for (const item of kit.items) {
    const necesario = item.cantidadPorVenta * cantidadVentas;
    if (item.stockActual < necesario) {
      return { ok: false, error: `Stock insuficiente: ${item.productoNombre} (hay ${item.stockActual} ${item.productoUnidad}, necesita ${necesario}).` };
    }
  }

  return obtenerDb().transaction((tx: any) => {
    const f = formatearFechaGuardable(fecha);
    let itemsGenerados = 0;

    for (const item of kit.items) {
      const cantidad = item.cantidadPorVenta * cantidadVentas;
      // Obtener producto completo para calcular costo
      const prod = tx.select().from(productos).where(eq(productos.id, item.productoId)).get();
      if (!prod) continue;
      const costoReal = costoDeProducto(prod);
      const costoTotal = redondear(cantidad * costoReal, 2);
      const precioVentaSnap = prod.precioVenta;
      const valorTotal = precioVentaSnap != null ? redondear(cantidad * precioVentaSnap, 2) : null;
      const gananciaTotal = valorTotal != null ? redondear(valorTotal - costoTotal, 2) : null;

      tx.insert(movimientos)
        .values({
          id: nuevoId(),
          productoId: item.productoId,
          tipo: 'salida',
          cantidad,
          fecha: f,
          costoUnitarioSnapshot: costoReal,
          precioVentaSnapshot: precioVentaSnap,
          costoTotal,
          valorTotal,
          gananciaTotal,
          nota: `Venta kit "${kit.nombre}" × ${cantidadVentas} ${kit.unidadVenta}${nota ? ` — ${nota}` : ''}`,
          creadoEn: f,
        })
        .run();

      tx.update(productos)
        .set({ stockActual: prod.stockActual - cantidad, actualizadoEn: f })
        .where(eq(productos.id, item.productoId))
        .run();

      itemsGenerados++;
    }

    return { ok: true, data: { itemsGenerados } };
  });
}

// ---------------------------------------------------------------------------
// Copia de seguridad (Ajustes, plan §7)
// ---------------------------------------------------------------------------

/**
 * Exporta toda la base de datos como JSON legible (categorías, unidades,
 * ajustes, productos, movimientos, presupuestos y kits), listo para compartir con expo-sharing.
 */
export function exportarCopiaJson(): string {
  const db = obtenerDb();
  const payload = {
    app: 'Hot Patatas — Insumos',
    version: 1,
    generadoEn: new Date().toISOString(),
    categorias: db.select().from(categorias).all(),
    unidadesMedida: db.select().from(unidadesMedida).all(),
    ajustes: db.select().from(ajustes).all(),
    productos: db.select().from(productos).all(),
    movimientos: db.select().from(movimientos).all(),
    presupuestos: db.select().from(presupuestos).all(),
    kitsVenta: db.select().from(kitsVenta).all(),
    kitsVentaItems: db.select().from(kitsVentaItems).all(),
  };
  return JSON.stringify(payload, null, 2);
}

// ---------------------------------------------------------------------------
// Utilidades internas
// ---------------------------------------------------------------------------

function mensajeError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/UNIQUE constraint/i.test(msg) && msg.includes('categoria_id')) {
    return 'Ese código de barras ya está en uso por otro producto.';
  }
  if (/UNIQUE constraint/i.test(msg) && msg.includes('nombre')) {
    return 'Ya existe un elemento con ese nombre.';
  }
  return msg;
}
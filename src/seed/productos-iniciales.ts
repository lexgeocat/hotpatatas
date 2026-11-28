import { ajustes, categorias, movimientos, productos, unidadesMedida } from '@/db/schema';
import { formatearFechaGuardable } from '@/utils/fechas';
import { nuevoId } from '@/utils/id';
import type { DB } from '@/db/client';

/**
 * Catálogo inicial de 16 productos (plan §6).
 *
 * Supuestos acordados:
 *  - Antigrasa: precio de venta sin definir (null) → no genera ganancia
 *    en reportes hasta que se cargue.
 *  - Guantes: la caja trae 100 unidades individuales = 50 pares y se
 *    descuenta por par → modo `unidades` con conversión 1 par = 2 unidades.
 *  - Detergente y Antigrasa: bidón de 5 L porcionado en botellones de
 *    500 ml → modo `volumen` (5 / 0,5 = 10 botellones).
 */

export interface SemillaCategoria {
  nombre: string;
  color: string;
  icono: string;
}

export const CATEGORIAS_SEMILLA: SemillaCategoria[] = [
  { nombre: 'Para llevar', color: '#C4552D', icono: 'restaurant' },
  { nombre: 'Bolsas', color: '#8A5A44', icono: 'bag' },
  { nombre: 'Insumos de cocina', color: '#5B7C99', icono: 'cut' },
  { nombre: 'Limpieza', color: '#2E7D32', icono: 'water' },
  { nombre: 'Protección', color: '#B26A00', icono: 'shield' },
];

export const UNIDADES_SEMILLA = [
  'unidad',
  'par',
  'bolsa',
  'botellón 500 ml',
  'litro',
  'kg',
  'metro',
  'caja',
];

export const AJUSTES_SEMILLA: Record<string, string> = {
  nombreEstablecimiento: 'Hot Patatas',
  valorPollo: '28',
};

interface SemillaProducto {
  nombre: string;
  categoria: string;
  codigoBarras: string | null;
  unidadVenta: string;
  modoCalculo: 'unidades' | 'volumen';
  precioCompra: number;
  cantidadCompra: number | null;
  tamanoPorcion: number | null;
  rendimientoUnidades: number;
  conversionUnidad: number;
  precioVenta: number | null;
  stockInicial: number;
  stockMinimo: number;
  observaciones: string | null;
}

/**
 * Calcula las unidades de venta según el modo (igual que la lógica de la app).
 * Se usa solo para calcular el stockInicial en la semilla.
 */
function unidadesDeVentaSemilla(p: SemillaProducto): number {
  if (p.modoCalculo === 'volumen') {
    if (!(p.cantidadCompra && p.tamanoPorcion)) return 1;
    return p.cantidadCompra / p.tamanoPorcion;
  }
  if (!(p.rendimientoUnidades > 0)) return 1;
  const conv = p.conversionUnidad || 1;
  if (!(conv > 0)) return p.rendimientoUnidades;
  return p.rendimientoUnidades / conv;
}

export const PRODUCTOS_SEMILLA: SemillaProducto[] = [
  // Para llevar
  {
    nombre: 'Platos normales 26 cm',
    categoria: 'Para llevar',
    codigoBarras: null,
    unidadVenta: 'unidad',
    modoCalculo: 'unidades',
    precioCompra: 165,
    cantidadCompra: null,
    tamanoPorcion: null,
    rendimientoUnidades: 400,
    conversionUnidad: 1,
    precioVenta: 2.5,
    stockInicial: 400,
    stockMinimo: 100,
    observaciones: 'Caja 400 u - Proveedor Vajillas del Sur',
  },
  {
    nombre: 'Platos postre 21 cm',
    categoria: 'Para llevar',
    codigoBarras: null,
    unidadVenta: 'unidad',
    modoCalculo: 'unidades',
    precioCompra: 120,
    cantidadCompra: null,
    tamanoPorcion: null,
    rendimientoUnidades: 300,
    conversionUnidad: 1,
    precioVenta: 2,
    stockInicial: 300,
    stockMinimo: 80,
    observaciones: 'Caja 300 u',
  },
  {
    nombre: 'Vasos para salsa 60 ml',
    categoria: 'Para llevar',
    codigoBarras: null,
    unidadVenta: 'unidad',
    modoCalculo: 'unidades',
    precioCompra: 45,
    cantidadCompra: null,
    tamanoPorcion: null,
    rendimientoUnidades: 500,
    conversionUnidad: 1,
    precioVenta: 0.8,
    stockInicial: 500,
    stockMinimo: 100,
    observaciones: 'Caja 500 u - Vasos plástico para salsas',
  },
  {
    nombre: 'Cajas para combo pollo + papas',
    categoria: 'Para llevar',
    codigoBarras: null,
    unidadVenta: 'unidad',
    modoCalculo: 'unidades',
    precioCompra: 280,
    cantidadCompra: null,
    tamanoPorcion: null,
    rendimientoUnidades: 200,
    conversionUnidad: 1,
    precioVenta: 4,
    stockInicial: 200,
    stockMinimo: 50,
    observaciones: 'Caja 200 u - Cartón microcorrugado',
  },
  {
    nombre: 'Bolsas de papel para pollo',
    categoria: 'Para llevar',
    codigoBarras: null,
    unidadVenta: 'unidad',
    modoCalculo: 'unidades',
    precioCompra: 95,
    cantidadCompra: null,
    tamanoPorcion: null,
    rendimientoUnidades: 250,
    conversionUnidad: 1,
    precioVenta: 1.2,
    stockInicial: 250,
    stockMinimo: 60,
    observaciones: 'Paquete 250 u - Papel kraft resistente a grasa',
  },

  // Bolsas
  {
    nombre: 'Bolsas residuos 60 L negras',
    categoria: 'Bolsas',
    codigoBarras: null,
    unidadVenta: 'bolsa',
    modoCalculo: 'unidades',
    precioCompra: 220,
    cantidadCompra: null,
    tamanoPorcion: null,
    rendimientoUnidades: 100,
    conversionUnidad: 1,
    precioVenta: 3.5,
    stockInicial: 100,
    stockMinimo: 20,
    observaciones: 'Rollo 100 bolsas',
  },
  {
    nombre: 'Bolsas congelación 1 L con zip',
    categoria: 'Bolsas',
    codigoBarras: null,
    unidadVenta: 'bolsa',
    modoCalculo: 'unidades',
    precioCompra: 150,
    cantidadCompra: null,
    tamanoPorcion: null,
    rendimientoUnidades: 50,
    conversionUnidad: 1,
    precioVenta: 4,
    stockInicial: 50,
    stockMinimo: 15,
    observaciones: 'Caja 50 u',
  },

  // Insumos de cocina
  {
    nombre: 'Servilletas papel 33x33 cm',
    categoria: 'Insumos de cocina',
    codigoBarras: null,
    unidadVenta: 'unidad',
    modoCalculo: 'unidades',
    precioCompra: 85,
    cantidadCompra: null,
    tamanoPorcion: null,
    rendimientoUnidades: 500,
    conversionUnidad: 1,
    precioVenta: 0.5,
    stockInicial: 500,
    stockMinimo: 200,
    observaciones: 'Paquete 500 u',
  },
  {
    nombre: 'Papel film alimentario 30 cm x 300 m',
    categoria: 'Insumos de cocina',
    codigoBarras: null,
    unidadVenta: 'unidad',
    modoCalculo: 'unidades',
    precioCompra: 45,
    cantidadCompra: null,
    tamanoPorcion: null,
    rendimientoUnidades: 1,
    conversionUnidad: 1,
    precioVenta: 1.2,
    stockInicial: 10,
    stockMinimo: 3,
    observaciones: 'Rollo individual',
  },
  {
    nombre: 'Papel aluminio 30 cm x 100 m',
    categoria: 'Insumos de cocina',
    codigoBarras: null,
    unidadVenta: 'unidad',
    modoCalculo: 'unidades',
    precioCompra: 55,
    cantidadCompra: null,
    tamanoPorcion: null,
    rendimientoUnidades: 1,
    conversionUnidad: 1,
    precioVenta: 1.5,
    stockInicial: 10,
    stockMinimo: 3,
    observaciones: 'Rollo individual',
  },

  // Limpieza
  {
    nombre: 'Detergente lavavajillas concentrado',
    categoria: 'Limpieza',
    codigoBarras: null,
    unidadVenta: 'botellón 500 ml',
    modoCalculo: 'volumen',
    precioCompra: 135,
    cantidadCompra: 10,
    tamanoPorcion: 0.5,
    rendimientoUnidades: 1,
    conversionUnidad: 1,
    precioVenta: 15,
    stockInicial: 10,
    stockMinimo: 3,
    observaciones: 'Bidón 10 L → 20 botellones 500 ml. Costo/u = 6.75',
  },
  {
    nombre: 'Antigrasa industrial 5 L',
    categoria: 'Limpieza',
    codigoBarras: null,
    unidadVenta: 'botellón 500 ml',
    modoCalculo: 'volumen',
    precioCompra: 150,
    cantidadCompra: 5,
    tamanoPorcion: 0.5,
    rendimientoUnidades: 1,
    conversionUnidad: 1,
    precioVenta: null,
    stockInicial: 10,
    stockMinimo: 2,
    observaciones: 'Bidón 5 L → 10 botellones 500 ml. Precio venta a definir',
  },
  {
    nombre: 'Desinfectante superficies 1 L',
    categoria: 'Limpieza',
    codigoBarras: null,
    unidadVenta: 'unidad',
    modoCalculo: 'unidades',
    precioCompra: 42,
    cantidadCompra: null,
    tamanoPorcion: null,
    rendimientoUnidades: 1,
    conversionUnidad: 1,
    precioVenta: 1.8,
    stockInicial: 20,
    stockMinimo: 5,
    observaciones: 'Botella 1 L listo para usar',
  },

  // Protección
  {
    nombre: 'Guantes nitrilo talla M (caja 100 u)',
    categoria: 'Protección',
    codigoBarras: null,
    unidadVenta: 'par',
    modoCalculo: 'unidades',
    precioCompra: 48,
    cantidadCompra: null,
    tamanoPorcion: null,
    rendimientoUnidades: 100,
    conversionUnidad: 2,
    precioVenta: 2,
    stockInicial: 50,
    stockMinimo: 10,
    observaciones: '100 guantes = 50 pares. Costo/par = 0.96. Venta/par = 2.00',
  },
  {
    nombre: 'Guantes vinilo talla L (caja 100 u)',
    categoria: 'Protección',
    codigoBarras: null,
    unidadVenta: 'par',
    modoCalculo: 'unidades',
    precioCompra: 38,
    cantidadCompra: null,
    tamanoPorcion: null,
    rendimientoUnidades: 100,
    conversionUnidad: 2,
    precioVenta: 1.5,
    stockInicial: 50,
    stockMinimo: 10,
    observaciones: '100 guantes = 50 pares',
  },
  {
    nombre: 'Delantales PVC talla única',
    categoria: 'Protección',
    codigoBarras: null,
    unidadVenta: 'unidad',
    modoCalculo: 'unidades',
    precioCompra: 120,
    cantidadCompra: null,
    tamanoPorcion: null,
    rendimientoUnidades: 10,
    conversionUnidad: 1,
    precioVenta: 15,
    stockInicial: 10,
    stockMinimo: 3,
    observaciones: 'Pack 10 unidades',
  },
];

/**
 * Carga la semilla completa en la base de datos.
 * Recibe la instancia de DB ya inicializada (para evitar ciclo de imports).
 */
export function cargarSemilla(db: DB): void {
  const ahora = formatearFechaGuardable(new Date());
  const idPorProducto = new Map<string, string>();

  db.transaction((tx: any) => {
    const idCategoria: Record<string, string> = {};
    for (const c of CATEGORIAS_SEMILLA) {
      const id = nuevoId();
      idCategoria[c.nombre] = id;
      tx.insert(categorias)
        .values({ id, nombre: c.nombre, color: c.color, icono: c.icono })
        .run();
    }

    for (const unidad of UNIDADES_SEMILLA) {
      tx.insert(unidadesMedida).values({ id: nuevoId(), nombre: unidad }).run();
    }

    for (const [clave, valor] of Object.entries(AJUSTES_SEMILLA)) {
      tx.insert(ajustes).values({ clave, valor }).run();
    }

    for (const p of PRODUCTOS_SEMILLA) {
      const unidades = unidadesDeVentaSemilla(p);
      const id = nuevoId();
      idPorProducto.set(p.nombre, id);
      const catId = idCategoria[p.categoria];
      const costoUnit = p.modoCalculo === 'volumen'
        ? p.precioCompra / ((p.cantidadCompra ?? 0) / (p.tamanoPorcion ?? 1))
        : p.precioCompra / (p.rendimientoUnidades / (p.conversionUnidad || 1));
      const redondear4 = (n: number) => Math.round((n + Number.EPSILON) * 10000) / 10000;

      tx.insert(productos)
        .values({
          id,
          nombre: p.nombre,
          categoriaId: catId,
          codigoBarras: p.codigoBarras,
          unidadVenta: p.unidadVenta,
          modoCalculo: p.modoCalculo,
          precioCompra: redondear4(p.precioCompra),
          cantidadCompra: p.cantidadCompra,
          tamanoPorcion: p.tamanoPorcion,
          rendimientoUnidades: redondear4(p.rendimientoUnidades),
          conversionUnidad: redondear4(p.conversionUnidad) || 1,
          stockActual: unidades,
          stockMinimo: p.stockMinimo,
          precioVenta: p.precioVenta != null ? redondear4(p.precioVenta) : null,
          observaciones: p.observaciones,
          activo: true,
          creadoEn: ahora,
          actualizadoEn: ahora,
        })
        .run();

      // Movimiento de entrada inicial (histórico coherente)
      tx.insert(movimientos)
        .values({
          id: nuevoId(),
          productoId: id,
          tipo: 'entrada',
          cantidad: unidades,
          fecha: ahora,
          costoUnitarioSnapshot: redondear4(costoUnit),
          precioVentaSnapshot: p.precioVenta != null ? redondear4(p.precioVenta) : null,
          costoTotal: redondear4(unidades * costoUnit),
          valorTotal: p.precioVenta != null ? redondear4(unidades * p.precioVenta) : null,
          gananciaTotal: p.precioVenta != null ? redondear4(unidades * (p.precioVenta - costoUnit)) : null,
          nota: 'Stock inicial',
          creadoEn: ahora,
        })
        .run();
    }
  });
}
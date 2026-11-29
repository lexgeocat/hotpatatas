import { fechaLocalDe, listarFechas, sumarDias } from './periodos'

const n = (valor) => Number(valor ?? 0)
const suma = (filas, f) => filas.reduce((acc, fila) => acc + n(f(fila)), 0)
const fechaDe = (fila) => String(fila.fecha).slice(0, 10)

/** Filtra los datos cargados a un rango [desde, hasta] (ambos incluidos). */
export function filtrarRango(datos, { desde, hasta }) {
  const en = (f) => f >= desde && f <= hasta
  return {
    ventas: (datos?.ventas ?? []).filter((v) => en(fechaDe(v))),
    compras: (datos?.compras ?? []).filter((c) => en(fechaDe(c))),
    fondos: (datos?.fondos ?? []).filter((f) => en(fechaDe(f))),
    ajustes: (datos?.ajustes ?? []).filter((a) => en(fechaLocalDe(a.fecha))),
  }
}

/** Totales de un período a partir de las filas ya filtradas. */
export function resumirPeriodo({ ventas = [], compras = [], fondos = [], ajustes = [] }) {
  const vendido = suma(ventas, (v) => v.total_vendido)
  const platos = suma(ventas, (v) => v.platos_vendidos)
  const reserva = suma(ventas, (v) => v.reserva)
  const costo = suma(ventas, (v) => v.costo_real)

  // Merma: ajustes que BAJARON el stock (conteo físico menor al del sistema).
  const bajas = ajustes.filter((a) => n(a.cantidad) < 0)
  const mermaUnidades = suma(bajas, (a) => -n(a.cantidad))
  const mermaValor = suma(bajas, (a) => -n(a.cantidad) * n(a.insumos?.costo_unitario))

  return {
    vendido,
    platos,
    reserva,
    costo,
    diferencia: reserva - costo,
    compras: suma(compras, (c) => c.costo_total),
    fondos: suma(fondos, (f) => f.monto),
    cierres: ventas.length,
    ticketPlato: platos > 0 ? vendido / platos : null,
    ajustes: ajustes.length,
    mermaUnidades,
    mermaValor,
  }
}

/** Días del rango (hasta ayer) en los que no se registró cierre. */
export function diasSinCierre(ventas, desde, hasta, hoy) {
  const limite = hasta < hoy ? hasta : sumarDias(hoy, -1)
  if (limite < desde) return []
  const conCierre = new Set(ventas.map(fechaDe))
  return listarFechas(desde, limite).filter((f) => !conCierre.has(f))
}

/** Compras agrupadas por insumo, de mayor a menor gasto. */
export function agruparComprasPorInsumo(compras) {
  const mapa = new Map()
  for (const c of compras) {
    const clave = c.insumo_id ?? c.insumos?.nombre ?? '?'
    const actual = mapa.get(clave) ?? {
      id: c.insumo_id,
      nombre: c.insumos?.nombre ?? `Insumo #${c.insumo_id}`,
      unidad: c.insumos?.unidad ?? 'unidad',
      unidades: 0,
      total: 0,
      compras: 0,
    }
    actual.unidades += n(c.unidades)
    actual.total += n(c.costo_total)
    actual.compras += 1
    mapa.set(clave, actual)
  }
  return [...mapa.values()]
    .map((g) => ({ ...g, costoPromedio: g.unidades > 0 ? g.total / g.unidades : 0 }))
    .sort((a, b) => b.total - a.total)
}

/**
 * Compras cuyo precio por unidad es más de `umbral` (30 %) MAYOR que el de las demás compras
 * del mismo insumo (o, si es la única, que el costo promedio actual). Es una señal para revisar,
 * no un error: puede ser un aumento real de precio o un dedazo. Las bajas de precio no se
 * marcan (con pocas compras, la más barata siempre parecería "anormal" frente a la cara).
 */
export function comprasInusuales(compras, umbral = 0.3) {
  const porInsumo = new Map()
  for (const c of compras) {
    const lista = porInsumo.get(c.insumo_id) ?? []
    lista.push(c)
    porInsumo.set(c.insumo_id, lista)
  }

  const marcadas = []
  for (const lista of porInsumo.values()) {
    const totalU = suma(lista, (c) => c.unidades)
    const totalC = suma(lista, (c) => c.costo_total)
    for (const c of lista) {
      const unidades = n(c.unidades)
      if (unidades <= 0) continue
      const precio = n(c.costo_total) / unidades
      const restoU = totalU - unidades
      const base =
        lista.length > 1 && restoU > 0 ? (totalC - n(c.costo_total)) / restoU : n(c.insumos?.costo_unitario)
      if (!(base > 0)) continue
      const desviacion = precio / base - 1
      if (desviacion > umbral) marcadas.push({ ...c, precio, base, desviacion })
    }
  }
  return marcadas.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
}

/** Serie diaria para el gráfico de barras (incluye días sin cierre). */
export function ventasPorDia(ventas, desde, hasta) {
  const porFecha = new Map(ventas.map((v) => [fechaDe(v), v]))
  return listarFechas(desde, hasta).map((fecha) => {
    const v = porFecha.get(fecha)
    return {
      fecha,
      hayCierre: Boolean(v),
      vendido: n(v?.total_vendido),
      platos: n(v?.platos_vendidos),
    }
  })
}

/**
 * Cuántos días de operación alcanza el stock de platos, según el ritmo real de los
 * últimos `ventana` días (promedio por día CON cierre, para no castigar los días cerrados).
 */
export function coberturaPlatos({ stock, ventas, hoy, ventana = 14, diasMinimo = 3 }) {
  const desde = sumarDias(hoy, -(ventana - 1))
  const recientes = ventas.filter((v) => {
    const f = fechaDe(v)
    return f >= desde && f <= hoy && n(v.platos_vendidos) > 0
  })
  if (recientes.length === 0) return null

  const promedioDiario = suma(recientes, (v) => v.platos_vendidos) / recientes.length
  const existencias = n(stock)
  return {
    promedioDiario,
    diasRestantes: existencias > 0 ? existencias / promedioDiario : 0,
    minimoSugerido: Math.ceil(promedioDiario * diasMinimo),
    diasConDatos: recientes.length,
  }
}

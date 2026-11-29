import Dexie from 'dexie'

export const dbLocal = new Dexie('foxpatata')

// v1: cola de registros creados sin internet (se sincronizan al volver online)
dbLocal.version(1).stores({
  pendientes: '++id, tipo, creado',
})

// v2: caché local de insumos para poder consultar el inventario offline
dbLocal.version(2).stores({
  pendientes: '++id, tipo, creado',
  cache: 'clave',
})

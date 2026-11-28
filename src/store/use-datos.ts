import { create } from 'zustand';

/**
 * Estado global mínimo (plan §3: Zustand, ligero).
 * - `dbLista`: la base de datos está inicializada (ya se puede renderizar).
 * - `version`: contador que sube tras cada cambio de datos; las pantallas
 *   se re-sincronizan escuchando este valor.
 * - `modoDueno`: modo solo lectura para el dueño (oculta botones de registro).
 */
interface EstadoDatos {
  dbLista: boolean;
  marcarDbLista: () => void;
  version: number;
  notificarCambio: () => void;
  modoDueno: boolean;
  activarModoDueno: () => void;
  desactivarModoDueno: () => void;
}

export const useDatos = create<EstadoDatos>((set) => ({
  dbLista: false,
  marcarDbLista: () => set({ dbLista: true }),
  version: 0,
  notificarCambio: () => set((estado) => ({ version: estado.version + 1 })),
  modoDueno: false,
  activarModoDueno: () => set({ modoDueno: true }),
  desactivarModoDueno: () => set({ modoDueno: false }),
}));

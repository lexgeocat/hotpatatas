/**
 * Generador de identificadores locales (UUID v4).
 * La app es offline-first: no depende de ningún servicio de ids.
 */
export function nuevoId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
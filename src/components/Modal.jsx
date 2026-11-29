import { useEffect, useId, useRef } from 'react'
import Icono from './Iconos'

const FOCALIZABLES =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

export default function Modal({ abierto, titulo, onCerrar, children }) {
  const idTitulo = useId()
  const dialogoRef = useRef(null)
  const cerrarRef = useRef(onCerrar)

  // onCerrar suele ser una función en línea: se guarda en un ref para no
  // reinstalar listeners (ni resetear el scroll del body) en cada render.
  useEffect(() => {
    cerrarRef.current = onCerrar
  })

  useEffect(() => {
    if (!abierto) return

    const elementoPrevio = document.activeElement
    const overflowPrevio = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogoRef.current?.focus()

    const alPresionar = (e) => {
      if (e.key === 'Escape') {
        cerrarRef.current?.()
        return
      }
      if (e.key !== 'Tab' || !dialogoRef.current) return

      // Mantiene el foco dentro del diálogo
      const elementos = [...dialogoRef.current.querySelectorAll(FOCALIZABLES)]
      if (elementos.length === 0) {
        e.preventDefault()
        return
      }
      const primero = elementos[0]
      const ultimo = elementos[elementos.length - 1]
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault()
        ultimo.focus()
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault()
        primero.focus()
      }
    }

    document.addEventListener('keydown', alPresionar)
    return () => {
      document.removeEventListener('keydown', alPresionar)
      document.body.style.overflow = overflowPrevio
      elementoPrevio?.focus?.()
    }
  }, [abierto])

  if (!abierto) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) cerrarRef.current?.()
      }}
      role="presentation"
    >
      <div
        ref={dialogoRef}
        tabIndex={-1}
        className="pb-safe max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl outline-none sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={idTitulo} className="text-lg font-bold text-slate-900">
            {titulo}
          </h2>
          <button
            type="button"
            onClick={onCerrar}
            className="rounded-full bg-slate-100 p-2 text-slate-500"
            aria-label="Cerrar"
          >
            <Icono nombre="cerrar" className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

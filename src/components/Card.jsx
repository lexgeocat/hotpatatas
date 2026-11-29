export default function Card({ titulo, accion, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      {(titulo || accion) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {titulo && <h2 className="text-base font-semibold text-slate-800">{titulo}</h2>}
          {accion}
        </div>
      )}
      {children}
    </section>
  )
}

const TONOS = {
  brand: 'bg-brand-100 text-brand-700',
  verde: 'bg-emerald-100 text-emerald-700',
  azul: 'bg-sky-100 text-sky-700',
  rojo: 'bg-red-100 text-red-700',
  gris: 'bg-slate-100 text-slate-600',
}

export function StatCard({ etiqueta, valor, detalle, icono, tono = 'brand' }) {
  return (
    <div className="card flex items-start gap-3">
      {icono && (
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${TONOS[tono]}`}
        >
          {icono}
        </span>
      )}
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{etiqueta}</p>
        <p className="mt-0.5 truncate text-xl font-bold text-slate-900">{valor}</p>
        {detalle && <p className="mt-0.5 text-xs text-slate-500">{detalle}</p>}
      </div>
    </div>
  )
}

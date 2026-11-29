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
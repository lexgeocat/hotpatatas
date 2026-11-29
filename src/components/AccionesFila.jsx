import Icono from './Iconos'

export default function AccionesFila({ etiqueta, onEditar, onBorrar }) {
    return (
        <div className="flex shrink-0 gap-1.5">
            <button
                type="button"
                onClick={onEditar}
                className="rounded-xl bg-slate-100 p-2 text-slate-600"
                aria-label={`Editar ${etiqueta}`}
            >
                <Icono nombre="editar" className="h-4 w-4" />
            </button>
            <button
                type="button"
                onClick={onBorrar}
                className="rounded-xl bg-red-50 p-2 text-red-500"
                aria-label={`Borrar ${etiqueta}`}
            >
                <Icono nombre="basura" className="h-4 w-4" />
            </button>
        </div>
    )
}
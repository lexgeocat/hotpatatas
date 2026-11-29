import Icono from './Iconos'

/** Mensaje de resultado de una acción: { ok: boolean, texto: string }. */
export default function Aviso({ aviso }) {
    if (!aviso) return null
    return (
        <p
            role="status"
            className={`flex items-start gap-2 rounded-xl px-3 py-2 text-sm ${aviso.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                }`}
        >
            <Icono nombre={aviso.ok ? 'check' : 'alerta'} className="mt-0.5 h-4 w-4 shrink-0" />
            {aviso.texto}
        </p>
    )
}
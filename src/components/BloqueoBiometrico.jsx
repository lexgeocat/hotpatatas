import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react'
import { useAuth } from '../context/AuthContext'
import { useOffline } from '../context/OfflineContext'
import {
    biometriaActiva,
    estaDesbloqueado,
    marcarDesbloqueado,
    verificarBiometria,
} from '../lib/biometria'
import Icono from './Iconos'

const RELOCK_MS = 30_000 // se vuelve a bloquear tras 30 s en segundo plano

const BloqueoContext = createContext({ bloquear: () => { } })

/** Permite a cualquier pantalla bloquear la app (sin cerrar la sesión). */
export const useBloqueo = () => useContext(BloqueoContext)

export default function BloqueoBiometrico({ children }) {
    const { usuario, cerrarSesion } = useAuth()
    const { pendientes } = useOffline()
    const userId = usuario?.id

    // auto: ¿pedir la huella sola? Sí al abrir la app; no cuando el usuario toca "Salir".
    const [bloqueo, setBloqueo] = useState(() => ({
        activo: biometriaActiva(userId) && !estaDesbloqueado(),
        auto: true,
    }))
    const [verificando, setVerificando] = useState(false)
    const [mensaje, setMensaje] = useState(null)
    const oculta = useRef(null)
    const enCurso = useRef(false)

    const desbloquear = useCallback(async () => {
        if (enCurso.current) return
        enCurso.current = true
        setVerificando(true)
        setMensaje(null)
        try {
            const ok = await verificarBiometria(userId)
            if (ok) {
                marcarDesbloqueado()
                setBloqueo({ activo: false, auto: true })
            } else {
                setMensaje('No se pudo verificar tu huella o rostro. Inténtalo de nuevo.')
            }
        } finally {
            enCurso.current = false
            setVerificando(false)
        }
    }, [userId])

    const bloquear = useCallback(() => {
        if (biometriaActiva(userId)) {
            setMensaje(null)
            setBloqueo({ activo: true, auto: false })
        }
    }, [userId])

    // Al abrir la app (o volver tras un rato) pide la huella automáticamente.
    useEffect(() => {
        if (bloqueo.activo && bloqueo.auto) desbloquear()
    }, [bloqueo, desbloquear])

    // Bloqueo automático al volver de segundo plano.
    useEffect(() => {
        const alCambiar = () => {
            if (document.visibilityState === 'hidden') {
                oculta.current = Date.now()
                return
            }
            const fuera = oculta.current ? Date.now() - oculta.current : 0
            oculta.current = null
            if (fuera > RELOCK_MS && biometriaActiva(userId)) {
                setBloqueo((previo) => (previo.activo ? previo : { activo: true, auto: true }))
            }
        }
        document.addEventListener('visibilitychange', alCambiar)
        return () => document.removeEventListener('visibilitychange', alCambiar)
    }, [userId])

    async function usarContrasena() {
        if (pendientes > 0) {
            const ok = window.confirm(
                `Tienes ${pendientes} registro(s) sin enviar. Si cierras sesión ahora se enviarán con la próxima cuenta que inicie sesión en este celular. ¿Continuar?`
            )
            if (!ok) return
        }
        await cerrarSesion() // sesión cerrada: RutaProtegida lleva al login
    }

    const valor = useMemo(() => ({ bloquear }), [bloquear])

    return (
        <BloqueoContext.Provider value={valor}>
            {children}
            {bloqueo.activo && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Foxpatata bloqueada"
                    className="pt-safe pb-safe fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-gradient-to-b from-brand-100 via-brand-50 to-white px-6 text-center"
                >
                    <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-brand-500 text-4xl shadow-lg shadow-brand-200">
                        🍗
                    </span>
                    <div>
                        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Foxpatata</h1>
                        <p className="mt-1 text-sm text-slate-600">Usa tu huella o rostro para entrar.</p>
                    </div>

                    {mensaje && (
                        <p className="flex max-w-xs items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                            <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0" />
                            {mensaje}
                        </p>
                    )}

                    <div className="flex w-full max-w-xs flex-col gap-2">
                        <button
                            type="button"
                            className="btn-primary py-4"
                            onClick={desbloquear}
                            disabled={verificando}
                        >
                            <Icono nombre="huella" className="h-6 w-6" />
                            {verificando ? 'Verificando…' : 'Entrar con huella'}
                        </button>
                        <button type="button" className="btn-secondary" onClick={usarContrasena}>
                            Usar correo y contraseña
                        </button>
                    </div>
                </div>
            )}
        </BloqueoContext.Provider>
    )
}
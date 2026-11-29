import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { biometriaActiva, verificarBiometria } from '../lib/biometria'
import Icono from './Iconos'

const RELOCK_MS = 60_000 // se vuelve a bloquear tras 1 min en segundo plano

export default function BloqueoBiometrico({ children }) {
    const { usuario, cerrarSesion } = useAuth()
    const userId = usuario?.id
    const [bloqueado, setBloqueado] = useState(() => biometriaActiva(userId))
    const [verificando, setVerificando] = useState(false)
    const oculta = useRef(null)

    const desbloquear = useCallback(async () => {
        if (verificando) return
        setVerificando(true)
        const ok = await verificarBiometria(userId)
        setVerificando(false)
        if (ok) setBloqueado(false)
    }, [userId, verificando])

    // Intenta desbloquear solo al abrir (en algunos celulares exige tocar el botón).
    useEffect(() => {
        if (bloqueado) desbloquear()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [bloqueado])

    useEffect(() => {
        const alCambiar = () => {
            if (document.visibilityState === 'hidden') {
                oculta.current = Date.now()
            } else if (
                oculta.current &&
                Date.now() - oculta.current > RELOCK_MS &&
                biometriaActiva(userId)
            ) {
                setBloqueado(true)
            }
        }
        document.addEventListener('visibilitychange', alCambiar)
        return () => document.removeEventListener('visibilitychange', alCambiar)
    }, [userId])

    return (
        <>
            {children}
            {bloqueado && (
                <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-brand-50 px-6 text-center">
                    <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-brand-500 text-4xl shadow-lg">
                        🍗
                    </span>
                    <div>
                        <h1 className="text-xl font-bold text-slate-900">Foxpatata bloqueada</h1>
                        <p className="mt-1 text-sm text-slate-500">Usa tu huella o rostro para entrar.</p>
                    </div>
                    <div className="flex w-full max-w-xs flex-col gap-2">
                        <button type="button" className="btn-primary" onClick={desbloquear} disabled={verificando}>
                            <Icono nombre="huella" className="h-5 w-5" />
                            {verificando ? 'Verificando…' : 'Desbloquear'}
                        </button>
                        <button type="button" className="btn-secondary" onClick={cerrarSesion}>
                            Cerrar sesión
                        </button>
                    </div>
                </div>
            )}
        </>
    )
}
const CLAVE = 'foxpatata:biometria'

const aBase64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const deBase64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
const reto = () => crypto.getRandomValues(new Uint8Array(32))

// Vive solo en memoria: al cerrar y reabrir la app vuelve a false (pide huella).
let desbloqueado = false
export const marcarDesbloqueado = () => {
    desbloqueado = true
}
export const estaDesbloqueado = () => desbloqueado

function leer() {
    try {
        return JSON.parse(localStorage.getItem(CLAVE) ?? 'null')
    } catch {
        return null
    }
}

function escribir(datos) {
    try {
        localStorage.setItem(CLAVE, JSON.stringify(datos))
    } catch {
        /* almacenamiento no disponible */
    }
}

export async function biometriaDisponible() {
    try {
        if (!window.PublicKeyCredential) return false
        return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
    } catch {
        return false
    }
}

export function biometriaActiva(userId) {
    const guardado = leer()
    return Boolean(userId && guardado && guardado.userId === userId)
}

/** Datos guardados al tocar "Salir" con huella activa (permite entrar desde el login). */
export function sesionGuardada() {
    const guardado = leer()
    return guardado?.refreshToken ? guardado : null
}

export function guardarRefreshToken(token) {
    const guardado = leer()
    if (guardado && token) escribir({ ...guardado, refreshToken: token })
}

export function borrarRefreshToken() {
    const guardado = leer()
    if (!guardado) return
    const { refreshToken: _omitido, ...resto } = guardado
    escribir(resto)
}

export function desactivarBiometria() {
    try {
        localStorage.removeItem(CLAVE)
    } catch {
        /* almacenamiento no disponible */
    }
}

export async function activarBiometria({ userId, nombre }) {
    const credencial = await navigator.credentials.create({
        publicKey: {
            challenge: reto(),
            rp: { name: 'Foxpatata' },
            user: { id: new TextEncoder().encode(userId), name: nombre, displayName: nombre },
            pubKeyCredParams: [
                { type: 'public-key', alg: -7 },
                { type: 'public-key', alg: -257 },
            ],
            authenticatorSelection: {
                authenticatorAttachment: 'platform',
                userVerification: 'required',
                residentKey: 'discouraged',
            },
            timeout: 60000,
        },
    })
    escribir({ userId, id: aBase64(credencial.rawId) })
}

/** Pide huella/rostro. Sin userId (desde el login) usa la credencial guardada. */
export async function verificarBiometria(userId) {
    const guardado = leer()
    if (!guardado || (userId && guardado.userId !== userId)) return false
    try {
        await navigator.credentials.get({
            publicKey: {
                challenge: reto(),
                allowCredentials: [
                    { type: 'public-key', id: deBase64(guardado.id), transports: ['internal'] },
                ],
                userVerification: 'required',
                timeout: 60000,
            },
        })
        return true
    } catch {
        return false
    }
}
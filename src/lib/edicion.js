import { supabase } from './supabase'
import { mensajeError } from './errores'

function exigirConexion() {
    if (!supabase) throw new Error('Supabase no está configurado')
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Necesitas internet para editar o borrar registros.')
    }
}

// RLS no devuelve error cuando no aplica: 0 filas afectadas = el registro ya no existe.
async function modificarFila(consulta, porDefecto) {
    const { data, error, status } = await consulta
    if (error) {
        error.status = status
        throw new Error(mensajeError(error, porDefecto))
    }
    if (!data?.length) throw new Error('El registro ya no existe. Actualiza la pantalla.')
}

export async function editarCompra(id, { fecha, insumoId, unidades, costoTotal }) {
    exigirConexion()
    await modificarFila(
        supabase
            .from('compras')
            .update({ fecha, insumo_id: Number(insumoId), unidades, costo_total: costoTotal })
            .eq('id', id)
            .select('id'),
        'No se pudo editar la compra.'
    )
}

export async function borrarCompra(id) {
    exigirConexion()
    await modificarFila(
        supabase.from('compras').delete().eq('id', id).select('id'),
        'No se pudo borrar la compra.'
    )
}

export async function editarFondo(id, { fecha, monto, nota }) {
    exigirConexion()
    await modificarFila(
        supabase.from('fondos').update({ fecha, monto, nota }).eq('id', id).select('id'),
        'No se pudo editar el fondo.'
    )
}

export async function borrarFondo(id) {
    exigirConexion()
    await modificarFila(
        supabase.from('fondos').delete().eq('id', id).select('id'),
        'No se pudo borrar el fondo.'
    )
}

export async function borrarCierre(fecha) {
    exigirConexion()
    const { error, status } = await supabase.rpc('eliminar_cierre', { p_fecha: fecha })
    if (error) {
        error.status = status
        throw new Error(mensajeError(error, 'No se pudo borrar el cierre.'))
    }
}
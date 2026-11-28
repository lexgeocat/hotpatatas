import { View, Alert } from 'react-native';
import { Button, Card, Text } from 'react-native-paper';
import { Link, router, useLocalSearchParams } from 'expo-router';

import { BotonAtras, Pantalla } from '@/components/pantalla';
import { FormProducto } from '@/components/form-producto';
import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt } from '@/constants/estilos';
import { formatearBs, formatearCosto, formatearNumero, formatearPct } from '@/utils/calculos';
import { fechaRelativa } from '@/utils/fechas';
import {
  obtenerProducto,
  setActivoProducto,
  borrarProducto,
  listarCategorias,
  listarUnidadesMedida,
  listarMovimientos,
} from '@/db/consultas';
import { useDatos } from '@/store/use-datos';

export default function ProductoDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const notificarCambio = useDatos((s) => s.notificarCambio);
  const modoDueno = useDatos((s) => s.modoDueno);
  useDatos((s) => s.version);

  const producto = id ? obtenerProducto(id) : null;
  const categorias = listarCategorias();
  const unidades = listarUnidadesMedida();
  const movimientos = id ? listarMovimientos({ productoId: id, limite: 20 }) : [];

  if (!producto) {
    return (
      <Pantalla titulo="Producto" accion={<BotonAtras onPress={() => router.back()} />}>
        <Text style={txt.secundario()}>No se encontró el producto.</Text>
      </Pantalla>
    );
  }

  const toggleActivo = () => {
    if (modoDueno) return Alert.alert('Modo dueño', 'Solo lectura. Desactivá el modo dueño en Ajustes.');
    const nuevo = !producto.activo;
    Alert.alert(
      nuevo ? 'Activar producto' : 'Desactivar producto',
      nuevo
        ? 'Volverá a aparecer en el inventario.'
        : 'Se ocultará y no permitirá movimientos.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: nuevo ? 'Activar' : 'Desactivar', onPress: () => {
          setActivoProducto(producto.id, nuevo);
          notificarCambio();
        }},
      ],
    );
  };

  const borrar = () => {
    if (modoDueno) return Alert.alert('Modo dueño', 'Solo lectura. Desactivá el modo dueño en Ajustes.');
    Alert.alert(
      'Eliminar producto',
      `¿Borrar "${producto.nombre}" y su historial? No se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: () => {
          borrarProducto(producto.id);
          notificarCambio();
          router.back();
        }},
      ],
    );
  };

  const defaultValues = {
    nombre: producto.nombre,
    categoriaId: producto.categoriaId,
    codigoBarras: producto.codigoBarras ?? '',
    unidadVenta: producto.unidadVenta,
    modoCalculo: producto.modoCalculo,
    precioCompra: String(producto.precioCompra),
    rendimientoUnidades: String(producto.rendimientoUnidades),
    conversionUnidad: String(producto.conversionUnidad),
    cantidadCompra: producto.cantidadCompra != null ? String(producto.cantidadCompra) : '',
    tamanoPorcion: producto.tamanoPorcion != null ? String(producto.tamanoPorcion) : '',
    precioVenta: producto.precioVenta != null ? String(producto.precioVenta) : '',
    stockMinimo: String(producto.stockMinimo),
    observaciones: producto.observaciones ?? '',
  };

  return (
    <Pantalla titulo={producto.nombre} accion={<BotonAtras onPress={() => router.back()} />}>
      {/* Resumen */}
      <View style={{ flexDirection: 'row', gap: Esp.sm, marginBottom: Esp.md }}>
        <Resumen etiqueta="Stock" valor={formatearNumero(producto.stockActual)} color={producto.stockBajo ? Paleta.rojo : Paleta.tinta} />
        <Resumen etiqueta="Costo/u" valor={formatearCosto(producto.costoUnit)} />
        <Resumen
          etiqueta="Venta/u"
          valor={producto.precioVenta != null ? formatearBs(producto.precioVenta) : '—'}
        />
      </View>

      <View style={estilos.filaEntre}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.sm, flex: 1 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: producto.categoriaColor }} />
          <Text style={txt.secundario()} numberOfLines={1}>
            {producto.categoriaNombre} · {producto.unidadVenta}
          </Text>
        </View>
        <Button
          mode={producto.activo ? 'outlined' : 'contained'}
          onPress={toggleActivo}
          icon={producto.activo ? 'eye-off' : 'eye'}
          contentStyle={{ borderRadius: Radio.md }}>
          {producto.activo ? 'Activo' : 'Inactivo'}
        </Button>
      </View>

      {producto.gananciaUnit != null && (
        <View style={[estilos.tarjetaPlana, { backgroundColor: Paleta.verdeSuave, marginTop: Esp.md }]}>
          <Text style={[txt.etiqueta(), { color: Paleta.verde }]}>Ganancia por unidad</Text>
          <Text style={[txt.kpi(), { color: Paleta.verde }]}>
            {formatearBs(producto.gananciaUnit)} · {formatearPct(producto.margen)}
          </Text>
        </View>
      )}

      {modoDueno ? (
        <View style={{ marginTop: Esp.lg, padding: Esp.lg, alignItems: 'center', backgroundColor: Paleta.terracotaSuave, borderRadius: Radio.lg }}>
          <Text style={{ ...txt.cuerpo(), color: Paleta.tintaSecundaria }}>🔒 Modo dueño activo</Text>
          <Text style={{ ...txt.secundario(), marginTop: Esp.xs, textAlign: 'center' }}>
            Desactivá el modo dueño en Ajustes para editar o eliminar.
          </Text>
        </View>
      ) : (
        <>
          {/* Formulario de edición */}
          <View style={{ marginTop: Esp.lg }}>
            <Text style={[txt.seccion(), { marginBottom: Esp.md }]}>Editar datos</Text>
            <FormProducto
              inicial={{ id: producto.id }}
              defaultValues={defaultValues}
              categorias={categorias}
              unidades={unidades}
            />
          </View>

          {/* Historial */}
          <View style={{ marginTop: Esp.xl }}>
            <View style={estilos.filaEntre}>
              <Text style={txt.seccion()}>Últimos movimientos</Text>
              <Link href={`/movimientos?producto=${producto.id}`} asChild>
                <Text style={{ color: Paleta.terracota, fontWeight: '600', fontSize: 13 }}>Ver todos</Text>
              </Link>
            </View>
            <Card style={[estilos.tarjeta, { padding: 0, marginTop: Esp.md }]}>
              {movimientos.length === 0 ? (
                <View style={{ padding: Esp.lg, alignItems: 'center' }}>
                  <Text style={txt.secundario()}>Sin movimientos</Text>
                </View>
              ) : (
                movimientos.map((m, i) => (
                  <View
                    key={m.id}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      padding: Esp.md,
                      borderTopWidth: i ? 1 : 0,
                      borderTopColor: Paleta.borde,
                    }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.sm }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: m.tipo === 'salida' ? Paleta.rojo : Paleta.verde }} />
                      <View>
                        <Text style={txt.cuerpo()}>{m.tipo === 'salida' ? 'Salida' : 'Entrada'}</Text>
                        <Text style={txt.caption()}>{fechaRelativa(m.fecha)}</Text>
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[txt.valor(), { color: m.tipo === 'salida' ? Paleta.rojo : Paleta.verde }]}>
                        {m.tipo === 'salida' ? '−' : '+'}{formatearNumero(m.cantidad)}
                      </Text>
                      {m.gananciaTotal != null && (
                        <Text style={[txt.caption(), { color: m.gananciaTotal >= 0 ? Paleta.verde : Paleta.rojo }]}>
                          {m.gananciaTotal >= 0 ? '+' : ''}{formatearBs(m.gananciaTotal)}
                        </Text>
                      )}
                    </View>
                  </View>
                ))
              )}
            </Card>
          </View>

          <Button
            mode="outlined"
            icon="delete"
            color={Paleta.rojo}
            onPress={borrar}
            style={{ marginTop: Esp.xl, marginBottom: Esp.xl }}
            contentStyle={{ borderRadius: Radio.md }}>
            Eliminar producto
          </Button>
        </>
      )}
    </Pantalla>
  );
}

function Resumen({ etiqueta, valor, color = Paleta.tinta }: { etiqueta: string; valor: string; color?: string }) {
  return (
    <View style={[estilos.tarjeta, { flex: 1, padding: Esp.md, minWidth: 0 }]}>
      <Text style={txt.etiqueta()} numberOfLines={1}>{etiqueta}</Text>
      <Text style={[txt.valor(), { color, marginTop: 2, fontSize: 14 }]} numberOfLines={1}>{valor}</Text>
    </View>
  );
}

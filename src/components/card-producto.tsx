import { Link } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Text } from 'react-native-paper';

import { BadgeMargen } from './badge-margen';
import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt } from '@/constants/estilos';
import { formatearBs, formatearCosto, formatearNumero } from '@/utils/calculos';
import type { ProductoEnriquecido } from '@/db/consultas';

/** Tarjeta de producto para inventario y dashboard (plan §7). */
export function CardProducto({
  producto,
  compacto = false,
}: {
  producto: ProductoEnriquecido;
  compacto?: boolean;
}) {
  const stockColor = producto.stockBajo ? Paleta.rojo : Paleta.tinta;
  const cantidad = formatearNumero(
    producto.stockActual,
    producto.stockActual % 1 === 0 ? 0 : 2,
  );

  return (
    <Link href={{ pathname: '/producto/[id]', params: { id: producto.id } }}>
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => ({
          backgroundColor: Paleta.superficie,
          borderWidth: 1,
          borderColor: producto.stockBajo ? Paleta.rojo : Paleta.borde,
          borderRadius: Radio.lg,
          padding: compacto ? Esp.md : Esp.lg,
          opacity: pressed ? 0.75 : 1,
        })}
        android_ripple={{ color: Paleta.terracotaSuave, borderless: true }}>
        <View style={estilos.filaEntre}>
          <Text style={[txt.cuerpo(), { fontWeight: '600', flex: 1, fontSize: compacto ? 14 : 15 }]} numberOfLines={2}>
            {producto.nombre}
          </Text>
          <BadgeMargen margen={producto.margen} tienePrecioVenta={producto.precioVenta != null} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.sm, marginTop: compacto ? Esp.sm : Esp.md }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: producto.categoriaColor }} />
          <Text style={txt.secundario()} numberOfLines={1}>
            {producto.categoriaNombre} · {producto.unidadVenta}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', marginTop: compacto ? Esp.md : Esp.lg, gap: Esp.md }}>
          <Dato etiqueta="Stock" valor={cantidad} color={stockColor} alerta={producto.stockBajo} />
          <Dato etiqueta="Costo/u" valor={formatearCosto(producto.costoUnit)} />
          <Dato etiqueta="Venta/u" valor={producto.precioVenta != null ? formatearBs(producto.precioVenta) : '—'} />
        </View>
      </Pressable>
    </Link>
  );
}

function Dato({
  etiqueta,
  valor,
  color = Paleta.tinta,
  alerta = false,
}: {
  etiqueta: string;
  valor: string;
  color?: string;
  alerta?: boolean;
}) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={txt.etiqueta()}>{etiqueta}</Text>
      <Text style={[txt.valor(), { color, marginTop: 2 }]} numberOfLines={1}>
        {valor}
        {alerta ? ' ⚠' : ''}
      </Text>
    </View>
  );
}

export function ColorCategoria({ color, nombre }: { color: string; nombre: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.sm }}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: color }} />
      <Text style={txt.secundario()}>{nombre}</Text>
    </View>
  );
}

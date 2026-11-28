import { Link } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Text } from 'react-native-paper';

import { BadgeMargen } from './badge-margen';
import { Paleta } from '@/constants/tema';
import { Esp, Radio, estilos, txt, Sombra } from '@/constants/estilos';
import { formatearBs, formatearCosto, formatearNumero } from '@/utils/calculos';
import type { ProductoEnriquecido } from '@/db/consultas';
import { SFIcon } from './Icono';

/** Tarjeta de producto para inventario y dashboard — espina de color por categoría. */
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
  const esAlertaStock = producto.stockBajo;

  return (
    <Link href={{ pathname: '/producto/[id]', params: { id: producto.id } }}>
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => ({
          backgroundColor: Paleta.superficieElevada,
          borderLeftWidth: 3,
          borderLeftColor: producto.categoriaColor,
          borderRadius: Radio.lg,
          padding: compacto ? Esp.md : Esp.lg,
          opacity: pressed ? 0.75 : 1,
          ...Sombra.suave,
        })}
        android_ripple={{ color: Paleta.terracotaSuave, borderless: true }}>
        <View style={estilos.filaEntre}>
          <Text style={[txt.cuerpo(), { fontWeight: '600', flex: 1, fontSize: compacto ? 14 : 15 }]} numberOfLines={2}>
            {producto.nombre}
          </Text>
          <BadgeMargen margen={producto.margen} tienePrecioVenta={producto.precioVenta != null} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.sm, marginTop: compacto ? Esp.sm : Esp.md }}>
          <SFIcon nombre="tag" tamaño={14} color={producto.categoriaColor} peso="semibold" />
          <Text style={txt.secundario()} numberOfLines={1}>
            {producto.categoriaNombre} · {producto.unidadVenta}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', marginTop: compacto ? Esp.md : Esp.lg, gap: Esp.md }}>
          <Dato etiqueta="Stock" valor={cantidad} color={stockColor} alerta={esAlertaStock} />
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.xs }}>
        <Text style={[txt.valor(), { color, marginTop: 2 }]} numberOfLines={1}>
          {valor}
        </Text>
        {alerta && <SFIcon nombre="alert-circle-outline" tamaño={12} color={Paleta.rojo} peso="bold" />}
      </View>
    </View>
  );
}

export function ColorCategoria({ color, nombre }: { color: string; nombre: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.sm }}>
      <SFIcon nombre="circle.fill" tamaño={9} color={color} peso="bold" />
      <Text style={txt.secundario()}>{nombre}</Text>
    </View>
  );
}

import { ScrollView, View } from 'react-native';
import { Chip, SegmentedButtons, Text } from 'react-native-paper';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMemo, useState } from 'react';

import { Pantalla, EstadoVacio } from '@/components/pantalla';
import { Paleta } from '@/constants/tema';
import { Esp, estilos, txt } from '@/constants/estilos';
import { formatearBs, formatearNumero } from '@/utils/calculos';
import { fechaRelativa } from '@/utils/fechas';
import { listarMovimientos, listarProductos } from '@/db/consultas';
import { useDatos } from '@/store/use-datos';
import { GlassFAB } from '@/components/GlassView';

type TipoFiltro = 'todos' | 'entrada' | 'salida' | 'merma';

export default function Movimientos() {
  const insets = useSafeAreaInsets();
  const modoDueno = useDatos((s) => s.modoDueno);
  useDatos((s) => s.version);
  const [tipo, setTipo] = useState<TipoFiltro>('todos');
  const [productoId, setProductoId] = useState<string | null>(null);

  const productos = listarProductos({ incluirInactivos: true });
  const movimientos = listarMovimientos({
    tipo: tipo === 'todos' ? null : tipo,
    productoId: productoId ?? undefined,
  });

  const totales = useMemo(() => {
    let entradas = 0, salidas = 0, mermas = 0, ganancia = 0;
    for (const m of movimientos) {
      if (m.tipo === 'entrada') entradas += m.cantidad;
      else if (m.tipo === 'salida') {
        salidas += m.cantidad;
        ganancia += m.gananciaTotal ?? 0;
      } else if (m.tipo === 'merma') {
        mermas += m.cantidad;
      }
    }
    return { entradas, salidas, mermas, ganancia };
  }, [movimientos]);

  const fabs = !modoDueno ? (
    <View
      style={{
        position: 'absolute',
        left: Esp.lg,
        right: Esp.lg,
        bottom: insets.bottom + Esp.lg,
        flexDirection: 'row',
        gap: Esp.md,
      }}>
      <GlassFAB
        icon="arrow-down"
        label="Entrada"
        onPress={() => router.push('/movimiento/entrada' as any)}
        style={{ flex: 1 }}
        tintColor={Paleta.verde}
        intensity="regular"
        accessibilityLabel="Registrar entrada"
      />
      <GlassFAB
        icon="arrow-up"
        label="Salida"
        onPress={() => router.push('/movimiento/salida' as any)}
        style={{ flex: 1 }}
        tintColor={Paleta.terracota}
        intensity="regular"
        accessibilityLabel="Registrar salida"
      />
    </View>
  ) : null;

  return (
    <View style={[estilos.raiz, { flex: 1 }]}>
      <Pantalla titulo="Movimientos" subtitulo={modoDueno ? 'Solo lectura (modo dueño)' : 'Historial de entradas, salidas y mermas'}>
        {/* Filtro tipo */}
        <SegmentedButtons
          value={tipo}
          onValueChange={(v) => setTipo(v as TipoFiltro)}
          buttons={[
            { value: 'todos', label: 'Todos' },
            { value: 'entrada', label: 'Entradas' },
            { value: 'salida', label: 'Salidas' },
            { value: 'merma', label: 'Mermas' },
          ]}
          style={{ marginBottom: Esp.md }}
        />

        {/* Filtro producto */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Esp.md }}>
          <Chip
            selected={productoId === null}
            onPress={() => setProductoId(null)}
            style={{ marginRight: Esp.sm, backgroundColor: productoId === null ? Paleta.terracota : Paleta.grisSuave }}
            textStyle={{ color: productoId === null ? '#fff' : Paleta.tinta, fontSize: 13 }}>
            Todos
          </Chip>
          {productos.slice(0, 10).map((p) => (
            <Chip
              key={p.id}
              selected={productoId === p.id}
              onPress={() => setProductoId(p.id)}
              style={{ marginRight: Esp.sm, backgroundColor: productoId === p.id ? Paleta.terracota : Paleta.grisSuave }}
              textStyle={{ color: productoId === p.id ? '#fff' : Paleta.tinta, fontSize: 13 }}>
              {p.nombre.length > 18 ? `${p.nombre.slice(0, 18)}…` : p.nombre}
            </Chip>
          ))}
        </ScrollView>

        {/* Resumen compacto */}
        <View style={{ flexDirection: 'row', gap: Esp.sm, marginBottom: Esp.lg }}>
          <Resumen etiqueta="Entradas" valor={`${formatearNumero(totales.entradas)} u`} color={Paleta.verde} fondo={Paleta.verdeSuave} />
          <Resumen etiqueta="Salidas" valor={`${formatearNumero(totales.salidas)} u`} color={Paleta.rojo} fondo={Paleta.rojoSuave} />
          <Resumen etiqueta="Mermas" valor={`${formatearNumero(totales.mermas)} u`} color={Paleta.amarilloOscuro} fondo={Paleta.amarilloSuave} />
          <Resumen etiqueta="Ganancia" valor={formatearBs(totales.ganancia)} color={Paleta.terracotaOscuro} fondo={Paleta.terracotaSuave} />
        </View>

        {/* Lista */}
        {movimientos.length === 0 ? (
          <EstadoVacio
            icono="clipboard-text-outline"
            titulo="Sin movimientos"
            detalle={tipo !== 'todos' || productoId ? 'Probá con otros filtros' : 'Registrá la primera entrada, salida o merma'}
          />
        ) : (
          <View style={{ gap: Esp.sm }}>
            {movimientos.map((m) => {
              const esMerma = m.tipo === 'merma';
              const colorBorde = esMerma ? Paleta.amarillo : m.tipo === 'salida' ? Paleta.rojo : Paleta.verde;
              const signo = m.tipo === 'entrada' ? '+' : '−';
              return (
                <View
                  key={m.id}
                  style={[
                    estilos.tarjeta,
                    { padding: Esp.md, borderLeftWidth: 3, borderLeftColor: colorBorde },
                  ]}>
                  <View style={estilos.filaEntre}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Esp.xs }}>
                        <Text style={[txt.cuerpo(), { fontWeight: '600' }]} numberOfLines={1}>
                          {m.productoNombre}
                        </Text>
                        {esMerma && (
                          <Text style={{ fontSize: 11, color: Paleta.amarilloOscuro, fontWeight: '700' }}>MERMA</Text>
                        )}
                      </View>
                      <Text style={txt.secundario()}>{fechaRelativa(m.fecha)}</Text>
                    </View>
                    <Text
                      style={[
                        txt.valor(),
                        { color: colorBorde, marginLeft: Esp.sm },
                      ]}>
                      {signo}{formatearNumero(m.cantidad)} {m.unidadVenta}
                    </Text>
                  </View>

                  {m.gananciaTotal != null && !esMerma && (
                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: Esp.sm, gap: Esp.md }}>
                      <Text style={txt.caption()}>Costo {formatearBs(m.costoTotal)}</Text>
                      <Text style={txt.caption()}>Venta {formatearBs(m.valorTotal)}</Text>
                      <Text
                        style={[
                          txt.caption(),
                          { color: m.gananciaTotal >= 0 ? Paleta.verde : Paleta.rojo, fontWeight: '700' },
                        ]}>
                        {m.gananciaTotal >= 0 ? '+' : ''}{formatearBs(m.gananciaTotal)}
                      </Text>
                    </View>
                  )}
                  {esMerma && (
                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: Esp.sm }}>
                      <Text style={[txt.caption(), { color: Paleta.rojo, fontWeight: '700' }]}>
                        Costo perdido: {formatearBs(m.costoTotal)}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </Pantalla>

      {fabs}
    </View>
  );
}

function Resumen({
  etiqueta,
  valor,
  color,
  fondo,
}: {
  etiqueta: string;
  valor: string;
  color: string;
  fondo: string;
}) {
  return (
    <View style={[estilos.tarjetaPlana, { flex: 1, padding: Esp.md, backgroundColor: fondo, minWidth: 0 }]}>
      <Text style={[txt.etiqueta(), { color }]} numberOfLines={1}>{etiqueta}</Text>
      <Text style={[txt.valor(), { color, fontSize: 14, marginTop: 2 }]} numberOfLines={1}>{valor}</Text>
    </View>
  );
}

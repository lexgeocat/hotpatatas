import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { SegmentedButtons, Snackbar, Text, TextInput } from 'react-native-paper';
import { Controller, useForm } from 'react-hook-form';
import { useMemo, useState } from 'react';
import { z } from 'zod';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';

import { BadgeMargen } from './badge-margen';
import { ChipPulso } from './chip-pulso';
import { Paleta } from '@/constants/tema';
import { Esp, Radio } from '@/constants/estilos';
import { crearProducto, actualizarProducto, type CategoriaConUso } from '@/db/consultas';
import { useDatos } from '@/store/use-datos';
import {
  calcularMargen,
  costoUnitario,
  formatearBs,
  formatearCosto,
  formatearNumero,
  formatearPct,
  gananciaUnitaria,
  parsearDecimal,
  unidadesDeVenta,
  type DatosCosto,
} from '@/utils/calculos';
import { useBotonAccionPrincipal, haptoExito, haptoError } from '@/hooks/useMicrointeracciones';

export interface ValoresFormProducto {
  nombre: string;
  categoriaId: string;
  codigoBarras: string;
  unidadVenta: string;
  modoCalculo: 'unidades' | 'volumen';
  precioCompra: string;
  rendimientoUnidades: string;
  conversionUnidad: string;
  cantidadCompra: string;
  tamanoPorcion: string;
  precioVenta: string;
  stockInicial: string;
  stockMinimo: string;
  observaciones: string;
}

const numPos = (msj: string) => z.string().refine((v) => parsearDecimal(v) > 0, msj);
const numPosOpcional = (msj: string) =>
  z.string().refine((v) => v.trim() === '' || parsearDecimal(v) >= 0, msj);

/**
 * Esquema de validación (plan §3: RHF + Zod; precios y cantidades
 * no negativos, no vacíos). Los campos numéricos se validan con la
 * entrada en texto y se normalizan decimal-coma.
 */
const esquema = z
  .object({
    nombre: z.string().trim().min(2, 'Nombre: mínimo 2 caracteres'),
    categoriaId: z.string().refine((v) => v.length > 0, 'Elige una categoría'),
    codigoBarras: z.string().trim(),
    unidadVenta: z.string().trim().min(1, 'Escribe la unidad de venta'),
    modoCalculo: z.enum(['unidades', 'volumen']),
    precioCompra: numPos('El precio de compra debe ser mayor que 0'),
    rendimientoUnidades: z.string(),
    conversionUnidad: z.string(),
    cantidadCompra: z.string(),
    tamanoPorcion: z.string(),
    precioVenta: numPosOpcional('El precio de venta no puede ser negativo'),
    stockInicial: numPosOpcional('El stock inicial no puede ser negativo'),
    stockMinimo: numPosOpcional('El stock mínimo no puede ser negativo'),
    observaciones: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.modoCalculo === 'unidades') {
      if (parsearDecimal(v.rendimientoUnidades) <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['rendimientoUnidades'],
          message: '¿Cuántas unidades trae el lote?',
        });
      }
      const conv = v.conversionUnidad.trim() === '' ? 1 : parsearDecimal(v.conversionUnidad);
      if (conv <= 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['conversionUnidad'], message: 'Debe ser mayor que 0' });
      }
    } else {
      if (parsearDecimal(v.cantidadCompra) <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['cantidadCompra'],
          message: 'Cuánto compraste (litros, kg…)',
        });
      }
      if (parsearDecimal(v.tamanoPorcion) <= 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['tamanoPorcion'], message: 'Tamaño de cada porción vendida' });
      }
    }
  });

type FormProductoValues = z.infer<typeof esquema>;

function ControlledInput({
  control,
  name,
  label,
  placeholder,
  keyboardType,
  left,
  error,
  rules,
  onChangeText,
}: {
  control: any;
  name: keyof FormProductoValues;
  label: string;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'phone-pad';
  left?: React.ReactNode;
  error?: { message?: string } | boolean;
  rules?: any;
  onChangeText?: (text: string) => void;
}) {
  const errorMsg = error && typeof error === 'object' ? error.message : undefined;
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.etiqueta}>{label}</Text>
      <Controller
        control={control}
        name={name}
        rules={rules}
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            mode="outlined"
            value={value ?? ''}
            onChangeText={(text) => { onChange(text); onChangeText?.(text); }}
            onBlur={onBlur}
            placeholder={placeholder}
            keyboardType={keyboardType}
            left={left}
            error={!!error}
            style={{ backgroundColor: Paleta.superficie }}
          />
        )}
      />
      {errorMsg && <Text style={styles.error}>{errorMsg}</Text>}
    </View>
  );
}

/**
 * Formulario de alta/edición de producto (plan §7): identidad, modo de
 * cálculo, precio de compra + rendimiento, precio de venta y stock.
 * Muestra costo, ganancia y margen en vivo (plan §5, §8 flujo A).
 */
export function FormProducto({
  inicial = null,
  defaultValues,
  categorias,
  unidades,
}: {
  /** Producto existente en modo edición (o null para alta). */
  inicial: { id: string } | null;
  /** Valores iniciales para el formulario (pantallas las construyen). */
  defaultValues: Partial<FormProductoValues>;
  categorias: CategoriaConUso[];
  unidades: { nombre: string }[];
}) {
  const notificarCambio = useDatos((s) => s.notificarCambio);
  const esEdicion = inicial != null;

  // Microinteracciones para botón guardar
  const { onPressIn, onPressOut, onSuccess, onError, estiloAnimado } = useBotonAccionPrincipal();

  const { control, watch, handleSubmit, setValue, formState } = useForm<FormProductoValues>({
    defaultValues: {
      nombre: '',
      categoriaId: '',
      codigoBarras: '',
      unidadVenta: '',
      modoCalculo: 'unidades',
      precioCompra: '',
      rendimientoUnidades: '',
      conversionUnidad: '',
      cantidadCompra: '',
      tamanoPorcion: '',
      precioVenta: '',
      stockInicial: '',
      stockMinimo: '0',
      observaciones: '',
      ...defaultValues,
    },
    resolver: zodResolver(esquema),
  });

  const valores = watch();
  const error = formState.errors;

  // Cálculo en vivo (plan §5.1-5.2)
  const calcs = useMemo(() => {
    const precio = parsearDecimal(valores.precioCompra);
    let datos: DatosCosto | null = null;
    if (valores.modoCalculo === 'unidades') {
      const r = parsearDecimal(valores.rendimientoUnidades);
      const conv = valores.conversionUnidad.trim() === '' ? 1 : parsearDecimal(valores.conversionUnidad);
      if (r > 0 && conv > 0) {
        datos = { modo: 'unidades', precioCompra: precio, rendimientoUnidades: r, conversionUnidad: conv };
      }
    } else {
      const c = parsearDecimal(valores.cantidadCompra);
      const t = parsearDecimal(valores.tamanoPorcion);
      if (c > 0 && t > 0) {
        datos = { modo: 'volumen', precioCompra: precio, cantidadCompra: c, tamanoPorcion: t };
      }
    }
    const costo = datos ? costoUnitario(datos) : 0;
    const unidadesVenta = datos ? unidadesDeVenta(datos) : 0;
    const hayVenta = valores.precioVenta.trim() !== '';
    const venta = parsearDecimal(valores.precioVenta);
    const ganancia = datos && hayVenta ? gananciaUnitaria(venta, costo) : null;
    const margen = ganancia != null ? calcularMargen(venta, costo) : null;
    return { costo, unidades: unidadesVenta, ganancia, margen, hayVenta };
  }, [valores]);

  const [avisos, setAvisos] = useState<string | null>(null);

  const guardar = handleSubmit((v) => {
    const base = {
      nombre: v.nombre.trim(),
      categoriaId: v.categoriaId,
      codigoBarras: v.codigoBarras.trim() || null,
      unidadVenta: v.unidadVenta.trim().toLowerCase(),
      modoCalculo: v.modoCalculo,
      precioCompra: parsearDecimal(v.precioCompra),
      cantidadCompra: v.modoCalculo === 'volumen' ? parsearDecimal(v.cantidadCompra) : null,
      tamanoPorcion: v.modoCalculo === 'volumen' ? parsearDecimal(v.tamanoPorcion) : null,
      rendimientoUnidades:
        v.modoCalculo === 'volumen' ? calcs.unidades || 0 : parsearDecimal(v.rendimientoUnidades),
      conversionUnidad: parsearDecimal(v.conversionUnidad) || 1,
      precioVenta: v.precioVenta.trim() === '' ? null : parsearDecimal(v.precioVenta),
      observaciones: v.observaciones.trim() || null,
      stockMinimo: parsearDecimal(v.stockMinimo),
    };

    const resultado = esEdicion && inicial
      ? actualizarProducto(inicial.id, base)
      : crearProducto({
          ...base,
          stockInicial: v.stockInicial.trim() === '' ? calcs.unidades : parsearDecimal(v.stockInicial),
        });

    if (resultado.ok) {
      notificarCambio();
      onSuccess(); // pop + haptic success
      setAvisos('Producto guardado correctamente');
      setTimeout(() => router.back(), 500);
    } else {
      onError(); // haptic error
      setAvisos(resultado.error ?? 'No se pudo guardar');
    }
  });

  const tituloSeccion = (n: number, texto: string) => (
    <Text style={{ fontSize: 13, fontWeight: '700', color: Paleta.terracotaOscuro, marginTop: 16, marginBottom: 4 }}>
      {n}. {texto}
    </Text>
  );

  return (
    <View>
      {/* Paso 1: identidad */}
        {tituloSeccion(1, 'Producto')}
        <ControlledInput
          control={control}
          name="nombre"
          label="Nombre"
          placeholder="Ej. Platos normales"
          error={!!error.nombre}
        />

        <Text style={styles.etiqueta}>Categoría</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
          {categorias.map((c) => (
            <ChipPulso
              key={c.id}
              texto={c.nombre}
              color={c.color}
              activo={valores.categoriaId === c.id}
              onPulsar={() => setValue('categoriaId', c.id, { shouldValidate: true })}
            />
          ))}
        </ScrollView>
        {error.categoriaId != null && <Text style={styles.error}>{error.categoriaId.message}</Text>}

        <ControlledInput
          control={control}
          name="unidadVenta"
          label="Unidad de venta"
          placeholder="unidad, par, bolsa, botellón 500 ml…"
          error={!!error.unidadVenta}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8, marginBottom: 4 }}>
          {unidades.slice(0, 8).map((u) => (
            <ChipPulso
              key={u.nombre}
              texto={u.nombre}
              activo={valores.unidadVenta.trim().toLowerCase() === u.nombre}
              onPulsar={() => setValue('unidadVenta', u.nombre)}
            />
          ))}
        </ScrollView>

        {/* Paso 2: modo de cálculo */}
        {tituloSeccion(2, 'Modo de cálculo')}
        <SegmentedButtons
          value={valores.modoCalculo}
          onValueChange={(valor) => setValue('modoCalculo', valor as 'unidades' | 'volumen')}
          buttons={[
            { value: 'unidades', label: 'Por unidades' },
            { value: 'volumen', label: 'Por volumen' },
          ]}
        />
        <Text style={styles.detalle}>
          {valores.modoCalculo === 'unidades'
            ? 'El lote trae una cantidad fija de unidades (ej. 400 platos).'
            : 'Se compra a granel (litros, kg) y se porciona en unidades de venta (ej. 5 L → 10 botellones de 500 ml).'}
        </Text>

        {/* Paso 3: costo por unidad */}
        {tituloSeccion(3, 'Compra y rendimiento')}
        <ControlledInput
          control={control}
          name="precioCompra"
          label="Precio de compra del lote (Bs)"
          placeholder="165"
          keyboardType="decimal-pad"
          left={<TextInput.Affix text="Bs" />}
          error={!!error.precioCompra}
        />

        {valores.modoCalculo === 'unidades' ? (
          <>
            <ControlledInput
              control={control}
              name="rendimientoUnidades"
              label="¿Cuántas unidades trae el lote?"
              placeholder="400"
              keyboardType="decimal-pad"
              error={!!error.rendimientoUnidades}
            />

            <ControlledInput
              control={control}
              name="conversionUnidad"
              label={`Conversión (opcional) · 1 ${valores.unidadVenta || 'unidad'} = ?`}
              placeholder="1 (ej. 1 par = 2 unidades)"
              keyboardType="decimal-pad"
              error={!!error.conversionUnidad}
            />
          </>
        ) : (
          <>
            <ControlledInput
              control={control}
              name="cantidadCompra"
              label="Cantidad comprada (litros, kg…)"
              placeholder="5"
              keyboardType="decimal-pad"
              error={!!error.cantidadCompra}
            />

            <ControlledInput
              control={control}
              name="tamanoPorcion"
              label="Tamaño de cada porción vendida (misma unidad)"
              placeholder="0,5"
              keyboardType="decimal-pad"
              error={!!error.tamanoPorcion}
            />
          </>
        )}

        {/* Vista previa: costo por unidad en vivo */}
        <View style={styles.tarjetaVivo}>
          <Text style={{ fontSize: 12, color: Paleta.terracotaOscuro }}>
            {calcs.unidades > 0
              ? `El lote rinde ${formatearNumero(calcs.unidades)} ${valores.unidadVenta || 'unidad'} · Bs ${formatearNumero(parsearDecimal(valores.precioCompra))} de compra`
              : 'Completa los campos para ver el costo'}
          </Text>
          <Text style={{ fontSize: 21, fontWeight: '700', color: Paleta.terracota, marginTop: 4 }}>
            {calcs.unidades > 0 && calcs.costo > 0
              ? `Costo: ${formatearCosto(calcs.costo)} por ${valores.unidadVenta || 'unidad'}`
              : 'Costo: —'}
          </Text>
        </View>

        {/* Paso 4: tarifa interna */}
        {tituloSeccion(4, 'Tarifa interna y margen')}
        <ControlledInput
          control={control}
          name="precioVenta"
          label="Tarifa interna de reposición (Bs/unidad)"
          placeholder="Pendiente (opcional por ahora)"
          keyboardType="decimal-pad"
          left={<TextInput.Affix text="Bs" />}
          error={!!error.precioVenta}
        />
        <Text style={styles.detalle}>
          {/* eslint-disable-next-line react/no-unescaped-entities */}
          Si lo dejas vacío, el producto queda "a definir" y no genera margen en reportes.
        </Text>

        <View style={styles.tarjetaVivo}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 13, color: Paleta.tintaSecundaria }}>Ganancia por unidad</Text>
            <BadgeMargen margen={calcs.margen} tienePrecioVenta={calcs.hayVenta} />
          </View>
          <Text style={{ fontSize: 19, fontWeight: '700', color: Paleta.verde, marginTop: 4 }}>
            {calcs.ganancia != null ? `Ganancia: ${formatearBs(calcs.ganancia)} (${formatearPct(calcs.margen)})` : 'Ganancia: —'}
          </Text>
        </View>

        {/* Paso 5: stock */}
        {tituloSeccion(5, 'Stock')}
        {!esEdicion && (
          <ControlledInput
            control={control}
            name="stockInicial"
            label="Stock inicial"
            placeholder={`Se cargan ${formatearNumero(calcs.unidades)} ${valores.unidadVenta || 'unidad'} si lo dejas vacío`}
            keyboardType="decimal-pad"
            error={!!error.stockInicial}
          />
        )}
        <ControlledInput
          control={control}
          name="stockMinimo"
          label="Stock mínimo (alerta de reposición)"
          placeholder="0"
          keyboardType="decimal-pad"
          error={!!error.stockMinimo}
        />

        <ControlledInput
          control={control}
          name="observaciones"
          label="Observaciones"
          placeholder="Proveedor, notas…"
          rules={{ multiline: true, numberOfLines: 2 }}
        />

        <Animated.View style={estiloAnimado}>
          <Pressable
            onPress={(e: any) => { e.preventDefault(); guardar(e); }}
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            style={({ pressed }) => ({
              backgroundColor: pressed ? Paleta.terracotaOscuro : Paleta.terracota,
              borderRadius: Radio.md,
              paddingVertical: 14,
              paddingHorizontal: 24,
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 52,
            })}
            android_ripple={{ color: Paleta.terracotaSuave, borderless: true }}>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>
              {esEdicion ? 'Guardar cambios' : 'Guardar producto'}
            </Text>
          </Pressable>
        </Animated.View>
      <Snackbar visible={avisos != null} onDismiss={() => setAvisos(null)} duration={3000}>
        {avisos}
      </Snackbar>
    </View>
  );
}

const styles = {
  etiqueta: { fontSize: 13, color: Paleta.tinta, fontWeight: '600' as const, marginBottom: 4 },
  detalle: { fontSize: 12, color: Paleta.tintaSecundaria, marginTop: 6 },
  error: { fontSize: 12, color: Paleta.rojo, marginTop: 2 },
  tarjetaVivo: {
    backgroundColor: Paleta.terracotaSuave,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    marginBottom: 6,
  },
};
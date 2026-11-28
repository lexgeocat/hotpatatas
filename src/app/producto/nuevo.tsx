import { router } from 'expo-router';
import { useMemo } from 'react';

import { BotonAtras, Pantalla } from '@/components/pantalla';
import { FormProducto } from '@/components/form-producto';
import { listarCategorias, listarUnidadesMedida } from '@/db/consultas';
import { useDatos } from '@/store/use-datos';

export default function ProductoNuevo() {
  useDatos((s) => s.version);
  const categorias = listarCategorias();
  const unidades = listarUnidadesMedida();
  const defaultValues = useMemo(
    () => ({ categoriaId: categorias[0]?.id ?? '', stockMinimo: '0' }),
    [categorias],
  );

  return (
    <Pantalla
      titulo="Nuevo producto"
      subtitulo="Cargá los datos de compra y venta"
      accion={<BotonAtras onPress={() => router.back()} />}>
      <FormProducto
        inicial={null}
        defaultValues={defaultValues}
        categorias={categorias}
        unidades={unidades}
      />
    </Pantalla>
  );
}

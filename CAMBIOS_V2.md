# Foxpatata · Cambios v2 (PDF, costo por paquete, panel del dueño)

## Cómo aplicar (en este orden)
1. Copia los archivos sobre tu proyecto (misma estructura).
2. `npm install` → instala `jspdf` y `jspdf-autotable` (nuevos en `package.json`).
3. **Ejecuta `supabase/schema.sql` completo** en el SQL Editor. Es idempotente y seguro sobre tu base actual.
   Agrega: `creado_en` en compras/fondos, `usuario_id` en cierres (quién cerró) y la vista `actividad_reciente`.
4. `npm run build` y despliega. Los registros anteriores a esta versión aparecen en la actividad con
   su fecha, pero los cierres antiguos no tienen autor (solo los nuevos lo guardan).

## 1. Exportar reporte a PDF
- Botón **PDF** en *Reportes* y en el *Panel del dueño*.
- Períodos: 7 días, 30 días, este mes, mes anterior o rango personalizado (hasta 1 año).
- Contenido: resumen (vendido, platos, reserva, costo, diferencia, compras, fondos, venta por plato),
  gráfico de ventas por día (gris = día sin cierre), cierres diarios, compras, fondos y ajustes de
  inventario (con merma estimada). Opcional elegir qué incluir. Saldo acumulado al pie del resumen.
- Se genera **en el celular**; jsPDF se descarga solo al usarlo (el arranque de la app no pesa más).
  Se puede **descargar, abrir o compartir** (WhatsApp, etc.) desde el celular.
- Requiere internet (lee los datos del servidor).

## 2. Nuevo insumo: costo por paquete
- Ahora se escribe **costo del paquete** + **unidades por paquete**; el **costo por unidad se calcula solo**
  (Bs 164 ÷ 400 = Bs 0,41). Se muestra con hasta 4 decimales (ej. 0,4125) para no perder precisión.
- **Reposición por unidad** se sugiere sola (costo redondeado hacia arriba a 10 centavos: 0,41 → 0,50);
  se puede cambiar a mano.
- Stock inicial: botón "1 paquete = N".
- Al **editar** sin tocar el costo del paquete, se conserva el costo promedio vigente (no se pisa lo que
  recalcularon las compras).

## 3. Otras automatizaciones
| Qué | Dónde | Cómo funciona |
|---|---|---|
| Compra **por paquetes** | Compras | "Por paquetes (400 u)": escribes 1 y se calcula 400 unidades |
| **Costo habitual** | Compras | Botón que rellena el costo total con el costo promedio × cantidad |
| Atajo **Comprar** | Inicio / Panel | Abre Compras con el insumo y 1 paquete precargados |
| **Cobertura de platos** | Inicio / Panel | Días que alcanza el stock según el ritmo real de ventas (últimos 14 días con cierre) |
| Mínimo recomendado | Panel | 3 días de ventas, para comparar con el mínimo configurado |
| **Días sin cierre** | Panel | Avisa qué días de la última semana no se cerraron |
| **Mermas** | Panel / PDF | Suma de ajustes de conteo que bajaron el stock, valorizada |
| **Precios altos** | Panel | Compras con precio por unidad >30 % sobre las demás del mismo insumo |

## 4. Panel del dueño (pantalla de inicio del dueño)
El dueño ve **Panel** en lugar de *Inicio*; el supervisor sigue con su Inicio operativo.
1. **Hoy**: ¿se cerró el día?, quién y a qué hora, vendido, platos y gastado hoy.
2. **Alertas**: saldo negativo, platos por agotarse, stock bajo, días sin cierre, mermas, precios altos.
   Sin alertas muestra "Todo en orden".
3. **Saldo disponible** (lo que debería tener el supervisor): fondos + reserva − compras, con desglose.
4. **Reposición de platos**: días restantes y botón para registrar la compra.
5. **Resumen del período** (7 días / 30 días / mes) con comparación contra el período anterior.
6. **Ventas por día** (barras) y **En qué se gastó** (por insumo, con costo por unidad).
7. **Actividad reciente**: quién registró qué y cuándo (compras, fondos, cierres, ajustes).
   Es la respuesta a "qué hace el supervisor".

## Archivos nuevos
`src/pages/{Home,PanelDueno}.jsx`, `src/components/ExportarPdfModal.jsx`,
`src/hooks/{usePeriodo,useActividad}.js`,
`src/lib/{periodos,analisis,datosPeriodo,insumos,pdfReporte}.js`.

## Archivos modificados
`schema.sql`, `package.json`, `vite.config.js`, `App.jsx`, `Navbar.jsx`, `Iconos.jsx`, `Inicio.jsx`,
`Inventario.jsx`, `Compras.jsx`, `Reportes.jsx`, `FormCompra.jsx`, `useInsumos.js`, `format.js`.

## Cómo se verificó
- Sintaxis de todos los archivos y bundle completo con resolución de imports/exports.
- `vite build` (Vite 5): jsPDF queda en chunks diferidos; el bundle de arranque no crece.
- PDF generado de verdad con datos de ejemplo y revisado visualmente (2 páginas, alineación, totales).
- `schema.sql` sobre una base v2 existente + segunda ejecución (idempotente) + feed con nombres.
- Render del Panel del dueño y del formulario de compra con datos simulados.
- Pruebas de las funciones de cálculo (períodos, costo por paquete, cobertura, mermas, precios).

## Supuestos / límites
- **Cobertura de platos**: promedio de los últimos 14 días *con cierre*; si el negocio cambia mucho de
  ritmo, es una estimación, no una garantía.
- **Alerta de días sin cierre** no distingue días en que el local estuvo cerrado a propósito.
- **Merma** valorizada al costo promedio actual del insumo.
- El PDF y el panel necesitan conexión. Registrar compras/cierres/fondos sigue funcionando offline.

## Siguiente nivel (no incluido; requiere servidor)
- **Resumen diario automático al dueño** (correo o WhatsApp al cerrar el día): Edge Function de Supabase
  + cron. Es la automatización con más valor que queda.
- Recetas/combos (1 combo descuenta pollo + papas + plato) para descontar varios insumos por venta.
- Notificaciones push al dueño cuando haya alertas rojas.

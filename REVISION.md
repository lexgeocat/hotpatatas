# Foxpatata · Revisión técnica

Validado: sintaxis de los 20 archivos JS/JSX con esbuild; `schema.sql` ejecutado dos veces
(idempotente) en un Postgres 16 real con un mock de Supabase, probando compras, cierres,
edición de cierres, roles, RLS e idempotencia.

## Cómo aplicar
1. Copia los archivos sobre tu proyecto (misma estructura de carpetas). Archivos nuevos:
   `src/lib/constants.js`, `src/lib/errores.js`, `src/hooks/useResumen.js`,
   `src/components/ErrorBoundary.jsx`, `src/components/PendientesModal.jsx`.
2. **Ejecuta `supabase/schema.sql` completo** en el SQL Editor (es seguro sobre tu base actual).
3. Marca al dueño: `update perfiles set rol='dueno', nombre='Dueño' where id='UUID';`
   (si no hay dueño, nadie puede crear/editar insumos).
4. `npm run build` y despliega. Primero el SQL, luego el front (el front nuevo usa `client_id` y `resumen_general`).

## Bugs que rompían o corrompían datos
| # | Problema | Archivo | Corrección |
|---|---|---|---|
| 1 | `useOffline` no estaba importado → `ReferenceError` al abrir **Cierre**; sin ErrorBoundary tumbaba toda la app | FormCierre | Import añadido + `ErrorBoundary` global y por ruta |
| 2 | Editar un insumo enviaba `stock_actual` del formulario → pisaba el stock si otro dispositivo había vendido/comprado entretanto | useInsumos, Inventario | Al editar ya no se envía stock (solo compras, cierres y "Ajustar") |
| 3 | Reintentos podían **duplicar compras/fondos** (respuesta perdida, doble sincronización por `online` + arranque, varias pestañas) | offline.js, schema | `client_id` único + upsert `ignoreDuplicates`; sincronización exclusiva (promesa compartida + Web Locks) |
| 4 | Un registro con error real **bloqueaba la cola para siempre** y el usuario no lo veía | offline.js, Layout | Se marca con el error, banner rojo y panel para reintentar o descartar |
| 5 | Un envío directo online podía adelantarse a registros en cola (desordena ajustes/cierres) | offline.js | Si hay cola, se vacía primero; si no se puede, el nuevo se encola detrás |

## Lógica incoherente
- **Insumo de platos**: el front lo buscaba por regex y, si fallaba, usaba `insumos[0]`; el SQL por nombre exacto. Ahora ambos usan el nombre exacto, y se protege contra renombrar/borrar (UI + trigger).
- **Editar un cierre**: el SQL recalculaba reserva/costo con el costo *actual* (reescribía el historial) y la vista previa restaba el total en vez de la diferencia. Ahora se conservan los precios originales del día y la vista previa replica la lógica exacta.
- **Cierres antiguos** (fuera de los últimos 30) no se detectaban como existentes; ahora se consulta esa fecha.
- **"Fondo disponible"** era solo la suma de fondos; **"Total entregado"** sumaba solo 60 filas; **"Reserva acumulada / todos los cierres"** sumaba solo 400. Ahora los totales vienen de la vista `resumen_general` (servidor) y el saldo es `fondos + reserva − compras`.
- Fecha congelada al cargar el módulo (`VACIO`) → ahora se calcula al usar; fechas futuras bloqueadas (UI y SQL, zona `America/La_Paz`).
- Costo vacío se contaba como 0 (`Number('') === 0`); ahora exige valor.
- Stock negativo: se advierte antes de guardar un cierre, se marca en inventario y no resta valor.
- Un error real (RLS, esquema) se mostraba como "Sin conexión, mostrando caché"; ahora solo un fallo de red usa la caché.
- Editar/borrar sin permiso devolvía "éxito" (RLS filtra sin error); ahora se verifica que hubo filas afectadas.

## Seguridad
- RLS antigua: cualquier usuario logueado podía editar y borrar todo; `esDueno` nunca se usaba. Ahora: dueño gestiona insumos; supervisor lee, registra compras/fondos y opera cierres/ajustes vía funciones `SECURITY DEFINER`. Compras, ventas y movimientos son de solo-inserción (se corrige con ajustes).
- `usuario_id` no se puede falsificar (policy `usuario_id = auth.uid()`).
- Funciones RPC: `REVOKE` a `public/anon` (por defecto Postgres las deja ejecutables) y chequeo de sesión.
- Política de perfiles: antes `using (true)` con nombre `perfil_propio`; ahora cada uno ve el suyo y el dueño ve todos.

## Robustez / UX
- Reintento automático cada 30 s y al volver a la app; sin insistir si hay error real.
- Mensajes de error traducidos (`errores.js`); "esquema desactualizado" explícito.
- Compras: botón "1 paquete = N", proyección de costo promedio y stock, alerta si el precio por unidad se desvía >50 %.
- Cierre: precio promedio por plato, texto claro de descuento/devolución de platos.
- Perfil: ya no se recarga en cada renovación de token; se cachea para uso offline; contexto memoizado.
- Modal: listeners estables, foco atrapado, restaura foco, `aria-labelledby`.
- Cierre de sesión con pendientes pide confirmación.
- Race conditions de carga resueltas con contador de petición en hooks.
- Formato: `1.400,00` también en 4 dígitos (`es-BO` no agrupaba).

## PWA / despliegue
- `vercel.json`: el rewrite ya no sirve `index.html` para `/assets/*` faltantes (chunks viejos), `sw.js` sin caché, assets inmutables, cabeceras básicas.
- `vite.config.js`: íconos `any` y `maskable` separados, `cleanupOutdatedCaches`, `clientsClaim`, vendors en chunks.
- `.gitignore`: duplicado quitado, añadidos `dev-dist`, `.vercel`, `*.log`.

## Supuestos a confirmar
- **Saldo disponible = fondos + reserva − compras.** Si tu operación no paga compras con la reserva, cambia solo la columna `saldo_disponible` de la vista `resumen_general`.
- **Supervisor no crea/edita insumos.** Si debe poder crear, cambia la policy `insumos_insert`.
- El stock puede quedar negativo (avisa, no bloquea) para no impedir registrar ventas reales.

## Sin cambios (revisados, sin hallazgos que lo requieran)
`Compras.jsx`, `Ventas.jsx`, `Reportes.jsx`, `Login.jsx`, `Navbar.jsx`, `Card.jsx`, `Iconos.jsx`, `Grafico.jsx`, `main.jsx`, `index.css`, `db-offline.js`, `supabase.js`, `package.json`, `index.html`.
Pendiente opcional: `implementacion_foxpatata.md` quedó como plan histórico y ya no refleja el esquema.

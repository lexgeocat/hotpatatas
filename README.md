# 🍗 Foxpatata

App PWA para el control diario del restaurante: inventario, compras, fondos, cierre del día y
reportes. Funciona en el celular y guarda los registros localmente cuando no hay internet.

**Stack:** React + Vite + Tailwind · Supabase (PostgreSQL + Auth) · Dexie (offline) · Vercel.

---

## Puesta en marcha

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar Supabase

1. Crea un proyecto en https://supabase.com (nombre sugerido: `foxpatata`).
2. Ve a **SQL Editor → New query**, pega el contenido de `supabase/schema.sql` y ejecútalo.
   El script crea tablas, triggers, vistas de reportes, políticas RLS y el insumo inicial
   "Platos desechables".
3. Ve a **Project Settings → API** y copia `Project URL` y la clave `anon public`.
4. Copia `.env.example` a `.env` y completa:

```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=tu_clave_anon
```

### 3. Crear usuarios

En **Authentication → Users → Add user** crea el usuario del dueño y el del supervisor.
El script SQL crea automáticamente su perfil como `supervisor`. Para marcar al dueño:

```sql
update perfiles set rol = 'dueno', nombre = 'Dueño' where id = 'UUID_DEL_DUENO';
```

### 4. Ejecutar

```bash
npm run dev
```

Abre http://localhost:5173 e inicia sesión.

---

## Pantallas

| Pantalla | Ruta | Qué hace |
|---|---|---|
| Login | `/login` | Email + contraseña con Supabase Auth |
| Inicio | `/` | Resumen del día, fondo disponible, stock bajo y últimos cierres |
| Compras | `/compras` | Registra insumo + unidades + costo (recalcula stock y costo promedio) |
| Cierre | `/ventas` | Platos vendidos + total recaudado (reserva y costo automáticos) |
| Stock | `/inventario` | Insumos, alertas de stock bajo, ajustes de conteo físico |
| Fondos | `/fondos` | Entregas de dinero del dueño |
| Reportes | `/reportes` | Tabs Día / Semana / Mes + gráfico y detalle |

Reglas de diseño móvil aplicadas: botones grandes, un formulario por pantalla, teclado numérico
en montos, barra inferior fija y moneda **Bs** con 2 decimales.

---

## Modo offline (PWA)

- Si no hay internet, compras, fondos, cierres y ajustes se guardan en IndexedDB (Dexie) en la
  cola `pendientes`.
- Al volver la conexión, la app sincroniza automáticamente (`window.addEventListener('online')`)
  y avisa cuántos registros se enviaron.
- El inventario se cachea para poder consultarlo sin conexión.
- Instala la app desde el navegador:
  - **Android (Chrome):** menú ⋮ → *Instalar aplicación*.
  - **iPhone (Safari):** compartir → *Agregar a pantalla de inicio*.

---

## Despliegue en Vercel

1. Importa el repositorio en https://vercel.com.
2. En **Environment Variables** agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. Deploy. Cada `git push` a `main` actualiza la app.
4. En Supabase → **Authentication → URL Configuration**, agrega la URL de Vercel como *Site URL*.

---

## Pruebas con el ejemplo real

- [ ] Registrar fondo de **165 Bs**.
- [ ] Compra de **400 platos por 164 Bs** → stock sube 400.
- [ ] Cierre: **50 platos, 1.400 Bs** → reserva **25 Bs**, costo **20,50 Bs**, diferencia **4,50 Bs**.
- [ ] Repetir 8 días → reserva acumulada ≈ **200 Bs**, diferencia ≈ **36 Bs**.
- [ ] Reporte semanal y mensual coinciden con la suma de los días.
- [ ] Registrar sin internet, reconectar y verificar la sincronización.
- [ ] Probar con el usuario supervisor y con el dueño.

---

## Estructura

```
src/
├── lib/            → supabase.js, db-offline.js, offline.js, format.js
├── pages/          → Login, Inicio, Compras, Ventas, Inventario, Fondos, Reportes
├── components/     → Layout, Navbar, Card, FormCompra, FormCierre, Grafico, Modal, Iconos
├── hooks/          → useInsumos, useReportes
├── context/        → AuthContext, OfflineContext
└── App.jsx
supabase/schema.sql → tablas, triggers, vistas y RLS
```

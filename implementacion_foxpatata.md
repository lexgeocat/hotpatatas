# 🍗 Foxpatata — Plan de Implementación Paso a Paso

Stack: **React + Vite + Tailwind** (PWA) · **Supabase** (PostgreSQL + Auth) · **Dexie** (offline) · **Vercel** (hosting)

---

## FASE 0 — Preparación del entorno (1 día)

### 0.1 Herramientas a instalar
- [ ] **Node.js LTS** → https://nodejs.org
- [ ] **Git** → https://git-scm.com
- [ ] **VS Code** → https://code.visualstudio.com
- [ ] Cuenta en **GitHub**, **Supabase** y **Vercel** (las tres gratis; puedes entrar a Vercel con GitHub)

### 0.2 Verificar instalación
```bash
node -v
npm -v
git --version
```

---

## FASE 1 — Crear el proyecto (1 día)

### 1.1 Crear la app con Vite
```bash
npm create vite@latest foxpatata -- --template react
cd foxpatata
npm install
npm run dev
```
Abre `http://localhost:5173` y confirma que carga.

### 1.2 Instalar dependencias
```bash
npm install @supabase/supabase-js react-router-dom dexie recharts
npm install tailwindcss @tailwindcss/vite
npm install -D vite-plugin-pwa
```

### 1.3 Configurar Tailwind
`vite.config.js`:
```js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
})
```
`src/index.css`:
```css
@import "tailwindcss";
```

### 1.4 Estructura de carpetas
```
src/
├── lib/           → supabase.js, db-offline.js
├── pages/         → Login, Inicio, Compras, Ventas, Inventario, Reportes
├── components/    → Navbar, Card, FormCompra, FormCierre, Grafico
├── hooks/         → useInsumos, useReportes
└── App.jsx
```

### 1.5 Subir a GitHub
```bash
git init
git add .
git commit -m "Proyecto base Foxpatata"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/foxpatata.git
git push -u origin main
```

---

## FASE 2 — Base de datos en Supabase (1–2 días)

### 2.1 Crear el proyecto
1. Entra a https://supabase.com → **New project** → nombre `foxpatata`.
2. Guarda la contraseña de la BD.
3. Ve a **Project Settings → API** y copia `Project URL` y la clave `anon public`.

### 2.2 Variables de entorno
Crea `.env` en la raíz (y **agrégalo a `.gitignore`**):
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=tu_clave_anon
```
`src/lib/supabase.js`:
```js
import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)
```

### 2.3 Crear tablas (SQL Editor → New query)
```sql
-- Perfiles ligados al login de Supabase
create table perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null,
  rol text not null check (rol in ('dueno','supervisor'))
);

create table insumos (
  id bigint generated always as identity primary key,
  nombre text not null unique,
  unidad text default 'unidad',
  unidades_por_paquete int default 1,
  costo_unitario numeric(10,4) default 0,
  precio_reposicion numeric(10,4) default 0,
  stock_actual numeric(12,2) default 0,
  stock_minimo numeric(12,2) default 0
);

create table fondos (
  id bigint generated always as identity primary key,
  fecha date not null default current_date,
  monto numeric(10,2) not null,
  nota text
);

create table compras (
  id bigint generated always as identity primary key,
  fecha date not null default current_date,
  insumo_id bigint references insumos(id),
  unidades numeric(12,2) not null,
  costo_total numeric(10,2) not null,
  usuario_id uuid references auth.users(id) default auth.uid()
);

create table ventas_diarias (
  id bigint generated always as identity primary key,
  fecha date not null unique default current_date,
  platos_vendidos int not null,
  total_vendido numeric(10,2) not null,
  reserva numeric(10,2) default 0,
  costo_real numeric(10,2) default 0
);

create table movimientos_inventario (
  id bigint generated always as identity primary key,
  fecha timestamptz default now(),
  insumo_id bigint references insumos(id),
  tipo text check (tipo in ('compra','consumo','ajuste')),
  cantidad numeric(12,2)
);
```

### 2.4 Automatizar stock y costo (triggers y función)
```sql
-- Al registrar una compra: sube stock y recalcula costo promedio ponderado
create or replace function aplicar_compra() returns trigger
language plpgsql as $$
declare i insumos%rowtype;
begin
  select * into i from insumos where id = new.insumo_id;
  update insumos set
    costo_unitario = (greatest(i.stock_actual,0) * i.costo_unitario + new.costo_total)
                     / (greatest(i.stock_actual,0) + new.unidades),
    stock_actual = i.stock_actual + new.unidades
  where id = new.insumo_id;

  insert into movimientos_inventario(insumo_id, tipo, cantidad)
  values (new.insumo_id, 'compra', new.unidades);
  return new;
end $$;

create trigger trg_compra after insert on compras
for each row execute function aplicar_compra();

-- Cierre del día: guarda venta, reserva (0.50) y costo real (0.41), descuenta platos
create or replace function registrar_cierre(p_fecha date, p_platos int, p_total numeric)
returns void language plpgsql as $$
declare i insumos%rowtype;
begin
  select * into i from insumos where nombre = 'Platos desechables';

  insert into ventas_diarias(fecha, platos_vendidos, total_vendido, reserva, costo_real)
  values (p_fecha, p_platos, p_total,
          p_platos * i.precio_reposicion,
          p_platos * i.costo_unitario);

  update insumos set stock_actual = stock_actual - p_platos where id = i.id;

  insert into movimientos_inventario(insumo_id, tipo, cantidad)
  values (i.id, 'consumo', -p_platos);
end $$;
```

### 2.5 Vistas de reportes
```sql
create view reporte_diario with (security_invoker = true) as
select fecha, platos_vendidos, total_vendido, reserva, costo_real,
       reserva - costo_real as diferencia
from ventas_diarias;

create view reporte_semanal with (security_invoker = true) as
select date_trunc('week', fecha)::date as semana,
       sum(platos_vendidos) platos, sum(total_vendido) vendido,
       sum(reserva) reserva, sum(costo_real) costo,
       sum(reserva - costo_real) diferencia
from ventas_diarias group by 1 order by 1 desc;

create view reporte_mensual with (security_invoker = true) as
select date_trunc('month', fecha)::date as mes,
       sum(platos_vendidos) platos, sum(total_vendido) vendido,
       sum(reserva) reserva, sum(costo_real) costo,
       sum(reserva - costo_real) diferencia
from ventas_diarias group by 1 order by 1 desc;
```

### 2.6 Seguridad (RLS) — obligatorio
```sql
alter table perfiles enable row level security;
alter table insumos enable row level security;
alter table fondos enable row level security;
alter table compras enable row level security;
alter table ventas_diarias enable row level security;
alter table movimientos_inventario enable row level security;

-- MVP: cualquier usuario logueado puede leer/escribir
create policy "acceso_auth" on insumos for all to authenticated using (true) with check (true);
create policy "acceso_auth" on fondos for all to authenticated using (true) with check (true);
create policy "acceso_auth" on compras for all to authenticated using (true) with check (true);
create policy "acceso_auth" on ventas_diarias for all to authenticated using (true) with check (true);
create policy "acceso_auth" on movimientos_inventario for all to authenticated using (true) with check (true);
create policy "perfil_propio" on perfiles for select to authenticated using (true);
```
> Después del MVP: restringir para que el supervisor **no pueda borrar** y solo el dueño edite precios (usando la columna `rol`).

### 2.7 Datos iniciales
```sql
insert into insumos(nombre, unidades_por_paquete, costo_unitario, precio_reposicion, stock_actual, stock_minimo)
values ('Platos desechables', 400, 0.41, 0.50, 400, 100);
```

### 2.8 Crear los usuarios
**Authentication → Users → Add user** (dueño y supervisor), luego insertar sus perfiles:
```sql
insert into perfiles(id, nombre, rol) values
('UUID_DEL_DUENO','Dueño','dueno'),
('UUID_DEL_SUPERVISOR','Supervisor','supervisor');
```

---

## FASE 3 — Desarrollo de pantallas (2–3 semanas)

Orden recomendado (cada una se prueba antes de pasar a la siguiente):

| # | Pantalla | Qué hace | Llamada a Supabase |
|---|---|---|---|
| 1 | **Login** | Email + contraseña | `supabase.auth.signInWithPassword()` |
| 2 | **Inventario** | Lista insumos, stock, alerta de stock bajo | `from('insumos').select()` |
| 3 | **Compras** | Formulario insumo + unidades + costo | `from('compras').insert()` |
| 4 | **Cierre del día** | Platos vendidos + total vendido | `rpc('registrar_cierre', {...})` |
| 5 | **Fondos** | Registrar entrega del dueño y ver saldo | `from('fondos').insert()` |
| 6 | **Inicio** | Resumen: vendido hoy, reserva, stock | `from('reporte_diario').select()` |
| 7 | **Reportes** | Tabs Día / Semana / Mes + gráfico | `from('reporte_semanal').select()` |

**Reglas de diseño móvil:**
- Botones grandes, un formulario por pantalla.
- Teclado numérico (`inputMode="decimal"`) en montos.
- Barra de navegación inferior fija.
- Mostrar siempre moneda **Bs** con 2 decimales.

---

## FASE 4 — Convertir en PWA + Offline (3–5 días)

### 4.1 Activar PWA
```js
// vite.config.js
import { VitePWA } from 'vite-plugin-pwa'

plugins: [
  react(), tailwindcss(),
  VitePWA({
    registerType: 'autoUpdate',
    manifest: {
      name: 'Foxpatata',
      short_name: 'Foxpatata',
      theme_color: '#f97316',
      display: 'standalone',
      icons: [
        { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }
      ]
    }
  })
]
```
Coloca `icon-192.png` y `icon-512.png` en la carpeta `public/`.

### 4.2 Modo offline con Dexie
`src/lib/db-offline.js`:
```js
import Dexie from 'dexie'

export const dbLocal = new Dexie('foxpatata')
dbLocal.version(1).stores({ pendientes: '++id, tipo, creado' })
```
**Lógica:**
1. Si no hay internet → guardar el registro en `pendientes`.
2. Escuchar `window.addEventListener('online', sincronizar)`.
3. `sincronizar()` recorre `pendientes`, los envía a Supabase y los borra.

---

## FASE 5 — Despliegue (1 día)

1. Entra a https://vercel.com → **Add New → Project** → importa el repo `foxpatata`.
2. En **Environment Variables** agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. Clic en **Deploy**.
4. En Supabase → **Authentication → URL Configuration**, agrega la URL de Vercel como *Site URL*.
5. Cada `git push` a `main` actualiza la app automáticamente.

### Instalar en el celular del supervisor
- **Android (Chrome):** abrir la URL → menú ⋮ → **Instalar aplicación**.
- **iPhone (Safari):** compartir → **Agregar a pantalla de inicio**.

---

## FASE 6 — Pruebas y puesta en marcha (1 semana)

### Checklist de pruebas con el ejemplo real
- [ ] Registrar fondo de **165 Bs**.
- [ ] Registrar compra de **400 platos por 164 Bs** → stock sube a 800 (si el inicial es 400) o 400 si empiezas en 0.
- [ ] Cierre del día: **50 platos, 1.400 Bs** → stock baja 50, reserva = **25 Bs**, costo = **20.50 Bs**, diferencia = **4.50 Bs**.
- [ ] Repetir 8 días → reserva acumulada ≈ **200 Bs**, diferencia ≈ **36 Bs**.
- [ ] Reporte semanal y mensual coinciden con la suma de los días.
- [ ] Probar sin internet: registrar, volver a conectar y verificar que sincroniza.
- [ ] Probar con el usuario supervisor y con el dueño.

### Puesta en marcha
1. Capacitar al supervisor (15–20 min).
2. **Semana 1:** usar la app en paralelo con su cuaderno/Excel actual.
3. Corregir lo que le resulte incómodo.
4. **Semana 2:** dejar solo la app.

---

## FASE 7 — Mantenimiento

- Respaldos: Supabase los hace automáticamente (revisar en *Database → Backups*).
- Sumar insumos nuevos (pollo, papas, aceite, bolsas) desde la pantalla de inventario.
- Meta siguiente: **recetas** (1 combo = presa + papas + salsa + plato) para descontar varios insumos con una sola venta.
- Subir de plan de Supabase solo si el plan gratis se queda corto.

---

## Resumen del cronograma

| Fase | Duración |
|---|---|
| 0. Entorno | 1 día |
| 1. Proyecto base | 1 día |
| 2. Base de datos | 1–2 días |
| 3. Pantallas | 2–3 semanas |
| 4. PWA + offline | 3–5 días |
| 5. Despliegue | 1 día |
| 6. Pruebas | 1 semana |
| **Total** | **~5–6 semanas** |

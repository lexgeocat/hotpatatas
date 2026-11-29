-- ============================================================
--  Foxpatata · Esquema completo para Supabase  (v3 · robusto + auditoría)
--  Ejecutar TODO este archivo en: Supabase → SQL Editor → New query
--  Es idempotente: puedes volver a ejecutarlo sin romper nada,
--  también sobre una base creada con la versión anterior.
--
--  IMPORTANTE: marca a tu usuario como dueño después de ejecutarlo
--  (ver sección 7). Sin dueño, nadie podrá crear/editar insumos.
-- ============================================================

-- ------------------------------------------------------------
-- 1. TABLAS
-- ------------------------------------------------------------

create table if not exists perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null,
  rol text not null check (rol in ('admin','supervisor'))
);

-- Migración: renombra el rol antiguo 'dueno' a 'admin' y actualiza la restricción
update perfiles set rol = 'admin' where rol = 'dueno';
alter table perfiles drop constraint if exists perfiles_rol_check;
alter table perfiles add constraint perfiles_rol_check check (rol in ('admin','supervisor'));

create table if not exists insumos (
  id bigint generated always as identity primary key,
  nombre text not null unique,
  unidad text not null default 'unidad',
  unidades_por_paquete int not null default 1,
  costo_unitario numeric(10,4) not null default 0,
  precio_reposicion numeric(10,4) not null default 0,
  stock_actual numeric(12,2) not null default 0,
  stock_minimo numeric(12,2) not null default 0
);

create table if not exists fondos (
  id bigint generated always as identity primary key,
  fecha date not null default current_date,
  monto numeric(10,2) not null check (monto > 0),
  nota text
);

create table if not exists compras (
  id bigint generated always as identity primary key,
  fecha date not null default current_date,
  insumo_id bigint references insumos(id),
  unidades numeric(12,2) not null check (unidades > 0),
  costo_total numeric(10,2) not null check (costo_total >= 0),
  usuario_id uuid references auth.users(id) default auth.uid()
);

create table if not exists ventas_diarias (
  id bigint generated always as identity primary key,
  fecha date not null unique default current_date,
  platos_vendidos int not null check (platos_vendidos >= 0),
  total_vendido numeric(10,2) not null check (total_vendido >= 0),
  reserva numeric(10,2) default 0,
  costo_real numeric(10,2) default 0
);

create table if not exists movimientos_inventario (
  id bigint generated always as identity primary key,
  fecha timestamptz default now(),
  insumo_id bigint references insumos(id),
  tipo text check (tipo in ('compra','consumo','ajuste')),
  cantidad numeric(12,2)
);

-- Columnas nuevas (para bases creadas con la versión anterior)
alter table compras add column if not exists client_id uuid;
alter table fondos add column if not exists client_id uuid;
alter table fondos add column if not exists usuario_id uuid references auth.users(id) default auth.uid();
alter table ventas_diarias add column if not exists actualizado_en timestamptz default now();
alter table movimientos_inventario add column if not exists usuario_id uuid default auth.uid();

-- Auditoría (v2): cuándo y quién registró cada cosa. Sirve al panel del dueño.
-- Las filas antiguas se rellenan con su fecha; las nuevas usan now().
alter table compras add column if not exists creado_en timestamptz;
alter table fondos add column if not exists creado_en timestamptz;
update compras set creado_en = fecha::timestamptz where creado_en is null;
update fondos set creado_en = fecha::timestamptz where creado_en is null;
alter table compras alter column creado_en set default now();
alter table fondos alter column creado_en set default now();
alter table ventas_diarias add column if not exists usuario_id uuid references auth.users(id);

-- Normaliza datos antiguos y endurece restricciones
update insumos set
  unidad = coalesce(unidad, 'unidad'),
  unidades_por_paquete = coalesce(unidades_por_paquete, 1),
  costo_unitario = coalesce(costo_unitario, 0),
  precio_reposicion = coalesce(precio_reposicion, 0),
  stock_actual = coalesce(stock_actual, 0),
  stock_minimo = coalesce(stock_minimo, 0)
where unidad is null or unidades_por_paquete is null or costo_unitario is null
   or precio_reposicion is null or stock_actual is null or stock_minimo is null;

alter table insumos
  alter column unidad set not null,
  alter column unidades_por_paquete set not null,
  alter column costo_unitario set not null,
  alter column precio_reposicion set not null,
  alter column stock_actual set not null,
  alter column stock_minimo set not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'insumos_valores_validos') then
    alter table insumos add constraint insumos_valores_validos check (
      unidades_por_paquete > 0 and costo_unitario >= 0
      and precio_reposicion >= 0 and stock_minimo >= 0
    );
  end if;
end $$;

-- client_id: idempotencia (un reintento offline nunca duplica una compra/fondo)
create unique index if not exists uq_compras_client_id on compras (client_id);
create unique index if not exists uq_fondos_client_id on fondos (client_id);

create index if not exists idx_compras_fecha on compras (fecha desc);
create index if not exists idx_compras_insumo on compras (insumo_id);
create index if not exists idx_fondos_fecha on fondos (fecha desc);
create index if not exists idx_movimientos_insumo on movimientos_inventario (insumo_id);
create index if not exists idx_ventas_fecha on ventas_diarias (fecha desc);

-- ------------------------------------------------------------
-- 2. ROLES
-- ------------------------------------------------------------

drop function if exists es_dueno();
create or replace function es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and rol = 'admin')
$$;

revoke all on function es_admin() from public, anon;
grant execute on function es_admin() to authenticated;

-- ------------------------------------------------------------
-- 3. AUTOMATIZAR STOCK Y COSTO (triggers y funciones)
--    Todas son SECURITY DEFINER: el supervisor no puede tocar las tablas
--    directamente, solo a través de estas operaciones controladas.
-- ------------------------------------------------------------

-- Al registrar una compra: sube stock y recalcula costo promedio ponderado
create or replace function aplicar_compra() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  i insumos%rowtype;
  v_base numeric;
begin
  select * into i from insumos where id = new.insumo_id for update;
  if not found then
    raise exception 'El insumo % no existe', new.insumo_id;
  end if;

  v_base := greatest(i.stock_actual, 0);

  update insumos set
    costo_unitario = (v_base * i.costo_unitario + new.costo_total) / (v_base + new.unidades),
    stock_actual = i.stock_actual + new.unidades
  where id = new.insumo_id;

  insert into movimientos_inventario (insumo_id, tipo, cantidad)
  values (new.insumo_id, 'compra', new.unidades);

  return new;
end $$;

drop trigger if exists trg_compra on compras;
create trigger trg_compra after insert on compras
for each row execute function aplicar_compra();

-- El insumo "Platos desechables" es de sistema: el cierre depende de él.
create or replace function proteger_insumo_platos() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    -- El admin puede eliminar cualquier insumo, incluido el de sistema.
    return old;
  end if;

  if old.nombre = 'Platos desechables' and new.nombre is distinct from old.nombre and auth.uid() is not null and not es_admin() then
    raise exception 'El insumo "Platos desechables" es del sistema y no se puede renombrar';
  end if;
  return new;
end $$;

drop trigger if exists trg_proteger_platos on insumos;
create trigger trg_proteger_platos before update or delete on insumos
for each row execute function proteger_insumo_platos();

-- Cierre del día: guarda venta, reserva y costo real, descuenta platos.
-- Si el día ya tenía cierre, lo actualiza, ajusta el stock por la DIFERENCIA y
-- conserva los precios con los que se cerró originalmente (no reescribe historia).
-- Es idempotente: enviar dos veces los mismos datos no vuelve a descontar stock.
create or replace function registrar_cierre(p_fecha date, p_platos int, p_total numeric)
returns void language plpgsql security definer set search_path = public as $$
declare
  i insumos%rowtype;
  v_prev ventas_diarias%rowtype;
  v_existe boolean;
  v_previos int := 0;
  v_reserva_u numeric;
  v_costo_u numeric;
  v_delta int;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión';
  end if;
  if p_fecha is null then
    raise exception 'La fecha es obligatoria';
  end if;
  if p_fecha > (now() at time zone 'America/La_Paz')::date then
    raise exception 'No se puede registrar un cierre con fecha futura';
  end if;
  if p_platos is null or p_platos < 0 then
    raise exception 'Los platos vendidos deben ser un número entero mayor o igual a 0';
  end if;
  if p_total is null or p_total < 0 then
    raise exception 'El total vendido no puede ser negativo';
  end if;

  -- Se bloquea primero el insumo: serializa todos los cierres y evita
  -- descuentos dobles si dos dispositivos cierran el mismo día a la vez.
  select * into i from insumos where nombre = 'Platos desechables' for update;
  if not found then
    insert into insumos (nombre, unidades_por_paquete, costo_unitario, precio_reposicion, stock_actual, stock_minimo)
    values ('Platos desechables', 400, 0.41, 0.50, 400, 100)
    on conflict (nombre) do nothing;
    select * into i from insumos where nombre = 'Platos desechables' for update;
  end if;
  if not found then
    raise exception 'Falta el insumo "Platos desechables" en el inventario';
  end if;

  select * into v_prev from ventas_diarias where fecha = p_fecha for update;
  v_existe := found;
  if v_existe then
    v_previos := v_prev.platos_vendidos;
  end if;

  if v_existe and v_previos > 0 then
    v_reserva_u := v_prev.reserva / v_previos;
    v_costo_u := v_prev.costo_real / v_previos;
  else
    v_reserva_u := i.precio_reposicion;
    v_costo_u := i.costo_unitario;
  end if;

  v_delta := p_platos - v_previos;

  insert into ventas_diarias (fecha, platos_vendidos, total_vendido, reserva, costo_real, usuario_id)
  values (p_fecha, p_platos, p_total,
          round(p_platos * v_reserva_u, 2),
          round(p_platos * v_costo_u, 2),
          auth.uid())
  on conflict (fecha) do update set
    platos_vendidos = excluded.platos_vendidos,
    total_vendido   = excluded.total_vendido,
    reserva         = excluded.reserva,
    costo_real      = excluded.costo_real,
    usuario_id      = auth.uid(),
    actualizado_en  = now();

  if v_delta <> 0 then
    update insumos set stock_actual = stock_actual - v_delta where id = i.id;

    insert into movimientos_inventario (insumo_id, tipo, cantidad)
    values (i.id, 'consumo', -v_delta);
  end if;
end $$;

-- Ajuste manual de inventario (conteo físico): deja el stock en el valor indicado
create or replace function ajustar_stock(p_insumo_id bigint, p_stock_nuevo numeric)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_actual numeric;
  v_delta numeric;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión';
  end if;
  if p_stock_nuevo is null or p_stock_nuevo < 0 then
    raise exception 'El stock debe ser un número mayor o igual a 0';
  end if;

  select stock_actual into v_actual
  from insumos
  where id = p_insumo_id
  for update;

  if not found then
    raise exception 'El insumo % no existe', p_insumo_id;
  end if;

  v_delta := p_stock_nuevo - v_actual;
  if v_delta = 0 then
    return;
  end if;

  update insumos set stock_actual = p_stock_nuevo where id = p_insumo_id;

  insert into movimientos_inventario (insumo_id, tipo, cantidad)
  values (p_insumo_id, 'ajuste', v_delta);
end $$;

-- Por defecto Postgres permite ejecutar funciones a PUBLIC (incluye anon): se cierra.
revoke all on function registrar_cierre(date, int, numeric) from public, anon;
revoke all on function ajustar_stock(bigint, numeric) from public, anon;
grant execute on function registrar_cierre(date, int, numeric) to authenticated;
grant execute on function ajustar_stock(bigint, numeric) to authenticated;

-- ------------------------------------------------------------
-- 4. VISTAS DE REPORTES
-- ------------------------------------------------------------

create or replace view reporte_diario with (security_invoker = true) as
select fecha, platos_vendidos, total_vendido, reserva, costo_real,
       reserva - costo_real as diferencia
from ventas_diarias
order by fecha desc;

create or replace view reporte_semanal with (security_invoker = true) as
select date_trunc('week', fecha)::date as semana,
       sum(platos_vendidos) platos, sum(total_vendido) vendido,
       sum(reserva) reserva, sum(costo_real) costo,
       sum(reserva - costo_real) diferencia
from ventas_diarias group by 1 order by 1 desc;

create or replace view reporte_mensual with (security_invoker = true) as
select date_trunc('month', fecha)::date as mes,
       sum(platos_vendidos) platos, sum(total_vendido) vendido,
       sum(reserva) reserva, sum(costo_real) costo,
       sum(reserva - costo_real) diferencia
from ventas_diarias group by 1 order by 1 desc;

-- Totales históricos calculados en el servidor (sin límites de filas en el cliente).
-- saldo_disponible = fondos entregados + reserva acumulada − compras.
-- Si tu operación usa otra regla, cámbiala SOLO aquí.
create or replace view resumen_general with (security_invoker = true) as
with f as (select coalesce(sum(monto), 0) as total from fondos),
     c as (select coalesce(sum(costo_total), 0) as total from compras),
     v as (
       select coalesce(sum(total_vendido), 0) as vendido,
              coalesce(sum(reserva), 0) as reserva,
              coalesce(sum(costo_real), 0) as costo
       from ventas_diarias
     )
select f.total as total_fondos,
       c.total as total_compras,
       v.vendido as total_vendido,
       v.reserva as reserva_acumulada,
       v.costo as costo_acumulado,
       v.reserva - v.costo as diferencia_acumulada,
       f.total + v.reserva - c.total as saldo_disponible
from f, c, v;

-- Actividad reciente (v2): qué registró cada usuario y cuándo (compras, fondos, cierres, ajustes).
-- security_invoker: respeta RLS; el dueño ve los nombres de todos (perfiles).
create or replace view actividad_reciente with (security_invoker = true) as
select 'compra'::text as tipo, c.id as ref_id, c.creado_en as momento, c.usuario_id,
       p.nombre as usuario_nombre, coalesce(i.nombre, 'Insumo') as detalle,
       c.unidades::numeric as cantidad, c.costo_total::numeric as monto, c.fecha as fecha_registro
from compras c
left join insumos i on i.id = c.insumo_id
left join perfiles p on p.id = c.usuario_id
union all
select 'fondo', f.id, f.creado_en, f.usuario_id,
       p.nombre, coalesce(f.nota, 'Entrega de fondos'),
       null::numeric, f.monto::numeric, f.fecha
from fondos f
left join perfiles p on p.id = f.usuario_id
union all
select 'cierre', v.id, v.actualizado_en, v.usuario_id,
       p.nombre, 'Cierre del día',
       v.platos_vendidos::numeric, v.total_vendido::numeric, v.fecha
from ventas_diarias v
left join perfiles p on p.id = v.usuario_id
union all
select 'ajuste', m.id, m.fecha, m.usuario_id,
       p.nombre, coalesce(i.nombre, 'Insumo'),
       m.cantidad::numeric, null::numeric, (m.fecha at time zone 'America/La_Paz')::date
from movimientos_inventario m
left join insumos i on i.id = m.insumo_id
left join perfiles p on p.id = m.usuario_id
where m.tipo = 'ajuste';

grant select on reporte_diario, reporte_semanal, reporte_mensual, resumen_general, actividad_reciente to authenticated;

-- ------------------------------------------------------------
-- 5. SEGURIDAD (RLS) — obligatorio
--    Dueño: todo.  Supervisor: leer, registrar compras/fondos y operar
--    cierres/ajustes mediante las funciones. No puede editar precios,
--    crear/borrar insumos ni alterar el historial.
-- ------------------------------------------------------------

alter table perfiles enable row level security;
alter table insumos enable row level security;
alter table fondos enable row level security;
alter table compras enable row level security;
alter table ventas_diarias enable row level security;
alter table movimientos_inventario enable row level security;

-- Elimina las políticas permisivas de la versión anterior
drop policy if exists "acceso_auth" on insumos;
drop policy if exists "acceso_auth" on fondos;
drop policy if exists "acceso_auth" on compras;
drop policy if exists "acceso_auth" on ventas_diarias;
drop policy if exists "acceso_auth" on movimientos_inventario;
drop policy if exists "perfil_propio" on perfiles;

-- perfiles
drop policy if exists "perfiles_select" on perfiles;
create policy "perfiles_select" on perfiles for select to authenticated
  using (id = auth.uid() or es_admin());

-- insumos
drop policy if exists "insumos_select" on insumos;
drop policy if exists "insumos_insert" on insumos;
drop policy if exists "insumos_update" on insumos;
drop policy if exists "insumos_delete" on insumos;
create policy "insumos_select" on insumos for select to authenticated using (true);
create policy "insumos_insert" on insumos for insert to authenticated with check (es_admin());
create policy "insumos_update" on insumos for update to authenticated
  using (es_admin()) with check (es_admin());
create policy "insumos_delete" on insumos for delete to authenticated using (es_admin());

-- fondos
drop policy if exists "fondos_select" on fondos;
drop policy if exists "fondos_insert" on fondos;
drop policy if exists "fondos_update" on fondos;
drop policy if exists "fondos_delete" on fondos;
create policy "fondos_select" on fondos for select to authenticated using (true);
create policy "fondos_insert" on fondos for insert to authenticated
  with check (usuario_id = auth.uid());
create policy "fondos_update" on fondos for update to authenticated
  using (es_admin()) with check (es_admin());
create policy "fondos_delete" on fondos for delete to authenticated using (es_admin());

-- compras: solo lectura e inserción (borrar/editar descuadraría el stock; se corrige con un ajuste)
drop policy if exists "compras_select" on compras;
drop policy if exists "compras_insert" on compras;
create policy "compras_select" on compras for select to authenticated using (true);
create policy "compras_insert" on compras for insert to authenticated
  with check (usuario_id = auth.uid());

-- ventas_diarias y movimientos: solo lectura directa; se escriben vía funciones/triggers
drop policy if exists "ventas_select" on ventas_diarias;
create policy "ventas_select" on ventas_diarias for select to authenticated using (true);

drop policy if exists "movimientos_select" on movimientos_inventario;
create policy "movimientos_select" on movimientos_inventario for select to authenticated using (true);

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ------------------------------------------------------------
-- 6. DATOS INICIALES
-- ------------------------------------------------------------

insert into insumos (nombre, unidades_por_paquete, costo_unitario, precio_reposicion, stock_actual, stock_minimo)
values ('Platos desechables', 400, 0.41, 0.50, 400, 100)
on conflict (nombre) do nothing;

-- ------------------------------------------------------------
-- 7. PERFILES DE USUARIO
-- ------------------------------------------------------------
-- Cada usuario nuevo recibe el perfil "supervisor". Marca al dueño con:
--   update perfiles set rol = 'admin', nombre = 'Dueño' where id = 'UUID_DEL_DUENO';

create or replace function crear_perfil_nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfiles (id, nombre, rol)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1)),
    'supervisor'
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists trg_nuevo_usuario on auth.users;
create trigger trg_nuevo_usuario after insert on auth.users
for each row execute function crear_perfil_nuevo_usuario();

insert into perfiles (id, nombre, rol)
select id,
       coalesce(raw_user_meta_data->>'nombre', split_part(email, '@', 1)),
       'supervisor'
from auth.users
on conflict (id) do nothing;

-- ------------------------------------------------------------
-- 8. VERIFICACIÓN RÁPIDA (opcional)
-- ------------------------------------------------------------
-- select * from insumos;
-- select * from resumen_general;
-- select id, nombre, rol from perfiles;


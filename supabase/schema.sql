-- ============================================================
--  Foxpatata · Esquema completo para Supabase
--  Ejecutar TODO este archivo en: Supabase → SQL Editor → New query
--  Es idempotente: puedes volver a ejecutarlo sin romper nada.
-- ============================================================

-- ------------------------------------------------------------
-- 1. TABLAS
-- ------------------------------------------------------------

-- Perfiles ligados al login de Supabase
create table if not exists perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null,
  rol text not null check (rol in ('dueno','supervisor'))
);

create table if not exists insumos (
  id bigint generated always as identity primary key,
  nombre text not null unique,
  unidad text default 'unidad',
  unidades_por_paquete int default 1,
  costo_unitario numeric(10,4) default 0,
  precio_reposicion numeric(10,4) default 0,
  stock_actual numeric(12,2) default 0,
  stock_minimo numeric(12,2) default 0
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

create index if not exists idx_compras_fecha on compras (fecha desc);
create index if not exists idx_compras_insumo on compras (insumo_id);
create index if not exists idx_movimientos_insumo on movimientos_inventario (insumo_id);
create index if not exists idx_ventas_fecha on ventas_diarias (fecha desc);

-- ------------------------------------------------------------
-- 2. AUTOMATIZAR STOCK Y COSTO (triggers y funciones)
-- ------------------------------------------------------------

-- Al registrar una compra: sube stock y recalcula costo promedio ponderado
create or replace function aplicar_compra() returns trigger
language plpgsql as $$
declare
  i insumos%rowtype;
begin
  select * into i from insumos where id = new.insumo_id for update;
  if not found then
    raise exception 'El insumo % no existe', new.insumo_id;
  end if;

  update insumos set
    costo_unitario = (greatest(i.stock_actual, 0) * i.costo_unitario + new.costo_total)
                     / (greatest(i.stock_actual, 0) + new.unidades),
    stock_actual = i.stock_actual + new.unidades
  where id = new.insumo_id;

  insert into movimientos_inventario (insumo_id, tipo, cantidad)
  values (new.insumo_id, 'compra', new.unidades);

  return new;
end $$;

drop trigger if exists trg_compra on compras;
create trigger trg_compra after insert on compras
for each row execute function aplicar_compra();

-- Cierre del día: guarda venta, reserva y costo real, descuenta platos.
-- Si el día ya tenía cierre, lo actualiza y ajusta el stock por la diferencia.
create or replace function registrar_cierre(p_fecha date, p_platos int, p_total numeric)
returns void language plpgsql as $$
declare
  i insumos%rowtype;
  v_previos int := 0;
  v_delta int;
begin
  if p_platos is null or p_platos < 0 then
    raise exception 'Los platos vendidos deben ser un número entero mayor o igual a 0';
  end if;
  if p_total is null or p_total < 0 then
    raise exception 'El total vendido no puede ser negativo';
  end if;

  select * into i from insumos where nombre = 'Platos desechables' for update;
  if not found then
    raise exception 'Falta el insumo "Platos desechables" en el inventario';
  end if;

  select platos_vendidos into v_previos
  from ventas_diarias
  where fecha = p_fecha;

  v_delta := p_platos - coalesce(v_previos, 0);

  insert into ventas_diarias (fecha, platos_vendidos, total_vendido, reserva, costo_real)
  values (p_fecha, p_platos, p_total,
          p_platos * i.precio_reposicion,
          p_platos * i.costo_unitario)
  on conflict (fecha) do update set
    platos_vendidos = excluded.platos_vendidos,
    total_vendido   = excluded.total_vendido,
    reserva         = excluded.reserva,
    costo_real      = excluded.costo_real;

  update insumos set stock_actual = stock_actual - v_delta where id = i.id;

  if v_delta <> 0 then
    insert into movimientos_inventario (insumo_id, tipo, cantidad)
    values (i.id, 'consumo', -v_delta);
  end if;
end $$;

-- Ajuste manual de inventario (conteo físico): deja el stock en el valor indicado
create or replace function ajustar_stock(p_insumo_id bigint, p_stock_nuevo numeric)
returns void language plpgsql as $$
declare
  v_actual numeric;
  v_delta numeric;
begin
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

  update insumos set stock_actual = p_stock_nuevo where id = p_insumo_id;

  insert into movimientos_inventario (insumo_id, tipo, cantidad)
  values (p_insumo_id, 'ajuste', v_delta);
end $$;

-- ------------------------------------------------------------
-- 3. VISTAS DE REPORTES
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

grant select on reporte_diario, reporte_semanal, reporte_mensual to authenticated;

-- ------------------------------------------------------------
-- 4. SEGURIDAD (RLS) — obligatorio
-- ------------------------------------------------------------

alter table perfiles enable row level security;
alter table insumos enable row level security;
alter table fondos enable row level security;
alter table compras enable row level security;
alter table ventas_diarias enable row level security;
alter table movimientos_inventario enable row level security;

-- MVP: cualquier usuario logueado puede leer/escribir
drop policy if exists "acceso_auth" on insumos;
create policy "acceso_auth" on insumos for all to authenticated using (true) with check (true);

drop policy if exists "acceso_auth" on fondos;
create policy "acceso_auth" on fondos for all to authenticated using (true) with check (true);

drop policy if exists "acceso_auth" on compras;
create policy "acceso_auth" on compras for all to authenticated using (true) with check (true);

drop policy if exists "acceso_auth" on ventas_diarias;
create policy "acceso_auth" on ventas_diarias for all to authenticated using (true) with check (true);

drop policy if exists "acceso_auth" on movimientos_inventario;
create policy "acceso_auth" on movimientos_inventario for all to authenticated using (true) with check (true);

drop policy if exists "perfil_propio" on perfiles;
create policy "perfil_propio" on perfiles for select to authenticated using (true);

-- Permisos explícitos (Supabase ya los otorga por defecto, esto es por si acaso)
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ------------------------------------------------------------
-- 5. DATOS INICIALES
-- ------------------------------------------------------------

insert into insumos (nombre, unidades_por_paquete, costo_unitario, precio_reposicion, stock_actual, stock_minimo)
values ('Platos desechables', 400, 0.41, 0.50, 400, 100)
on conflict (nombre) do nothing;

-- ------------------------------------------------------------
-- 6. PERFILES DE USUARIO (opcional pero recomendado)
-- ------------------------------------------------------------
-- Crea automáticamente un perfil "supervisor" para cada usuario nuevo.
-- Luego, para el dueño, cambia su rol desde el SQL Editor:
--   update perfiles set rol = 'dueno', nombre = 'Dueño' where id = 'UUID_DEL_DUENO';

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

-- Rellena perfiles para usuarios que ya existían antes de este script
insert into perfiles (id, nombre, rol)
select id,
       coalesce(raw_user_meta_data->>'nombre', split_part(email, '@', 1)),
       'supervisor'
from auth.users
on conflict (id) do nothing;

-- ------------------------------------------------------------
-- 7. VERIFICACIÓN RÁPIDA (opcional)
-- ------------------------------------------------------------
-- select * from insumos;
-- select * from reporte_diario;
-- select id, nombre, rol from perfiles;

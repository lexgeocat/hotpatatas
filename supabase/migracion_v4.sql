-- ============================================================
--  Foxpatata · Migración v4 · Descuento diario por insumo
--  Ejecutar TODO en: Supabase → SQL Editor → New query.
--  Es idempotente: se puede volver a ejecutar sin romper nada.
--
--  Qué cambia:
--   · Cada insumo dice cuánto se gasta por plato vendido (consumo_por_plato).
--   · El cierre del día descuenta TODOS los insumos gastados, a su precio
--     de "descontar" (reserva) y a su costo real, y guarda ese detalle.
--   · Reserva − costo real = margen (ganancia sobre insumos).
-- ============================================================

-- 1. Cuánto se gasta de cada insumo por plato vendido (0 = no depende de los platos)
alter table insumos add column if not exists consumo_por_plato numeric(10,4) not null default 0;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'insumos_consumo_valido') then
    alter table insumos add constraint insumos_consumo_valido check (consumo_por_plato >= 0);
  end if;
end $$;

-- 2. Detalle de cada cierre: qué insumos se gastaron y a qué precios (no reescribe historia)
create table if not exists cierre_consumos (
  id bigint generated always as identity primary key,
  fecha date not null,
  insumo_id bigint not null references insumos(id),
  cantidad numeric(12,2) not null check (cantidad > 0),
  reserva_unit numeric(10,4) not null default 0,
  costo_unit numeric(10,4) not null default 0,
  unique (fecha, insumo_id)
);

alter table cierre_consumos enable row level security;
drop policy if exists "consumos_select" on cierre_consumos;
create policy "consumos_select" on cierre_consumos for select to authenticated using (true);
grant select on cierre_consumos to authenticated;

-- 3. "Platos desechables" deja de ser un insumo especial: pasa a ser "Platos normales"
drop function if exists proteger_insumo_platos() cascade;

update insumos
   set nombre = 'Platos normales', consumo_por_plato = 1
 where nombre = 'Platos desechables'
   and not exists (select 1 from insumos where nombre = 'Platos normales');

-- Cierres anteriores a esta versión: se registran como consumo de platos con sus precios de entonces
insert into cierre_consumos (fecha, insumo_id, cantidad, reserva_unit, costo_unit)
select v.fecha, i.id, v.platos_vendidos,
       round(v.reserva / v.platos_vendidos, 4), round(v.costo_real / v.platos_vendidos, 4)
from ventas_diarias v
join insumos i on i.nombre = 'Platos normales'
where v.platos_vendidos > 0
on conflict (fecha, insumo_id) do nothing;

-- 4. Cierre del día. p_consumos = [{"insumo_id": 1, "cantidad": 35}, ...]
--    Si no se envía, se usa consumo_por_plato × platos. Es idempotente: ajusta el stock
--    solo por la DIFERENCIA con el cierre previo de esa fecha y conserva sus precios.
drop function if exists registrar_cierre(date, int, numeric);

create or replace function registrar_cierre(
  p_fecha date, p_platos int, p_total numeric, p_consumos jsonb default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_lista jsonb;
  r record;
  v_ru numeric;
  v_cu numeric;
  v_delta numeric;
  v_reserva numeric := 0;
  v_costo numeric := 0;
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

  -- Un cierre a la vez: evita descuentos dobles si dos celulares cierran el mismo día.
  perform pg_advisory_xact_lock(hashtext('foxpatata_cierre'));

  v_lista := coalesce(p_consumos, (
    select coalesce(jsonb_agg(jsonb_build_object('insumo_id', id, 'cantidad', round(consumo_por_plato * p_platos, 2))), '[]'::jsonb)
    from insumos where consumo_por_plato > 0
  ));
  if jsonb_typeof(v_lista) <> 'array' then
    raise exception 'La lista de insumos gastados no es válida';
  end if;

  for r in
    select i.id, i.precio_reposicion, i.costo_unitario,
           round(coalesce(n.cantidad, 0), 2) as nueva,
           c.cantidad as previa, c.reserva_unit as c_ru, c.costo_unit as c_cu
    from insumos i
    left join (
      select (e->>'insumo_id')::bigint as insumo_id, sum((e->>'cantidad')::numeric) as cantidad
      from jsonb_array_elements(v_lista) e
      group by 1
      having sum((e->>'cantidad')::numeric) > 0
    ) n on n.insumo_id = i.id
    left join cierre_consumos c on c.fecha = p_fecha and c.insumo_id = i.id
    where n.insumo_id is not null or c.insumo_id is not null
    order by i.id
    for update of i
  loop
    -- Si ese día ya se había gastado este insumo, se conservan los precios de entonces.
    if r.previa is not null then
      v_ru := r.c_ru;
      v_cu := r.c_cu;
    else
      v_ru := r.precio_reposicion;
      v_cu := r.costo_unitario;
    end if;

    if r.nueva > 0 then
      insert into cierre_consumos (fecha, insumo_id, cantidad, reserva_unit, costo_unit)
      values (p_fecha, r.id, r.nueva, v_ru, v_cu)
      on conflict (fecha, insumo_id) do update set cantidad = excluded.cantidad;
      v_reserva := v_reserva + r.nueva * v_ru;
      v_costo := v_costo + r.nueva * v_cu;
    else
      delete from cierre_consumos where fecha = p_fecha and insumo_id = r.id;
    end if;

    v_delta := r.nueva - coalesce(r.previa, 0);
    if v_delta <> 0 then
      update insumos set stock_actual = stock_actual - v_delta where id = r.id;
      insert into movimientos_inventario (insumo_id, tipo, cantidad)
      values (r.id, 'consumo', -v_delta);
    end if;
  end loop;

  insert into ventas_diarias (fecha, platos_vendidos, total_vendido, reserva, costo_real, usuario_id)
  values (p_fecha, p_platos, p_total, round(v_reserva, 2), round(v_costo, 2), auth.uid())
  on conflict (fecha) do update set
    platos_vendidos = excluded.platos_vendidos,
    total_vendido   = excluded.total_vendido,
    reserva         = excluded.reserva,
    costo_real      = excluded.costo_real,
    usuario_id      = auth.uid(),
    actualizado_en  = now();
end $$;

-- 5. Borrar un cierre: todos los insumos gastados vuelven al stock
drop function if exists eliminar_cierre(date);

create or replace function eliminar_cierre(p_fecha date)
returns void language plpgsql security definer set search_path = public as $$
declare
  r record;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión';
  end if;
  if p_fecha is null then
    raise exception 'La fecha es obligatoria';
  end if;

  perform pg_advisory_xact_lock(hashtext('foxpatata_cierre'));

  for r in select insumo_id, cantidad from cierre_consumos where fecha = p_fecha order by insumo_id loop
    update insumos set stock_actual = stock_actual + r.cantidad where id = r.insumo_id;
    insert into movimientos_inventario (insumo_id, tipo, cantidad)
    values (r.insumo_id, 'consumo', r.cantidad);
  end loop;

  delete from cierre_consumos where fecha = p_fecha;
  delete from ventas_diarias where fecha = p_fecha;
end $$;

revoke all on function registrar_cierre(date, int, numeric, jsonb) from public, anon;
revoke all on function eliminar_cierre(date) from public, anon;
grant execute on function registrar_cierre(date, int, numeric, jsonb) to authenticated;
grant execute on function eliminar_cierre(date) to authenticated;

-- ------------------------------------------------------------
-- 6. OPCIONAL · Carga inicial de insumos (1 paquete de cada uno como stock)
--    Puedes borrar este bloque y cargarlos desde la app (pestaña Stock).
--    Columnas: nombre, unidad, unidades por paquete, precio del paquete,
--    descontar por unidad, gasto por plato vendido.
--    Falta "Antigrasa": agrégalo desde la app con su precio de paquete.
-- ------------------------------------------------------------
insert into insumos (nombre, unidad, unidades_por_paquete, costo_unitario, precio_reposicion, stock_actual, stock_minimo, consumo_por_plato)
select nombre, unidad, u, precio / u, descontar, u, ceil(u * 0.2), consumo
from (values
  ('Platos normales',    'unidad',          400, 165.00,  0.50, 1),
  ('Platos grandes',     'unidad',          100,  80.00,  0.90, 0),
  ('Brochetas',          'unidad',           10,  50.00,  7.00, 0),
  ('Mondadientes',       'unidad',           25,  26.00,  2.00, 0),
  ('Virulana',           'unidad',           12,  50.00,  6.00, 0),
  ('Guantes',            'par',             100,  48.00,  2.00, 0),
  ('Gorros quirúrgicos', 'unidad',          100,  25.00,  0.50, 0),
  ('Ace',                'unidad',           15, 125.00, 15.00, 0),
  ('Vasos',              'unidad',           10,  65.00,  8.00, 0),
  ('Detergente',         'botellón 500 ml',  10, 135.00, 15.00, 0)
) as t(nombre, unidad, u, precio, descontar, consumo)
on conflict (nombre) do nothing;

notify pgrst, 'reload schema';

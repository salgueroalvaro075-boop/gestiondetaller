-- =====================================================================
-- SISTEMA DE GESTIÓN DE TALLER DE CAMIONES  ·  schema.sql
-- Pegar UNA vez en: Supabase → SQL Editor → New query → Run
-- Crea tablas, relaciones, triggers, seguridad (RLS) y el bucket privado.
-- Se puede volver a ejecutar sin perder datos (no borra tablas): sirve tanto
-- para instalar desde cero como para ACTUALIZAR una base ya creada.
-- =====================================================================

-- =====================================================================
-- 1. TABLAS
-- =====================================================================

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  email       text,
  role        text not null default 'tecnico'
              check (role in ('admin','jefe_taller','recepcionista','tecnico')),
  specialty   text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.clients (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (length(trim(name)) > 0),
  document_id  text,
  phone        text,
  email        text,
  address      text,
  notes        text,
  created_by   uuid references public.profiles(id),
  created_at   timestamptz not null default now(),
  updated_by   uuid references public.profiles(id),
  updated_at   timestamptz not null default now()
);

create table if not exists public.trucks (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients(id),
  plate       text not null check (length(trim(plate)) > 0),
  brand       text not null,
  model       text not null,
  year        integer check (year is null or (year between 1950 and 2100)),
  truck_type  text,
  mileage     integer check (mileage is null or mileage >= 0),
  notes       text,
  created_by  uuid references public.profiles(id),
  created_at  timestamptz not null default now(),
  updated_by  uuid references public.profiles(id),
  updated_at  timestamptz not null default now()
);

create table if not exists public.work_orders (
  id                  uuid primary key default gen_random_uuid(),
  order_number        integer generated always as identity unique,
  entry_date          date not null default current_date,
  client_id           uuid not null references public.clients(id),
  truck_id            uuid not null references public.trucks(id),
  entry_mileage       integer check (entry_mileage is null or entry_mileage >= 0),
  reported_problem    text not null check (length(trim(reported_problem)) > 0),
  initial_diagnosis   text,
  priority            text not null default 'media'
                      check (priority in ('baja','media','alta','urgente')),
  estimated_delivery  date,
  status              text not null default 'pendiente_planificacion'
                      check (status in ('pendiente_planificacion','en_diagnostico','pendiente_autorizacion',
                                        'en_reparacion','en_espera_repuestos','en_revision_final',
                                        'finalizada','entregada','cancelada')),
  notes               text,
  finished_at         timestamptz,
  delivered_at        timestamptz,
  created_by          uuid references public.profiles(id),
  created_at          timestamptz not null default now(),
  updated_by          uuid references public.profiles(id),
  updated_at          timestamptz not null default now()
);

create table if not exists public.work_items (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.work_orders(id),
  description     text not null check (length(trim(description)) > 0),
  specialty       text,
  priority        text not null default 'media'
                  check (priority in ('baja','media','alta','urgente')),
  status          text not null default 'pendiente_asignacion'
                  check (status in ('pendiente_asignacion','asignado','en_proceso','en_espera','finalizado','rechazado')),
  estimated_date  date,
  notes           text,
  result          text,
  finished_at     timestamptz,
  created_by      uuid references public.profiles(id),
  created_at      timestamptz not null default now(),
  updated_by      uuid references public.profiles(id),
  updated_at      timestamptz not null default now()
);

create table if not exists public.work_assignments (
  id                uuid primary key default gen_random_uuid(),
  work_item_id      uuid not null references public.work_items(id),
  technician_id     uuid not null references public.profiles(id),
  status            text not null default 'asignado'
                    check (status in ('asignado','en_proceso','en_espera','finalizado','rechazado')),
  assigned_by       uuid references public.profiles(id),
  assigned_at       timestamptz not null default now(),
  started_at        timestamptz,
  finished_at       timestamptz,
  technician_notes  text,
  result            text,
  is_active         boolean not null default true,
  removed_at        timestamptz,
  removed_by        uuid references public.profiles(id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table if not exists public.repair_reports (
  id                   uuid primary key default gen_random_uuid(),
  order_id             uuid not null unique references public.work_orders(id),
  diagnosis_performed  text,
  final_observations   text,
  recommendations      text,
  completed_date       date,
  created_by           uuid references public.profiles(id),
  created_at           timestamptz not null default now(),
  updated_by           uuid references public.profiles(id),
  updated_at           timestamptz not null default now()
);

create table if not exists public.parts_used (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references public.work_orders(id),
  work_item_id   uuid not null references public.work_items(id),
  technician_id  uuid references public.profiles(id),
  description    text not null check (length(trim(description)) > 0),
  quantity       numeric(12,2) not null check (quantity > 0),
  unit_price     numeric(14,2) check (unit_price is null or unit_price >= 0),
  amount         numeric(14,2) generated always as (round(quantity * coalesce(unit_price, 0), 2)) stored,
  created_by     uuid references public.profiles(id),
  created_at     timestamptz not null default now(),
  updated_by     uuid references public.profiles(id),
  updated_at     timestamptz not null default now()
);

create table if not exists public.quotes (
  id              uuid primary key default gen_random_uuid(),
  quote_number    integer generated always as identity unique,
  order_id        uuid not null references public.work_orders(id),
  status          text not null default 'borrador'
                  check (status in ('borrador','enviada','aprobada','rechazada')),
  labor_subtotal  numeric(14,2) not null default 0,
  parts_subtotal  numeric(14,2) not null default 0,
  total           numeric(14,2) not null default 0,
  notes           text,
  created_by      uuid references public.profiles(id),
  created_at      timestamptz not null default now(),
  updated_by      uuid references public.profiles(id),
  updated_at      timestamptz not null default now()
);

create table if not exists public.quote_items (
  id           uuid primary key default gen_random_uuid(),
  quote_id     uuid not null references public.quotes(id),
  item_type    text not null check (item_type in ('mano_obra','repuesto')),
  description  text not null check (length(trim(description)) > 0),
  quantity     numeric(12,2) not null check (quantity > 0),
  unit_price   numeric(14,2) not null check (unit_price >= 0),
  amount       numeric(14,2) generated always as (round(quantity * unit_price, 2)) stored,
  created_at   timestamptz not null default now()
);

create table if not exists public.payments (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.work_orders(id),
  payment_date  date not null default current_date,
  amount        numeric(14,2) not null check (amount > 0),
  method        text not null check (method in ('efectivo','transferencia','tarjeta','cheque','deposito','otro')),
  reference     text,
  notes         text,
  created_by    uuid not null default auth.uid() references public.profiles(id),
  created_at    timestamptz not null default now()
);

create table if not exists public.attachments (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid references public.work_orders(id),
  work_item_id  uuid references public.work_items(id),
  doc_type      text not null default 'tecnico'
                check (doc_type in ('tecnico','manual','pdf','orden','otro')),
  file_name     text not null,
  storage_path  text not null unique,
  mime_type     text,
  size_bytes    bigint,
  description   text,
  uploaded_by   uuid not null default auth.uid() references public.profiles(id),
  created_at    timestamptz not null default now()
);

-- =====================================================================
-- 1b. AJUSTES DE VERSIÓN (columnas nuevas; no borran datos)
-- =====================================================================
alter table public.profiles   add column if not exists username text;
alter table public.work_items add column if not exists price numeric(14,2) check (price is null or price >= 0);

-- =====================================================================
-- 2. ÍNDICES
-- =====================================================================
create unique index if not exists trucks_plate_uidx        on public.trucks (upper(trim(plate)));
create unique index if not exists clients_document_uidx    on public.clients (lower(trim(document_id))) where document_id is not null and length(trim(document_id)) > 0;
create unique index if not exists profiles_username_uidx on public.profiles (lower(username)) where username is not null;
create index if not exists clients_name_idx                on public.clients (lower(name));
create index if not exists trucks_client_idx               on public.trucks (client_id);
create index if not exists work_orders_client_idx          on public.work_orders (client_id);
create index if not exists work_orders_truck_idx           on public.work_orders (truck_id);
create index if not exists work_orders_status_idx          on public.work_orders (status);
create index if not exists work_orders_entry_idx           on public.work_orders (entry_date desc);
create index if not exists work_items_order_idx            on public.work_items (order_id);
create index if not exists work_items_status_idx           on public.work_items (status);
create index if not exists work_assignments_item_idx       on public.work_assignments (work_item_id);
create index if not exists work_assignments_tech_idx       on public.work_assignments (technician_id) where is_active;
create unique index if not exists work_assignments_active_uidx on public.work_assignments (work_item_id, technician_id) where is_active;
create index if not exists parts_used_order_idx            on public.parts_used (order_id);
create index if not exists parts_used_item_idx             on public.parts_used (work_item_id);
create index if not exists quotes_order_idx                on public.quotes (order_id);
create index if not exists quote_items_quote_idx           on public.quote_items (quote_id);
create index if not exists payments_order_idx              on public.payments (order_id);
create index if not exists attachments_order_idx           on public.attachments (order_id);
create index if not exists attachments_item_idx            on public.attachments (work_item_id);

-- =====================================================================
-- 3. FUNCIONES DE AYUDA PARA LA SEGURIDAD (SECURITY DEFINER evita recursión en RLS)
-- =====================================================================

create or replace function public.current_role_name()
returns text language sql stable security definer set search_path = public as $$
  select p.role from public.profiles p where p.id = auth.uid() and p.is_active
$$;

create or replace function public.has_role(variadic roles text[])
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_role_name() = any(roles), false)
$$;

create or replace function public.is_assigned_to_item(p_item uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_role_name() is not null and exists (
    select 1 from public.work_assignments a
    where a.work_item_id = p_item and a.technician_id = auth.uid() and a.is_active)
$$;

create or replace function public.is_assigned_to_order(p_order uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_role_name() is not null and exists (
    select 1 from public.work_assignments a
    join public.work_items i on i.id = a.work_item_id
    where i.order_id = p_order and a.technician_id = auth.uid() and a.is_active)
$$;

create or replace function public.is_assigned_to_truck(p_truck uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_role_name() is not null and exists (
    select 1 from public.work_assignments a
    join public.work_items i on i.id = a.work_item_id
    join public.work_orders o on o.id = i.order_id
    where o.truck_id = p_truck and a.technician_id = auth.uid() and a.is_active)
$$;

create or replace function public.can_upload_path(p_name text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_item uuid;
begin
  if public.has_role('admin','jefe_taller') then return true; end if;
  if public.has_role('recepcionista') and p_name like 'orders/%' then return true; end if;
  if p_name ~ '^items/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/' then
    v_item := substring(p_name from '^items/([0-9a-fA-F-]{36})/')::uuid;
    return public.is_assigned_to_item(v_item);
  end if;
  return false;
end $$;

-- Lista mínima de clientes (id y nombre) para que un técnico pueda registrar camiones
drop function if exists public.list_client_options();
create or replace function public.list_client_options()
returns table (id uuid, name text)
language sql stable security definer set search_path = public as $$
  select c.id, c.name from public.clients c
  where public.current_role_name() is not null
  order by lower(c.name)
$$;

-- Pantalla "Mis trabajos": el técnico solo recibe SUS asignaciones activas
create or replace function public.my_assignments()
returns table (
  assignment_id uuid, work_item_id uuid, order_id uuid, order_number integer,
  plate text, brand text, model text, truck_type text, truck_year integer,
  item_description text, item_specialty text, item_priority text, item_status text,
  item_notes text, item_estimated_date date,
  assignment_status text, assigned_at timestamptz, started_at timestamptz, finished_at timestamptz,
  technician_notes text, result text
)
language sql stable security definer set search_path = public as $$
  select a.id, i.id, o.id, o.order_number,
         t.plate, t.brand, t.model, t.truck_type, t.year,
         i.description, i.specialty, i.priority, i.status,
         i.notes, i.estimated_date,
         a.status, a.assigned_at, a.started_at, a.finished_at,
         a.technician_notes, a.result
  from public.work_assignments a
  join public.work_items i  on i.id = a.work_item_id
  join public.work_orders o on o.id = i.order_id
  join public.trucks t      on t.id = o.truck_id
  where a.technician_id = auth.uid()
    and a.is_active
    and public.current_role_name() is not null
  order by a.assigned_at desc
$$;

-- =====================================================================
-- 3b. REPUESTOS PARA QUIEN EJECUTA EL TRABAJO (sin precios)
-- Quien tiene el trabajo asignado solo ve y anota descripción y cantidad.
-- Los precios los pone y los ve únicamente administración / jefe de taller.
-- =====================================================================
create or replace function public.my_parts(p_item uuid)
returns table (id uuid, description text, quantity numeric, technician_id uuid, technician_name text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.description, p.quantity, p.technician_id, pr.full_name, p.created_at
  from public.parts_used p
  left join public.profiles pr on pr.id = p.technician_id
  where p.work_item_id = p_item and public.is_assigned_to_item(p_item)
  order by p.created_at
$$;

create or replace function public.add_my_part(p_item uuid, p_description text, p_quantity numeric)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_assigned_to_item(p_item) then raise exception 'No tienes este trabajo asignado'; end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'La cantidad debe ser mayor que cero'; end if;
  if p_description is null or length(trim(p_description)) = 0 then raise exception 'Escribe la descripción del repuesto'; end if;
  insert into public.parts_used (work_item_id, description, quantity, technician_id)
  values (p_item, trim(p_description), p_quantity, auth.uid())
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.update_my_part(p_part uuid, p_description text, p_quantity numeric)
returns void language plpgsql security definer set search_path = public as $$
declare v_item uuid; v_tech uuid;
begin
  select work_item_id, technician_id into v_item, v_tech from public.parts_used where id = p_part;
  if v_item is null or v_tech is distinct from auth.uid() or not public.is_assigned_to_item(v_item) then
    raise exception 'No puedes modificar este repuesto';
  end if;
  if exists (select 1 from public.work_items i join public.work_orders o on o.id = i.order_id
             where i.id = v_item and o.status in ('finalizada','entregada','cancelada')) then
    raise exception 'La orden está cerrada: no se pueden modificar repuestos';
  end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'La cantidad debe ser mayor que cero'; end if;
  if p_description is null or length(trim(p_description)) = 0 then raise exception 'Escribe la descripción del repuesto'; end if;
  update public.parts_used set description = trim(p_description), quantity = p_quantity where id = p_part;
end $$;

-- Suma más unidades a un repuesto ya anotado (ej. tenía 5 y necesito 3 más → queda en 8)
create or replace function public.add_part_quantity(p_part uuid, p_extra numeric)
returns numeric language plpgsql security definer set search_path = public as $$
declare v_item uuid; v_tech uuid; v_new numeric;
begin
  select work_item_id, technician_id into v_item, v_tech from public.parts_used where id = p_part;
  if v_item is null then raise exception 'El repuesto no existe'; end if;
  if not (public.has_role('admin','jefe_taller')
          or (v_tech is not distinct from auth.uid() and public.is_assigned_to_item(v_item))) then
    raise exception 'No puedes modificar este repuesto';
  end if;
  if p_extra is null or p_extra <= 0 then raise exception 'La cantidad a añadir debe ser mayor que cero'; end if;
  if exists (select 1 from public.work_items i join public.work_orders o on o.id = i.order_id
             where i.id = v_item and o.status in ('finalizada','entregada','cancelada')) then
    raise exception 'La orden está cerrada: no se pueden modificar repuestos';
  end if;
  update public.parts_used set quantity = quantity + p_extra where id = p_part returning quantity into v_new;
  return v_new;
end $$;

-- =====================================================================
-- 4. TRIGGERS Y REGLAS DE NEGOCIO
-- =====================================================================

-- 4.1 Perfil automático al crear un usuario (rol predeterminado: técnico)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, username, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    new.email,
    nullif(lower(trim(new.raw_user_meta_data ->> 'username')), ''),
    'tecnico'
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4.2 Protección de perfiles: nadie sube su propio rol
create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is null then return new; end if;   -- ejecución desde el SQL Editor
  new.id := old.id;
  new.email := old.email;
  new.username := old.username;
  if not public.has_role('admin') then
    new.role := old.role;
    new.is_active := old.is_active;
    new.specialty := old.specialty;
  elsif old.id = auth.uid() and (new.role <> old.role or new.is_active = false) then
    raise exception 'No puedes cambiar tu propio rol ni desactivar tu propia cuenta';
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard_trg on public.profiles;
create trigger profiles_guard_trg before update on public.profiles
  for each row execute function public.profiles_guard();

-- 4.3 Auditoría: quién creó / modificó y cuándo
create or replace function public.set_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.created_by := auth.uid(); end if;
    new.created_at := now();
    new.updated_by := new.created_by;
    new.updated_at := now();
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.updated_at := now();
    if auth.uid() is not null then new.updated_by := auth.uid(); end if;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['clients','trucks','work_orders','work_items','repair_reports','parts_used','quotes']
  loop
    execute format('drop trigger if exists a_audit_trg on public.%I', t);
    execute format('create trigger a_audit_trg before insert or update on public.%I for each row execute function public.set_audit()', t);
  end loop;
end $$;

-- 4.3b Camiones: no se cambia el cliente de un camión que ya tiene órdenes (protege el historial)
create or replace function public.trucks_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.client_id is distinct from old.client_id
     and exists (select 1 from public.work_orders o where o.truck_id = old.id) then
    raise exception 'No se puede cambiar el cliente de un camión que ya tiene órdenes de trabajo';
  end if;
  return new;
end $$;

drop trigger if exists b_trucks_guard_trg on public.trucks;
create trigger b_trucks_guard_trg before update on public.trucks
  for each row execute function public.trucks_guard();

-- 4.4 Órdenes de trabajo
create or replace function public.work_orders_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.trucks t where t.id = new.truck_id and t.client_id = new.client_id) then
    raise exception 'El camión seleccionado no pertenece al cliente indicado';
  end if;

  if tg_op = 'INSERT' then
    if public.has_role('recepcionista') then new.status := 'pendiente_planificacion'; end if;
    new.finished_at := null;
    new.delivered_at := null;
  else
    if auth.uid() is not null and public.has_role('recepcionista') then
      new.status := old.status;
    end if;
    if new.status is distinct from old.status then
      if old.status in ('entregada','cancelada') then
        raise exception 'La orden está cerrada y no admite cambios de estado';
      end if;
      if new.status in ('finalizada','entregada') and exists (
           select 1 from public.work_items i where i.order_id = new.id and i.status <> 'finalizado') then
        raise exception 'No se puede finalizar la orden: existen trabajos pendientes, en proceso, en espera o devueltos para corrección';
      end if;
      if new.status = 'entregada' and old.status <> 'finalizada' then
        raise exception 'Solo una orden finalizada puede marcarse como entregada';
      end if;
    end if;
  end if;

  new.finished_at  := case when new.status in ('finalizada','entregada') then coalesce(new.finished_at, now()) else null end;
  new.delivered_at := case when new.status = 'entregada' then coalesce(new.delivered_at, now()) else null end;
  return new;
end $$;

drop trigger if exists b_work_orders_guard_trg on public.work_orders;
create trigger b_work_orders_guard_trg before insert or update on public.work_orders
  for each row execute function public.work_orders_guard();

-- 4.5 Trabajos individuales (el estado se calcula desde las asignaciones)
create or replace function public.work_items_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if exists (select 1 from public.work_orders o where o.id = new.order_id
               and o.status in ('finalizada','entregada','cancelada')) then
      raise exception 'La orden está cerrada: no se pueden agregar trabajos';
    end if;
    new.status := 'pendiente_asignacion';
    new.finished_at := null;
  else
    new.order_id := old.order_id;
    if pg_trigger_depth() = 1 then new.status := old.status; end if;
    if new.status = 'finalizado' then
      new.finished_at := coalesce(old.finished_at, now());
    else
      new.finished_at := null;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists b_work_items_guard_trg on public.work_items;
create trigger b_work_items_guard_trg before insert or update on public.work_items
  for each row execute function public.work_items_guard();

-- 4.6 Asignaciones de técnicos
create or replace function public.work_assignments_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.profiles p
                   where p.id = new.technician_id and p.is_active) then
      raise exception 'El usuario seleccionado no está activo';
    end if;
    if exists (select 1 from public.work_items i join public.work_orders o on o.id = i.order_id
               where i.id = new.work_item_id and o.status in ('finalizada','entregada','cancelada')) then
      raise exception 'La orden está cerrada: no se pueden crear asignaciones';
    end if;
    new.assigned_by := auth.uid();
    new.assigned_at := now();
    new.status := 'asignado';
    new.is_active := true;
    new.removed_at := null;
    new.removed_by := null;
    new.started_at := null;
    new.finished_at := null;
  else
    if not old.is_active then
      raise exception 'La asignación está cerrada y se conserva solo como historial';
    end if;
    new.work_item_id  := old.work_item_id;
    new.technician_id := old.technician_id;
    new.assigned_by   := old.assigned_by;
    new.assigned_at   := old.assigned_at;
    if auth.uid() is not null and not public.has_role('admin','jefe_taller') then
      new.is_active := old.is_active;
      new.removed_at := old.removed_at;
      new.removed_by := old.removed_by;
      if new.status = 'rechazado' and old.status <> 'rechazado' then
        raise exception 'Solo el jefe de taller puede devolver un trabajo para corrección';
      end if;
    end if;
    if not new.is_active then
      new.removed_at := now();
      new.removed_by := auth.uid();
    end if;
    if new.status = 'en_proceso' and new.started_at is null then new.started_at := now(); end if;
    if new.status = 'finalizado' then
      new.finished_at := coalesce(old.finished_at, now());
    else
      new.finished_at := null;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists b_work_assignments_guard_trg on public.work_assignments;
create trigger b_work_assignments_guard_trg before insert or update on public.work_assignments
  for each row execute function public.work_assignments_guard();

-- 4.7 Recalcular el estado del trabajo (y avanzar la orden) cuando cambia una asignación
create or replace function public.recompute_item_status()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_item uuid; v_order uuid; v_new text;
  n_total int; n_fin int; n_proc int; n_wait int; n_rej int;
begin
  v_item := coalesce(new.work_item_id, old.work_item_id);
  select count(*),
         count(*) filter (where status = 'finalizado'),
         count(*) filter (where status = 'en_proceso'),
         count(*) filter (where status = 'en_espera'),
         count(*) filter (where status = 'rechazado')
    into n_total, n_fin, n_proc, n_wait, n_rej
  from public.work_assignments where work_item_id = v_item and is_active;

  v_new := case
    when n_total = 0     then 'pendiente_asignacion'
    when n_proc > 0      then 'en_proceso'
    when n_rej  > 0      then 'rechazado'
    when n_wait > 0      then 'en_espera'
    when n_fin = n_total then 'finalizado'
    when n_fin > 0       then 'en_proceso'
    else 'asignado' end;

  update public.work_items set status = v_new where id = v_item and status is distinct from v_new;

  select order_id into v_order from public.work_items where id = v_item;

  if v_new = 'en_proceso' then
    update public.work_orders set status = 'en_reparacion'
     where id = v_order and status in ('pendiente_planificacion','en_diagnostico','en_espera_repuestos');
  elsif v_new = 'finalizado' then
    if not exists (select 1 from public.work_items where order_id = v_order and status <> 'finalizado') then
      update public.work_orders set status = 'en_revision_final' where id = v_order and status = 'en_reparacion';
    end if;
  elsif v_new in ('rechazado','asignado','pendiente_asignacion') then
    update public.work_orders set status = 'en_reparacion' where id = v_order and status = 'en_revision_final';
  end if;
  return null;
end $$;

drop trigger if exists c_recompute_item_status_trg on public.work_assignments;
create trigger c_recompute_item_status_trg after insert or update on public.work_assignments
  for each row execute function public.recompute_item_status();

-- 4.8 Repuestos utilizados
create or replace function public.parts_used_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_order uuid;
begin
  if tg_op = 'INSERT' then
    select order_id into v_order from public.work_items where id = new.work_item_id;
    if v_order is null then raise exception 'El trabajo indicado no existe'; end if;
    if exists (select 1 from public.work_orders o where o.id = v_order and o.status in ('finalizada','entregada','cancelada')) then
      raise exception 'La orden está cerrada: no se pueden registrar repuestos';
    end if;
    new.order_id := v_order;
    if auth.uid() is not null and not public.has_role('admin','jefe_taller') then new.technician_id := auth.uid(); end if;
  else
    new.order_id := old.order_id;
    new.work_item_id := old.work_item_id;
    if auth.uid() is not null and not public.has_role('admin','jefe_taller') then new.technician_id := old.technician_id; end if;
  end if;
  return new;
end $$;

drop trigger if exists b_parts_used_guard_trg on public.parts_used;
create trigger b_parts_used_guard_trg before insert or update on public.parts_used
  for each row execute function public.parts_used_guard();

-- 4.9 Cotizaciones: solo se editan abiertas y los totales se calculan solos
create or replace function public.quote_items_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_quote uuid; v_status text;
begin
  v_quote := coalesce(new.quote_id, old.quote_id);
  select status into v_status from public.quotes where id = v_quote;
  if v_status not in ('borrador','enviada') then
    raise exception 'La cotización está %: ya no se pueden modificar sus líneas', v_status;
  end if;
  if tg_op = 'UPDATE' then new.quote_id := old.quote_id; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

drop trigger if exists a_quote_items_guard_trg on public.quote_items;
create trigger a_quote_items_guard_trg before insert or update or delete on public.quote_items
  for each row execute function public.quote_items_guard();

create or replace function public.recalc_quote_totals()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_quote uuid; v_labor numeric(14,2); v_parts numeric(14,2);
begin
  v_quote := coalesce(new.quote_id, old.quote_id);
  select coalesce(sum(amount) filter (where item_type = 'mano_obra'), 0),
         coalesce(sum(amount) filter (where item_type = 'repuesto'), 0)
    into v_labor, v_parts
  from public.quote_items where quote_id = v_quote;
  update public.quotes
     set labor_subtotal = v_labor, parts_subtotal = v_parts, total = v_labor + v_parts
   where id = v_quote;
  return null;
end $$;

drop trigger if exists b_quote_items_totals_trg on public.quote_items;
create trigger b_quote_items_totals_trg after insert or update or delete on public.quote_items
  for each row execute function public.recalc_quote_totals();

-- Los totales y la orden de una cotización solo los modifica el trigger de líneas
create or replace function public.quotes_totals_lock()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if pg_trigger_depth() = 1 then
    new.labor_subtotal := old.labor_subtotal;
    new.parts_subtotal := old.parts_subtotal;
    new.total := old.total;
  end if;
  new.order_id := old.order_id;
  return new;
end $$;

drop trigger if exists b_quotes_totals_lock_trg on public.quotes;
create trigger b_quotes_totals_lock_trg before update on public.quotes
  for each row execute function public.quotes_totals_lock();

create or replace function public.quotes_insert_zero()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.labor_subtotal := 0; new.parts_subtotal := 0; new.total := 0;
  return new;
end $$;

drop trigger if exists b_quotes_insert_zero_trg on public.quotes;
create trigger b_quotes_insert_zero_trg before insert on public.quotes
  for each row execute function public.quotes_insert_zero();

-- 4.10 Documentos: si pertenecen a un trabajo, heredan la orden
create or replace function public.attachments_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_order uuid;
begin
  if new.work_item_id is not null then
    select order_id into v_order from public.work_items where id = new.work_item_id;
    if v_order is null then raise exception 'El trabajo indicado no existe'; end if;
    new.order_id := v_order;
  end if;
  return new;
end $$;

drop trigger if exists b_attachments_guard_trg on public.attachments;
create trigger b_attachments_guard_trg before insert on public.attachments
  for each row execute function public.attachments_guard();

-- =====================================================================
-- 5. VISTA DE SALDOS (la usa el administrador, que es quien ve los pagos)
-- =====================================================================
create or replace view public.order_balances with (security_invoker = true) as
select o.id as order_id,
       o.order_number,
       o.client_id,
       a.approved_total,
       p.paid_total,
       a.approved_total - p.paid_total as balance
from public.work_orders o
cross join lateral (select coalesce(sum(q.total), 0)::numeric(14,2) as approved_total
                    from public.quotes q where q.order_id = o.id and q.status = 'aprobada') a
cross join lateral (select coalesce(sum(pa.amount), 0)::numeric(14,2) as paid_total
                    from public.payments pa where pa.order_id = o.id) p;

-- =====================================================================
-- 6. SEGURIDAD: ROW LEVEL SECURITY
-- =====================================================================
alter table public.profiles          enable row level security;
alter table public.clients           enable row level security;
alter table public.trucks            enable row level security;
alter table public.work_orders       enable row level security;
alter table public.work_items        enable row level security;
alter table public.work_assignments  enable row level security;
alter table public.repair_reports    enable row level security;
alter table public.parts_used        enable row level security;
alter table public.quotes            enable row level security;
alter table public.quote_items       enable row level security;
alter table public.payments          enable row level security;
alter table public.attachments       enable row level security;

-- Limpia políticas anteriores para poder re-ejecutar el script
do $$
declare r record;
begin
  for r in select schemaname, tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- profiles ------------------------------------------------------------
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_role('admin','jefe_taller'));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_update_admin on public.profiles for update to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));

-- clients -------------------------------------------------------------
create policy clients_select on public.clients for select to authenticated
  using (public.has_role('admin','jefe_taller','recepcionista')
         or (public.has_role('tecnico') and created_by = auth.uid()));
create policy clients_insert on public.clients for insert to authenticated
  with check (public.has_role('admin','jefe_taller','recepcionista','tecnico'));
create policy clients_update on public.clients for update to authenticated
  using (public.has_role('admin','jefe_taller','recepcionista')
         or (public.current_role_name() is not null and created_by = auth.uid()))
  with check (public.has_role('admin','jefe_taller','recepcionista')
         or (public.current_role_name() is not null and created_by = auth.uid()));

-- trucks --------------------------------------------------------------
create policy trucks_select on public.trucks for select to authenticated
  using (public.has_role('admin','jefe_taller','recepcionista')
         or (public.has_role('tecnico') and (created_by = auth.uid() or public.is_assigned_to_truck(id))));
create policy trucks_insert on public.trucks for insert to authenticated
  with check (public.has_role('admin','jefe_taller','recepcionista','tecnico'));
create policy trucks_update on public.trucks for update to authenticated
  using (public.has_role('admin','jefe_taller','recepcionista')
         or (public.current_role_name() is not null and created_by = auth.uid()))
  with check (public.has_role('admin','jefe_taller','recepcionista')
         or (public.current_role_name() is not null and created_by = auth.uid()));

-- work_orders (el técnico NO tiene acceso directo: usa my_assignments()) -
create policy orders_select on public.work_orders for select to authenticated
  using (public.has_role('admin','jefe_taller','recepcionista'));
create policy orders_insert on public.work_orders for insert to authenticated
  with check (public.has_role('admin','jefe_taller')
              or (public.has_role('recepcionista') and status = 'pendiente_planificacion'));
create policy orders_update on public.work_orders for update to authenticated
  using (public.has_role('admin','jefe_taller')
         or (public.has_role('recepcionista') and status = 'pendiente_planificacion'))
  with check (public.has_role('admin','jefe_taller')
              or (public.has_role('recepcionista') and status = 'pendiente_planificacion'));

-- work_items (quien ejecuta el trabajo NO lo lee directo: usa my_assignments(), así no ve el precio) --
create policy items_select on public.work_items for select to authenticated
  using (public.has_role('admin','jefe_taller','recepcionista'));
create policy items_insert on public.work_items for insert to authenticated
  with check (public.has_role('admin','jefe_taller'));
create policy items_update on public.work_items for update to authenticated
  using (public.has_role('admin','jefe_taller')) with check (public.has_role('admin','jefe_taller'));

-- work_assignments ----------------------------------------------------
create policy assignments_select on public.work_assignments for select to authenticated
  using (public.has_role('admin','jefe_taller')
         or (technician_id = auth.uid() and is_active and public.current_role_name() is not null));
create policy assignments_insert on public.work_assignments for insert to authenticated
  with check (public.has_role('admin','jefe_taller'));
create policy assignments_update_staff on public.work_assignments for update to authenticated
  using (public.has_role('admin','jefe_taller')) with check (public.has_role('admin','jefe_taller'));
create policy assignments_update_tech on public.work_assignments for update to authenticated
  using (technician_id = auth.uid() and is_active and public.current_role_name() is not null)
  with check (technician_id = auth.uid() and is_active and public.current_role_name() is not null);

-- repair_reports ------------------------------------------------------
create policy reports_select on public.repair_reports for select to authenticated
  using (public.has_role('admin','jefe_taller'));
create policy reports_insert on public.repair_reports for insert to authenticated
  with check (public.has_role('admin','jefe_taller'));
create policy reports_update on public.repair_reports for update to authenticated
  using (public.has_role('admin','jefe_taller')) with check (public.has_role('admin','jefe_taller'));

-- parts_used (solo administración; quien ejecuta el trabajo usa las funciones my_parts / add_my_part ...) --
create policy parts_select on public.parts_used for select to authenticated
  using (public.has_role('admin','jefe_taller'));
create policy parts_insert on public.parts_used for insert to authenticated
  with check (public.has_role('admin','jefe_taller'));
create policy parts_update on public.parts_used for update to authenticated
  using (public.has_role('admin','jefe_taller')) with check (public.has_role('admin','jefe_taller'));
create policy parts_delete on public.parts_used for delete to authenticated
  using (public.has_role('admin'));

-- quotes y quote_items ------------------------------------------------
create policy quotes_select on public.quotes for select to authenticated
  using (public.has_role('admin','jefe_taller','recepcionista'));
create policy quotes_insert on public.quotes for insert to authenticated
  with check (public.has_role('admin','jefe_taller','recepcionista'));
create policy quotes_update on public.quotes for update to authenticated
  using (public.has_role('admin','jefe_taller','recepcionista'))
  with check (public.has_role('admin','jefe_taller','recepcionista'));

create policy qitems_select on public.quote_items for select to authenticated
  using (public.has_role('admin','jefe_taller','recepcionista'));
create policy qitems_insert on public.quote_items for insert to authenticated
  with check (public.has_role('admin','jefe_taller','recepcionista'));
create policy qitems_update on public.quote_items for update to authenticated
  using (public.has_role('admin','jefe_taller','recepcionista'))
  with check (public.has_role('admin','jefe_taller','recepcionista'));
create policy qitems_delete on public.quote_items for delete to authenticated
  using (public.has_role('admin','jefe_taller','recepcionista'));

-- payments (solo administrador) ---------------------------------------
create policy payments_select on public.payments for select to authenticated
  using (public.has_role('admin'));
create policy payments_insert on public.payments for insert to authenticated
  with check (public.has_role('admin') and created_by = auth.uid());

-- attachments ---------------------------------------------------------
create policy attachments_select on public.attachments for select to authenticated
  using (
    public.has_role('admin','jefe_taller')
    or (public.has_role('recepcionista') and order_id is not null)
    or (work_item_id is not null and public.is_assigned_to_item(work_item_id))
    or (order_id is not null and public.is_assigned_to_order(order_id))
    or (order_id is null and work_item_id is null and doc_type = 'manual' and public.current_role_name() is not null)
  );
create policy attachments_insert on public.attachments for insert to authenticated
  with check (
    uploaded_by = auth.uid() and (
      public.has_role('admin','jefe_taller')
      or (public.has_role('recepcionista') and order_id is not null and work_item_id is null)
      or (work_item_id is not null and public.is_assigned_to_item(work_item_id)))
  );
create policy attachments_update on public.attachments for update to authenticated
  using (public.has_role('admin','jefe_taller')) with check (public.has_role('admin','jefe_taller'));
create policy attachments_delete on public.attachments for delete to authenticated
  using (public.has_role('admin','jefe_taller'));

-- =====================================================================
-- 7. PERMISOS DE LAS TABLAS Y FUNCIONES
-- =====================================================================
revoke all on all tables    in schema public from anon;
revoke all on all functions in schema public from public, anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- =====================================================================
-- 8. ALMACENAMIENTO (bucket privado "documentos-taller") Y SUS POLÍTICAS
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('documentos-taller', 'documentos-taller', false)
on conflict (id) do nothing;

drop policy if exists "taller_docs_select" on storage.objects;
drop policy if exists "taller_docs_insert" on storage.objects;
drop policy if exists "taller_docs_delete" on storage.objects;

-- Puede ver el archivo quien pueda ver su registro en "attachments" (hereda sus reglas RLS)
create policy "taller_docs_select" on storage.objects for select to authenticated
  using (bucket_id = 'documentos-taller'
         and exists (select 1 from public.attachments a where a.storage_path = name));

create policy "taller_docs_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos-taller' and public.can_upload_path(name));

create policy "taller_docs_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'documentos-taller' and public.has_role('admin','jefe_taller'));

-- FIN DEL SCRIPT

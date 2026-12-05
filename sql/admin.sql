-- =====================================================================
-- admin.sql  ·  Convierte en ADMINISTRADOR al usuario que creaste en Authentication
-- 1) Cambia el correo de abajo por el MISMO correo que usaste en Authentication → Add user
-- 2) Pega este script en SQL Editor y pulsa Run (una sola vez)
-- =====================================================================

insert into public.profiles (id, full_name, email, role, is_active)
select u.id, 'Administrador', u.email, 'admin', true
from auth.users u
where lower(u.email) = lower('CAMBIA_ESTE_CORREO@ejemplo.com')
on conflict (id) do update
  set role = 'admin', is_active = true;

-- Comprobación: debe mostrar una fila con role = admin
select id, email, role, is_active from public.profiles where role = 'admin';

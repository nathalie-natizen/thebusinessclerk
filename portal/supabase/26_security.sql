-- 26: Security tightening (Dec 1, 2026). Safe to run more than once. No tables, columns or data are removed.
-- 1) Clients can't change their own profile email (portal access is linked by email).
-- 2) Only admins can change roles, the staff/admin email list and mail pricing (staff could before).

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.protect_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    if new.role is distinct from old.role and not public.is_admin() then
      raise exception 'Not allowed to change role';
    end if;
    if new.email is distinct from old.email and not public.is_staff() then
      raise exception 'Not allowed to change email';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists protect_role on public.profiles;
create trigger protect_role before update on public.profiles for each row execute function public.protect_role();

drop policy if exists p_staff_emails on public.staff_emails;
create policy p_staff_emails on public.staff_emails for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists p_pricing_staff on public.mail_pricing;
create policy p_pricing_staff on public.mail_pricing for all using (public.is_admin()) with check (public.is_admin());

-- Eseguire nel SQL Editor del progetto Supabase.
create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null default 'Il mio ristorante',
  slug text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  category text not null default 'Altro',
  description text not null default '',
  price numeric(10,2) not null default 0 check (price >= 0),
  available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.restaurants enable row level security;
alter table public.menu_items enable row level security;
create policy "owner manages own restaurant" on public.restaurants for all to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner manages own menu items" on public.menu_items for all to authenticated using (exists(select 1 from public.restaurants r where r.id = restaurant_id and r.owner_id = auth.uid())) with check (exists(select 1 from public.restaurants r where r.id = restaurant_id and r.owner_id = auth.uid()));
-- Le letture pubbliche del menu saranno abilitate tramite una view/API pubblica dedicata prima del lancio.

-- 1. Cria tabela de Perfis Públicos
create table profiles (
  id uuid references auth.users not null primary key,
  full_name text,
  level int default 1,
  xp int default 0,
  avatar_url text
);

-- 2. Habilita segurança básica
alter table profiles enable row level security;
create policy "Perfis são públicos" on profiles for select using (true);
create policy "Usuário altera seu próprio perfil" on profiles for update using (auth.uid() = id);
create policy "Usuário insere seu próprio perfil" on profiles for insert with check (auth.uid() = id);

-- 3. Cria tabela de Times (Groups)
create table groups (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  code text unique not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  owner_id uuid references profiles(id)
);

alter table groups enable row level security;
create policy "Todos vêem times" on groups for select using (true);
create policy "Autenticados criam times" on groups for insert with check (auth.role() = 'authenticated');

-- 4. Cria tabela de Membros (Quem está em qual time)
create table group_members (
  id uuid default gen_random_uuid() primary key,
  group_id uuid references groups(id) not null,
  user_id uuid references profiles(id) not null,
  role text default 'member',
  joined_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table group_members enable row level security;
create policy "Membros são públicos" on group_members for select using (true);
create policy "Autenticados entram em times" on group_members for insert with check (auth.role() = 'authenticated');

-- 5. Trigger Mágico: Cria perfil automático quando usuário cadastra
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

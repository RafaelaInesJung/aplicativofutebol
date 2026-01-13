-- Tabela de Partidas
create table matches (
  id uuid default gen_random_uuid() primary key,
  group_id uuid references groups(id) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  status text default 'open', -- 'open', 'finished', 'cancelled'
  teams_generated boolean default false
);

alter table matches enable row level security;
create policy "Todos vêem partidas" on matches for select using (true);
create policy "Autenticados criam partidas" on matches for insert with check (auth.role() = 'authenticated');
create policy "Autenticados atualizam partidas" on matches for update using (auth.role() = 'authenticated');

-- Tabela de Jogadores na Partida (Comparecimento)
create table match_players (
  id uuid default gen_random_uuid() primary key,
  match_id uuid references matches(id) not null,
  user_id uuid references profiles(id) not null,
  team text, -- 'A', 'B' (será preenchido pela IA depois)
  goals int default 0,
  assists int default 0
);

alter table match_players enable row level security;
create policy "Todos vêem jogadores da partida" on match_players for select using (true);
create policy "Autenticados add jogadores na partida" on match_players for insert with check (auth.role() = 'authenticated');

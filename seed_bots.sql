-- FUNÇÃO PARA GERAR BOTS DE TESTE

-- 0. Remove a restrição que obriga todo perfil a ter um Login (auth.users)
-- Isso permite criar "Bots" ou "Convidados" manuais.
do $$ 
begin
  if exists (select 1 from information_schema.table_constraints where constraint_name = 'profiles_id_fkey') then
    alter table profiles drop constraint profiles_id_fkey;
  end if;
end $$;

-- 1. Cria a função que será chamada via RPC do Supabase
create or replace function seed_dummy_players(
  target_match_id uuid,
  target_group_id uuid,
  quantity int
)
returns void
language plpgsql
security definer -- Executa com permissões de admin para pular RLS se precisar
as $$
declare
  i int;
  new_profile_id uuid;
  random_pace int;
  random_shooting int;
  random_passing int;
  random_dribbling int;
  random_defending int;
  random_physical int;
  random_level int;
begin
  for i in 1..quantity loop
    -- Gera ID aleatório
    new_profile_id := gen_random_uuid();
    
    -- Gera Stats Aleatórios (40 a 99)
    random_pace := floor(random() * 60 + 40);
    random_shooting := floor(random() * 60 + 40);
    random_passing := floor(random() * 60 + 40);
    random_dribbling := floor(random() * 60 + 40);
    random_defending := floor(random() * 60 + 40);
    random_physical := floor(random() * 60 + 40);
    random_level := floor(random() * 50 + 1);

    -- 1. Insere Perfil Fake
    insert into public.profiles (
      id, 
      full_name, 
      level, 
      pace, shooting, passing, dribbling, defending, physical,
      points_available
    ) values (
      new_profile_id,
      'Bot Teste ' || i || ' (' || floor(random()*100) || ')',
      random_level,
      random_pace, random_shooting, random_passing, random_dribbling, random_defending, random_physical,
      0
    );

    -- 2. Adiciona ao Grupo (Membro)
    insert into public.group_members (group_id, user_id, role)
    values (target_group_id, new_profile_id, 'member')
    on conflict do nothing; -- Se já existir, ignora

    -- 3. Adiciona na Partida
    insert into public.match_players (match_id, user_id, team, is_substitute)
    values (target_match_id, new_profile_id, null, false)
    on conflict do nothing;

  end loop;
end;
$$;

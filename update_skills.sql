-- 1. Cria ou altera colunas para iniciar com ZERO
alter table profiles add column if not exists pace int default 0;
alter table profiles add column if not exists shooting int default 0;
alter table profiles add column if not exists passing int default 0;
alter table profiles add column if not exists dribbling int default 0;
alter table profiles add column if not exists defending int default 0;
alter table profiles add column if not exists physical int default 0;

-- 2. Garante que quem já existe fique com 0 (caso tenha rodado o script anterior)
update profiles set 
    pace = 0, 
    shooting = 0, 
    passing = 0, 
    dribbling = 0, 
    defending = 0, 
    physical = 0 
where pace = 50; -- assumindo que quem tem 50 foi do padrão anterior

-- 3. Adiciona saldo de pontos (50 pontos iniciais)
alter table profiles add column if not exists points_available int default 50;

-- 4. Corrige quem estava com 10 ou 0 para 50
update profiles set points_available = 50 where points_available < 50;

-- 5. Trigger atualizado para novos usuários
create or replace function public.handle_new_user_stats()
returns trigger as $$
begin
  update public.profiles
  set 
    points_available = 50,
    pace = 0,
    shooting = 0,
    passing = 0,
    dribbling = 0,
    defending = 0,
    physical = 0
  where id = new.id;
  return new;
end;
$$ language plpgsql security definer;

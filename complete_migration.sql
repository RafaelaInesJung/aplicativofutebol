-- MIGRAÇÃO COMPLETA: Sincronia Código <-> Banco de Dados

-- 1. Garante colunas na tabela MATCHES (Partidas)
alter table matches add column if not exists sport text default 'Futebol';
alter table matches add column if not exists location text default 'Campo / Quadra';
alter table matches add column if not exists scheduled_at timestamp with time zone default timezone('utc'::text, now());

-- 2. Garante colunas na tabela GROUPS (Times) - Caso update_groups.sql não tenha rodado
alter table groups add column if not exists max_players int default 20;
alter table groups add column if not exists image_url text;

-- 3. POLÍTICAS DE SEGURANÇA (RLS) - Garantindo Exclusão

-- Remover políticas antigas para evitar conflitos/duplicação (opcional, seguro se der erro de "não existe")
drop policy if exists "Capitaes excluem partidas" on matches;
drop policy if exists "Gerenciar confirmacoes" on match_players;

-- 3.1 Permitir que donos/capitães excluem partidas
create policy "Capitaes excluem partidas" on matches for delete using (
  exists (
    select 1 from group_members
    where group_members.group_id = matches.group_id
    and group_members.user_id = auth.uid()
    and group_members.role in ('owner', 'captain')
  )
);

-- 3.2 Permitir gerenciamento de RSVP (Sair ou Capitão remover)
create policy "Gerenciar confirmacoes" on match_players for delete using (
  auth.uid() = user_id -- O próprio usuário sai
  OR
  exists ( -- Ou um capitão remove
    select 1 from matches
    join group_members on group_members.group_id = matches.group_id
    where matches.id = match_players.match_id
    and group_members.user_id = auth.uid()
    and group_members.role in ('owner', 'captain')
  )
);

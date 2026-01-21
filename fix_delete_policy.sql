-- CORREÇÃO DE PERMISSÕES DE EXCLUSÃO (RLS)

-- 1. Permitir que donos/capitães excluam partidas
create policy "Capitaes excluem partidas" on matches for delete using (
  exists (
    select 1 from group_members
    where group_members.group_id = matches.group_id
    and group_members.user_id = auth.uid()
    and group_members.role in ('owner', 'captain')
  )
);

-- 2. Permitir que usuários removam seu próprio RSVP
--    OU que capitães removam qualquer um (para limpar a partida)
create policy "Gerenciar confirmacoes" on match_players for delete using (
  auth.uid() = user_id -- O próprio usuário sai
  OR
  exists ( -- Ou um capitão remove todos daquela partida
    select 1 from matches
    join group_members on group_members.group_id = matches.group_id
    where matches.id = match_players.match_id
    and group_members.user_id = auth.uid()
    and group_members.role in ('owner', 'captain')
  )
);

-- Adiciona colunas novas na tabela de times
alter table groups add column if not exists max_players int default 20;
alter table groups add column if not exists image_url text;

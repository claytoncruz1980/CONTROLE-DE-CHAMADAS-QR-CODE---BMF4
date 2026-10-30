-- Migração 007: Adicionar coluna pausada na tabela chamadas
alter table public.chamadas add column if not exists pausada boolean not null default false;

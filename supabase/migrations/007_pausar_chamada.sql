-- Migration: Adicionar coluna pausada em chamadas se não existir
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='chamadas' and column_name='pausada') then
    alter table public.chamadas add column pausada boolean not null default false;
  end if;
end $$;

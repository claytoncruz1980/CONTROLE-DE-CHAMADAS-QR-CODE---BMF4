-- BMF4 Neuro - Migração 010: Histórico de Alterações (Log de Auditoria)

create table if not exists public.historico_alteracoes (
  id uuid primary key default gen_random_uuid(),
  professor_id uuid references public.professores(id) on delete set null,
  professor_nome text,
  acao text not null check (acao in ('INSERT', 'UPDATE', 'DELETE')),
  tabela text not null,
  detalhes text,
  created_at timestamptz default now()
);

alter table public.historico_alteracoes enable row level security;

drop policy if exists "Historico leitura admin" on public.historico_alteracoes;
create policy "Historico leitura admin" on public.historico_alteracoes
  for select to authenticated
  using (public.eh_admin());

drop policy if exists "Historico insercao professores" on public.historico_alteracoes;
create policy "Historico insercao professores" on public.historico_alteracoes
  for insert to authenticated
  with check (public.eh_professor_ativo());

create index if not exists idx_historico_created_at on public.historico_alteracoes(created_at desc);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables 
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'historico_alteracoes'
  ) then
    alter publication supabase_realtime add table public.historico_alteracoes;
  end if;
end;
$$;

alter table public.historico_alteracoes replica identity full;

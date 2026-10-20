-- Migration 002: recursos do app antigo (idempotente, pode rodar mais de uma vez)

-- Alunos: observações médicas / restrições
alter table public.alunos add column if not exists observacoes text;

-- Chamadas: horário e observações da aula
alter table public.chamadas add column if not exists hora_inicio time;
alter table public.chamadas add column if not exists hora_fim time;
alter table public.chamadas add column if not exists observacoes text;

-- Temas de aula salvos (lista compartilhada entre professores)
create table if not exists public.temas_aula (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  created_by uuid references public.professores(id) on delete set null,
  created_at timestamptz default now()
);
create unique index if not exists temas_aula_titulo_idx on public.temas_aula (lower(titulo));

alter table public.temas_aula enable row level security;
drop policy if exists "Temas auth" on public.temas_aula;
create policy "Temas auth" on public.temas_aula
  for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());

alter table public.temas_aula replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'temas_aula'
  ) then
    alter publication supabase_realtime add table public.temas_aula;
  end if;
end;
$$;

-- Índices úteis
create index if not exists idx_presencas_aluno on public.presencas(aluno_id);
create index if not exists idx_presencas_chamada_periodo on public.presencas(chamada_id, periodo);
create index if not exists idx_chamadas_turma_status on public.chamadas(turma_id, status);
create index if not exists idx_turma_alunos_aluno on public.turma_alunos(aluno_id);
create index if not exists idx_notas_aluno on public.notas(aluno_id);

-- Bucket privado para anexos de atestados (PDF, JPG, PNG até 5 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('atestados', 'atestados', false, 5242880, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

drop policy if exists "Atestados storage leitura" on storage.objects;
create policy "Atestados storage leitura" on storage.objects
  for select to authenticated
  using (bucket_id = 'atestados' and public.eh_professor_ativo());

drop policy if exists "Atestados storage envio" on storage.objects;
create policy "Atestados storage envio" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'atestados' and public.eh_professor_ativo());

drop policy if exists "Atestados storage exclusao" on storage.objects;
create policy "Atestados storage exclusao" on storage.objects
  for delete to authenticated
  using (bucket_id = 'atestados' and public.eh_professor_ativo());

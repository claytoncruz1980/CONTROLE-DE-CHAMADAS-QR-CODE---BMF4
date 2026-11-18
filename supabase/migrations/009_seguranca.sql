-- BMF4 Neuro - Migração 009: Segurança Avançada, RLS, Tentativas de Login e Configurações

-- 1. Habilitar RLS em todas as tabelas públicas
alter table public.professores enable row level security;
alter table public.disciplinas enable row level security;
alter table public.turmas enable row level security;
alter table public.alunos enable row level security;
alter table public.turma_alunos enable row level security;
alter table public.vinculos enable row level security;
alter table public.atividades enable row level security;
alter table public.chamadas enable row level security;
alter table public.presencas enable row level security;
alter table public.notas enable row level security;
alter table public.atestados enable row level security;
alter table public.temas_aula enable row level security;

-- 2. Tabela de Tentativas de Login (Bloqueio após 5 erros por 15 minutos)
create table if not exists public.tentativas_login (
  email text primary key,
  tentativas int not null default 0,
  bloqueado_ate timestamptz,
  updated_at timestamptz default now()
);
alter table public.tentativas_login enable row level security;

-- 3. Tabela de Configurações (LGPD / Instituição)
create table if not exists public.configuracoes (
  chave text primary key,
  valor text not null,
  updated_at timestamptz default now()
);
alter table public.configuracoes enable row level security;

insert into public.configuracoes (chave, valor)
values 
  ('instituicao', 'UNINOVE Medicina • BMF4 Neuro'),
  ('contato_email', 'coordenacao@uninove.br')
on conflict (chave) do nothing;

-- 4. Funções auxiliares de segurança com search_path fixo
create or replace function public.eh_professor_ativo()
returns boolean as $$
begin
  return exists (
    select 1 from public.professores
    where id = auth.uid() and ativo = true
  );
end;
$$ language plpgsql security definer set search_path = public, extensions;

create or replace function public.eh_admin()
returns boolean as $$
begin
  return exists (
    select 1 from public.professores
    where id = auth.uid() and ativo = true and papel = 'admin'
  );
end;
$$ language plpgsql security definer set search_path = public, extensions;

-- 5. Políticas de RLS (Idempotentes)
-- Explicação: O app identifica o professor logado através do token Supabase Auth (JWT),
-- cujo ID corresponde a auth.uid(). As políticas validam se auth.uid() pertence a um professor ativo
-- na tabela professores (eh_professor_ativo() e eh_admin()).
-- Usuários não autenticados (anon) têm acesso direto negado a todas as tabelas operacionais,
-- acessando dados exclusivamente via funções RPC públicas autorizadas (telao_estado, registrar_presenca_qr, registrar_presenca_codigo, listar_professores_login).

drop policy if exists "Professores leitura" on public.professores;
create policy "Professores leitura" on public.professores for select to authenticated using (public.eh_professor_ativo());

drop policy if exists "Professores escrita admin" on public.professores;
create policy "Professores escrita admin" on public.professores for all using (public.eh_admin()) with check (public.eh_admin());

drop policy if exists "Disciplinas auth" on public.disciplinas;
create policy "Disciplinas auth" on public.disciplinas for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());

drop policy if exists "Turmas auth" on public.turmas;
create policy "Turmas auth" on public.turmas for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());

drop policy if exists "Alunos auth" on public.alunos;
create policy "Alunos auth" on public.alunos for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());

drop policy if exists "Turma Alunos auth" on public.turma_alunos;
create policy "Turma Alunos auth" on public.turma_alunos for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());

drop policy if exists "Vinculos auth" on public.vinculos;
create policy "Vinculos auth" on public.vinculos for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());

drop policy if exists "Atividades auth" on public.atividades;
create policy "Atividades auth" on public.atividades for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());

drop policy if exists "Chamadas auth" on public.chamadas;
create policy "Chamadas auth" on public.chamadas for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());

drop policy if exists "Presencas auth" on public.presencas;
create policy "Presencas auth" on public.presencas for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());

drop policy if exists "Notas auth" on public.notas;
create policy "Notas auth" on public.notas for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());

drop policy if exists "Atestados auth" on public.atestados;
create policy "Atestados auth" on public.atestados for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());

drop policy if exists "Temas auth" on public.temas_aula;
create policy "Temas auth" on public.temas_aula for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());

drop policy if exists "Tentativas login auth" on public.tentativas_login;
create policy "Tentativas login auth" on public.tentativas_login for all using (true) with check (true);

drop policy if exists "Configuracoes leitura" on public.configuracoes;
create policy "Configuracoes leitura" on public.configuracoes for select using (true);

drop policy if exists "Configuracoes escrita admin" on public.configuracoes;
create policy "Configuracoes escrita admin" on public.configuracoes for all using (public.eh_admin()) with check (public.eh_admin());

-- 6. Bucket de Atestados privado e políticas de storage
update storage.buckets set public = false where id = 'atestados';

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

-- 7. Revogações de EXECUTE para anon em funções internas/administrativas
revoke all on function public.pin_dinamico(uuid, text, bigint) from public, anon, authenticated;
revoke all on function public._registrar_presenca_interna(uuid, text, text, text) from public, anon, authenticated;

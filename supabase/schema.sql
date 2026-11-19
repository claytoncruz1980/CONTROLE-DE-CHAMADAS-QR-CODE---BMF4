-- BMF4 Medicina Uninove Schema (Updated)

create extension if not exists "pgcrypto";

-- 1. Professores
create table if not exists public.professores (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  email text not null unique,
  papel text not null default 'professor' check (papel in ('admin','professor')),
  ativo boolean not null default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 2. Disciplinas
create table if not exists public.disciplinas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  codigo text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3. Turmas
create table if not exists public.turmas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  semestre text not null,
  ativa boolean not null default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 4. Alunos
create table if not exists public.alunos (
  id uuid primary key default gen_random_uuid(),
  ra text not null unique,
  nome text not null,
  email text,
  curso text,
  device_id text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 5. Turma Alunos
create table if not exists public.turma_alunos (
  turma_id uuid references public.turmas(id) on delete cascade,
  aluno_id uuid references public.alunos(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (turma_id, aluno_id)
);

-- 6. Vinculos
create table if not exists public.vinculos (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid references public.turmas(id) on delete cascade,
  disciplina_id uuid references public.disciplinas(id) on delete cascade,
  professor_id uuid references public.professores(id) on delete cascade,
  created_at timestamptz default now(),
  unique (turma_id, disciplina_id, professor_id)
);

-- 7. Atividades
create table if not exists public.atividades (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid references public.turmas(id) on delete cascade,
  disciplina_id uuid references public.disciplinas(id) on delete cascade,
  nome text not null,
  subtitulo text,
  ordem integer not null default 0,
  peso numeric not null default 1,
  nota_maxima numeric not null default 10,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 8. Chamadas (on delete set null for professor_id)
create table if not exists public.chamadas (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid references public.turmas(id) on delete cascade,
  disciplina_id uuid references public.disciplinas(id) on delete cascade,
  professor_id uuid references public.professores(id) on delete set null,
  categoria text not null check (categoria in ('teorica','pratica')),
  subtipo text check (subtipo in ('regular','atividade_pratica')),
  atividade_id uuid references public.atividades(id) on delete set null,
  laboratorio text check (laboratorio in ('anatomia','histologia','integrado')),
  titulo text,
  data_aula date not null default current_date,
  status text not null default 'aberta' check (status in ('aberta','encerrada')),
  pausada boolean not null default false,
  qr_intervalo_seg integer not null default 60 check (qr_intervalo_seg between 15 and 600),
  qr_secret text not null default encode(gen_random_bytes(16),'hex'),
  telao_key text not null default encode(gen_random_bytes(16),'hex'),
  encerrada_em timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 9. Presencas
create table if not exists public.presencas (
  id uuid primary key default gen_random_uuid(),
  chamada_id uuid references public.chamadas(id) on delete cascade,
  aluno_id uuid references public.alunos(id) on delete cascade,
  periodo text not null check (periodo in ('1a','2a')),
  status text not null check (status in ('presente','falta','justificada')),
  origem text not null check (origem in ('qr_dinamico','leitura_professor','manual')),
  device_id text,
  registrado_por uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (chamada_id, aluno_id, periodo)
);

create unique index if not exists presencas_device_idx on public.presencas(chamada_id, periodo, device_id) where device_id is not null;

-- 10. Notas
create table if not exists public.notas (
  id uuid primary key default gen_random_uuid(),
  atividade_id uuid references public.atividades(id) on delete cascade,
  aluno_id uuid references public.alunos(id) on delete cascade,
  valor numeric not null check (valor >= 0),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (atividade_id, aluno_id)
);

-- 11. Atestados
create table if not exists public.atestados (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid references public.alunos(id) on delete cascade,
  chamada_id uuid references public.chamadas(id) on delete set null,
  data_inicio date,
  data_fim date,
  motivo text,
  arquivo_path text,
  status text not null default 'pendente' check (status in ('pendente','aprovado','recusado')),
  analisado_por uuid references public.professores(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Trigger for updated_at (excluding turma_alunos)
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

do $$
declare
  t text;
begin
  foreach t in array array['professores','disciplinas','turmas','alunos','vinculos','atividades','chamadas','presencas','notas','atestados']
  loop
    execute format('
      drop trigger if exists set_updated_at on public.%I;
      create trigger set_updated_at
      before update on public.%I
      for each row
      execute function public.handle_updated_at();
    ', t, t);
  end loop;
end;
$$;

-- Enable RLS on all tables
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

-- Helper function: sistema_inicializado()
create or replace function public.sistema_inicializado()
returns boolean as $$
begin
  return exists (select 1 from public.professores);
end;
$$ language plpgsql security definer set search_path = public, extensions;

-- Helper function: eh_professor_ativo()
create or replace function public.eh_professor_ativo()
returns boolean as $$
begin
  return exists (
    select 1 from public.professores
    where id = auth.uid() and ativo = true
  );
end;
$$ language plpgsql security definer set search_path = public, extensions;

-- Helper function: eh_admin()
create or replace function public.eh_admin()
returns boolean as $$
begin
  return exists (
    select 1 from public.professores
    where id = auth.uid() and ativo = true and papel = 'admin'
  );
end;
$$ language plpgsql security definer set search_path = public, extensions;

-- RLS Policies (reexecutáveis com drop policy if exists)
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

-- Realtime Publication (reexecutável)
do $$
declare
  tbl text;
begin
  foreach tbl in array array['professores','disciplinas','turmas','alunos','turma_alunos','vinculos','atividades','chamadas','presencas','notas','atestados']
  loop
    if not exists (
      select 1 from pg_publication_tables 
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end;
$$;

-- Replica identity full
alter table public.professores replica identity full;
alter table public.disciplinas replica identity full;
alter table public.turmas replica identity full;
alter table public.alunos replica identity full;
alter table public.turma_alunos replica identity full;
alter table public.vinculos replica identity full;
alter table public.atividades replica identity full;
alter table public.chamadas replica identity full;
alter table public.presencas replica identity full;
alter table public.notas replica identity full;
alter table public.atestados replica identity full;

-- RPC: listar_professores_login()
create or replace function public.listar_professores_login()
returns table (
  id uuid,
  nome text,
  email text,
  papel text
) as $$
begin
  return query
    select p.id, p.nome, p.email, p.papel
    from public.professores p
    where p.ativo = true
    order by p.nome asc;
end;
$$ language plpgsql security definer set search_path = public, extensions;

-- RPC: encerrar_chamada()
create or replace function public.encerrar_chamada(p_chamada_id uuid)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_chamada public.chamadas%rowtype;
begin
  if not public.eh_professor_ativo() then
    raise exception 'Sem permissão para encerrar chamadas';
  end if;

  select * into v_chamada from public.chamadas where id = p_chamada_id for update;
  if not found then
    raise exception 'Chamada não encontrada';
  end if;

  if v_chamada.status = 'encerrada' then
    return json_build_object('ok', true, 'mensagem', 'A chamada já estava encerrada.');
  end if;

  insert into public.presencas (chamada_id, aluno_id, periodo, status, origem, registrado_por)
  select
    v_chamada.id,
    ta.aluno_id,
    p.periodo,
    case when exists (
      select 1 from public.atestados at
      where at.aluno_id = ta.aluno_id
        and at.status = 'aprovado'
        and (at.data_inicio is null or at.data_inicio <= v_chamada.data_aula)
        and (at.data_fim is null or at.data_fim >= v_chamada.data_aula)
    ) then 'justificada' else 'falta' end,
    'manual',
    auth.uid()
  from public.turma_alunos ta
  cross join (values ('1a'), ('2a')) as p(periodo)
  where ta.turma_id = v_chamada.turma_id
  on conflict (chamada_id, aluno_id, periodo) do nothing;

  update public.chamadas
     set status = 'encerrada', encerrada_em = now()
   where id = v_chamada.id;

  return json_build_object('ok', true, 'mensagem', 'Chamada encerrada.');
end;
$$;

-- RPC: telao_estado()
create or replace function public.telao_estado(
  p_chamada_id uuid,
  p_key text,
  p_periodo text default '1a'
)
returns json as $$
declare
  v_chamada record;
  v_turma record;
  v_disciplina record;
  v_atividade record;
  v_total_alunos int;
  v_total_presentes int;
  v_janela bigint;
  v_segundos_restantes int;
  v_token text;
  v_secret_payload text;
  v_current_epoch bigint;
begin
  select * into v_chamada from public.chamadas where id = p_chamada_id;
  if not found or v_chamada.telao_key <> p_key then
    raise exception 'Chave do telão inválida ou chamada não encontrada';
  end if;

  select * into v_turma from public.turmas where id = v_chamada.turma_id;
  select * into v_disciplina from public.disciplinas where id = v_chamada.disciplina_id;
  if v_chamada.atividade_id is not null then
    select * into v_atividade from public.atividades where id = v_chamada.atividade_id;
  end if;

  select count(*) into v_total_alunos from public.turma_alunos where turma_id = v_chamada.turma_id;

  if p_periodo = 'integral' then
    select count(distinct p1.aluno_id) into v_total_presentes
    from public.presencas p1
    join public.presencas p2 on p1.chamada_id = p2.chamada_id and p1.aluno_id = p2.aluno_id
    where p1.chamada_id = p_chamada_id
      and p1.periodo = '1a' and p1.status in ('presente','justificada')
      and p2.periodo = '2a' and p2.status in ('presente','justificada');
  else
    select count(distinct aluno_id) into v_total_presentes
    from public.presencas
    where chamada_id = p_chamada_id
      and periodo = p_periodo
      and status in ('presente','justificada');
  end if;

  v_current_epoch := extract(epoch from now())::bigint;
  v_janela := floor(v_current_epoch / v_chamada.qr_intervalo_seg)::bigint;
  v_segundos_restantes := v_chamada.qr_intervalo_seg - (v_current_epoch % v_chamada.qr_intervalo_seg)::int;

  v_secret_payload := v_chamada.id::text || '.' || p_periodo || '.' || v_janela::text;
  v_token := v_secret_payload || '.' || encode(hmac(v_secret_payload::bytea, v_chamada.qr_secret::bytea, 'sha256'), 'hex');

  return json_build_object(
    'status', v_chamada.status,
    'titulo', coalesce(v_chamada.titulo, v_atividade.nome, v_disciplina.nome),
    'categoria', v_chamada.categoria,
    'laboratorio', v_chamada.laboratorio,
    'atividade_nome', v_atividade.nome,
    'turma_nome', v_turma.nome,
    'disciplina_nome', v_disciplina.nome,
    'total_alunos', v_total_alunos,
    'total_presentes', v_total_presentes,
    'qr_intervalo_seg', v_chamada.qr_intervalo_seg,
    'segundos_restantes', v_segundos_restantes,
    'token', v_token,
    'periodo', p_periodo,
    'status_chamada', v_chamada.status
  );
end;
$$ language plpgsql security definer set search_path = public, extensions;

-- RPC: registrar_presenca_qr()
create or replace function public.registrar_presenca_qr(
  p_token text,
  p_ra text,
  p_device_id text default null
)
returns json as $$
declare
  v_parts text[];
  v_chamada_id uuid;
  v_periodo text;
  v_janela bigint;
  v_hash text;
  v_chamada record;
  v_aluno record;
  v_vinculo_existe boolean;
  v_secret_payload text;
  v_current_epoch bigint;
  v_janela_atual bigint;
  v_janela_anterior bigint;
  v_valid boolean := false;
  v_periodos text[];
  v_p text;
  v_primeiro_nome text;
  v_existing_status text;
begin
  v_parts := string_to_array(p_token, '.');
  if array_length(v_parts, 1) <> 4 then
    return json_build_object('ok', false, 'mensagem', 'QR Code inválido ou malformado.');
  end if;

  begin
    v_chamada_id := v_parts[1]::uuid;
    v_periodo := v_parts[2];
    v_janela := v_parts[3]::bigint;
    v_hash := v_parts[4];
  exception when others then
    return json_build_object('ok', false, 'mensagem', 'QR Code inválido ou malformado.');
  end;

  select * into v_chamada from public.chamadas where id = v_chamada_id;
  if not found then
    return json_build_object('ok', false, 'mensagem', 'Chamada não encontrada.');
  end if;

  if v_chamada.status <> 'aberta' then
    return json_build_object('ok', false, 'mensagem', 'Chamada encerrada pelo professor.');
  end if;

  v_current_epoch := extract(epoch from now())::bigint;
  v_janela_atual := floor(v_current_epoch / v_chamada.qr_intervalo_seg)::bigint;
  v_janela_anterior := v_janela_atual - 1;

  if v_janela = v_janela_atual or v_janela = v_janela_anterior then
    v_secret_payload := v_chamada.id::text || '.' || v_periodo || '.' || v_janela::text;
    if encode(hmac(v_secret_payload::bytea, v_chamada.qr_secret::bytea, 'sha256'), 'hex') = v_hash then
      v_valid := true;
    end if;
  end if;

  if not v_valid then
    return json_build_object('ok', false, 'mensagem', 'QR Code expirado. Aguarde a próxima rotação.');
  end if;

  select * into v_aluno from public.alunos where ra = p_ra;
  if not found then
    return json_build_object('ok', false, 'mensagem', 'RA não encontrado no sistema.');
  end if;

  select exists (
    select 1 from public.turma_alunos
    where turma_id = v_chamada.turma_id and aluno_id = v_aluno.id
  ) into v_vinculo_existe;

  if not v_vinculo_existe then
    return json_build_object('ok', false, 'mensagem', 'Aluno não pertence à turma desta chamada.');
  end if;

  if v_periodo = 'integral' then
    v_periodos := array['1a', '2a'];
  else
    v_periodos := array[v_periodo];
  end if;

  begin
    foreach v_p in array v_periodos
    loop
      select status into v_existing_status from public.presencas
      where chamada_id = v_chamada_id and aluno_id = v_aluno.id and periodo = v_p;

      if found and v_existing_status = 'presente' then
        continue;
      end if;

      insert into public.presencas (chamada_id, aluno_id, periodo, status, origem, device_id)
      values (v_chamada_id, v_aluno.id, v_p, 'presente', 'qr_dinamico', p_device_id)
      on conflict (chamada_id, aluno_id, periodo)
      do update set status = 'presente', origem = 'qr_dinamico', device_id = coalesce(excluded.device_id, public.presencas.device_id), updated_at = now();
    end loop;
  exception when unique_violation then
    return json_build_object('ok', false, 'mensagem', 'Este celular já registrou a presença de outro aluno nesta aula.');
  end;

  v_primeiro_nome := split_part(v_aluno.nome, ' ', 1);

  return json_build_object(
    'ok', true,
    'mensagem', 'Presença registrada com sucesso!',
    'nome_aluno', v_primeiro_nome
  );
end;
$$ language plpgsql security definer set search_path = public, extensions;

-- ===== Recursos do app antigo (equivale à migração 002) =====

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

-- Bucket de atestados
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

-- ===== 003 código curto =====
create extension if not exists pgcrypto with schema extensions;

-- 1) Coluna + geração automática (sem colisão) -------------------------
alter table public.chamadas add column if not exists codigo text;

create or replace function public.gerar_codigo_chamada()
returns trigger
language plpgsql
as $$
declare
  v_alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- sem 0/O/1/I
  v_codigo text;
  v_bytes bytea;
  i int;
begin
  if new.codigo is not null and new.codigo <> '' then
    new.codigo := upper(new.codigo);
    return new;
  end if;
  loop
    v_bytes := extensions.gen_random_bytes(5);
    v_codigo := 'BMF-';
    for i in 0..4 loop
      v_codigo := v_codigo || substr(v_alfabeto, (get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.chamadas where codigo = v_codigo);
  end loop;
  new.codigo := v_codigo;
  return new;
end;
$$;

drop trigger if exists trg_codigo_chamada on public.chamadas;
create trigger trg_codigo_chamada
before insert on public.chamadas
for each row execute function public.gerar_codigo_chamada();

-- Preenche as chamadas que já existem
create or replace function public._preencher_codigos()
returns void language plpgsql as $$
declare
  r record;
  v_alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_codigo text; v_bytes bytea; i int;
begin
  for r in select id from public.chamadas where codigo is null loop
    loop
      v_bytes := extensions.gen_random_bytes(5);
      v_codigo := 'BMF-';
      for i in 0..4 loop
        v_codigo := v_codigo || substr(v_alfabeto, (get_byte(v_bytes, i) % 32) + 1, 1);
      end loop;
      exit when not exists (select 1 from public.chamadas where codigo = v_codigo);
    end loop;
    update public.chamadas set codigo = v_codigo where id = r.id;
  end loop;
end $$;
select public._preencher_codigos();
drop function public._preencher_codigos();

create unique index if not exists chamadas_codigo_uidx on public.chamadas (codigo);

-- 2) Senha rotativa (6 dígitos) ----------------------------------------
create or replace function public.pin_dinamico(p_chamada_id uuid, p_periodo text, p_janela bigint)
returns text
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_secret text;
  v_hex text;
begin
  select qr_secret into v_secret from public.chamadas where id = p_chamada_id;
  if v_secret is null then return null; end if;
  v_hex := encode(hmac(('pin.' || p_chamada_id::text || '.' || p_periodo || '.' || p_janela::text)::bytea,
                       v_secret::bytea, 'sha256'), 'hex');
  return lpad((('x' || substr(v_hex, 1, 8))::bit(32)::bigint % 1000000)::text, 6, '0');
end;
$$;
-- ninguém de fora chama diretamente (revela a senha): só funções internas
revoke all on function public.pin_dinamico(uuid, text, bigint) from public, anon, authenticated;

-- 3) Registro de presença: lógica única, usada pelo QR e pelo código ----
create or replace function public._registrar_presenca_interna(
  p_chamada_id uuid,
  p_periodo text,
  p_ra text,
  p_device_id text
)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_chamada record;
  v_aluno record;
  v_turma_nome text;
  v_disciplina_nome text;
  v_periodos text[];
  v_p text;
  v_existing text;
begin
  select * into v_chamada from public.chamadas where id = p_chamada_id;
  if not found then
    return json_build_object('ok', false, 'mensagem', 'Chamada não encontrada.');
  end if;
  if v_chamada.status <> 'aberta' then
    return json_build_object('ok', false, 'mensagem', 'Chamada encerrada pelo professor.');
  end if;
  if v_chamada.pausada then
    return json_build_object('ok', false, 'mensagem', 'Chamada pausada pelo professor. Aguarde a retomada e tente de novo.');
  end if;

  select * into v_aluno from public.alunos where ra = btrim(p_ra);
  if not found then
    return json_build_object('ok', false, 'mensagem', 'RA não encontrado no sistema.');
  end if;

  if v_aluno.device_id is null then
    if p_device_id is not null then
       update public.alunos set device_id = p_device_id where id = v_aluno.id;
    end if;
  elsif v_aluno.device_id <> p_device_id then
    return json_build_object('ok', false, 'mensagem', 'Este RA já está vinculado a outro dispositivo. Solicite ao professor a liberação.');
  end if;

  if not exists (select 1 from public.turma_alunos
                 where turma_id = v_chamada.turma_id and aluno_id = v_aluno.id) then
    return json_build_object('ok', false, 'mensagem', 'Aluno não pertence à turma desta chamada.');
  end if;

  v_periodos := case when p_periodo = 'integral' then array['1a','2a'] else array[p_periodo] end;

  begin
    foreach v_p in array v_periodos loop
      select status into v_existing from public.presencas
       where chamada_id = p_chamada_id and aluno_id = v_aluno.id and periodo = v_p;
      if found and v_existing = 'presente' then
        continue;
      end if;
      insert into public.presencas (chamada_id, aluno_id, periodo, status, origem, device_id)
      values (p_chamada_id, v_aluno.id, v_p, 'presente', 'qr_dinamico', p_device_id)
      on conflict (chamada_id, aluno_id, periodo)
      do update set status = 'presente', origem = 'qr_dinamico',
                    device_id = coalesce(excluded.device_id, public.presencas.device_id),
                    updated_at = now();
    end loop;
  exception when unique_violation then
    return json_build_object('ok', false, 'mensagem', 'Este celular já registrou a presença de outro aluno nesta aula.');
  end;

  select nome into v_turma_nome from public.turmas where id = v_chamada.turma_id;
  select nome into v_disciplina_nome from public.disciplinas where id = v_chamada.disciplina_id;

  return json_build_object(
    'ok', true,
    'mensagem', 'Presença registrada com sucesso!',
    'nome', v_aluno.nome,
    'nome_aluno', split_part(v_aluno.nome, ' ', 1),
    'ra', v_aluno.ra,
    'chamada_id', v_chamada.id,
    'chamada_titulo', v_chamada.titulo,
    'turma_nome', v_turma_nome,
    'disciplina_nome', v_disciplina_nome,
    'data_aula', v_chamada.data_aula,
    'tipo_aula', v_chamada.tipo_aula,
    'laboratorio', v_chamada.laboratorio,
    'observacoes', v_chamada.observacoes,
    'horario', to_char(now() at time zone 'America/Sao_Paulo', 'HH24:MI')
  );
end;
$$;

drop function if exists public._registrar_presenca_interna(uuid, uuid, text, text);
create or replace function public._registrar_presenca_interna(
  p_chamada_id uuid,
  p_aluno_id uuid,
  p_tipo text,
  p_origem text default 'qr_dinamico'
)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_chamada public.chamadas%rowtype;
  v_chamada_json jsonb;
  v_aluno public.alunos%rowtype;
  v_periodos text[];
  v_p text;
  v_status text := 'presente';
  v_formato text;
  v_periodo_atual text;
begin
  select * into v_chamada from public.chamadas where id = p_chamada_id;
  if not found then
    return json_build_object('ok', false, 'codigo', 'erro', 'mensagem', 'Chamada não encontrada.');
  end if;

  select * into v_aluno from public.alunos where id = p_aluno_id;
  if not found then
    return json_build_object('ok', false, 'codigo', 'aluno_inexistente', 'mensagem', 'Aluno não encontrado.');
  end if;

  -- Valida se o aluno pertence à turma desta chamada
  if not exists (select 1 from public.turma_alunos where turma_id = v_chamada.turma_id and aluno_id = p_aluno_id) then
    return json_build_object('ok', false, 'codigo', 'fora_da_turma', 'mensagem', 'Aluno não pertence à turma desta chamada.');
  end if;

  v_chamada_json := to_jsonb(v_chamada);
  v_formato := coalesce(v_chamada_json->>'formato', '');
  v_periodo_atual := coalesce(v_chamada_json->>'periodo_atual', '1a');

  -- Suporte a p_tipo como período ('1a', '2a', 'integral') ou como status ('presente', 'falta', 'justificada')
  if p_tipo in ('1a', '2a', 'integral') then
    v_periodos := case when p_tipo = 'integral' then array['1a', '2a'] else array[p_tipo] end;
    v_status := 'presente';
  else
    if p_tipo in ('presente', 'falta', 'justificada') then
      v_status := p_tipo;
    end if;
    v_periodos := case
      when v_formato = 'integral' then array['1a', '2a']
      when v_periodo_atual = '2a' then array['2a']
      else array['1a']
    end;
  end if;

  foreach v_p in array v_periodos loop
    insert into public.presencas (chamada_id, aluno_id, periodo, status, origem, registrado_por)
    values (p_chamada_id, p_aluno_id, v_p, v_status, coalesce(p_origem, 'qr_dinamico'), auth.uid())
    on conflict (chamada_id, aluno_id, periodo)
    do update set
      status = excluded.status,
      origem = excluded.origem,
      registrado_por = coalesce(excluded.registrado_por, public.presencas.registrado_por),
      updated_at = now();
  end loop;

  return json_build_object(
    'ok', true,
    'codigo', 'ok',
    'mensagem', 'Presença registrada com sucesso!',
    'aluno_id', p_aluno_id,
    'nome', v_aluno.nome,
    'nome_aluno', split_part(v_aluno.nome, ' ', 1),
    'ra', v_aluno.ra
  );
end;
$$;
revoke all on function public._registrar_presenca_interna(uuid, uuid, text, text) from public, anon, authenticated;


-- 4) registrar_presenca_qr (token do QR) — reaproveita a lógica única ---
create or replace function public.registrar_presenca_qr(
  p_token text,
  p_ra text,
  p_device_id text default null
)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_parts text[];
  v_chamada_id uuid;
  v_periodo text;
  v_janela bigint;
  v_hash text;
  v_chamada record;
  v_janela_atual bigint;
begin
  v_parts := string_to_array(p_token, '.');
  if array_length(v_parts, 1) <> 4 then
    return json_build_object('ok', false, 'mensagem', 'QR Code inválido ou malformado.');
  end if;

  begin
    v_chamada_id := v_parts[1]::uuid;
    v_periodo := v_parts[2];
    v_janela := v_parts[3]::bigint;
    v_hash := v_parts[4];
  exception when others then
    return json_build_object('ok', false, 'mensagem', 'QR Code inválido ou malformado.');
  end;

  if v_periodo not in ('1a','2a','integral') then
    return json_build_object('ok', false, 'mensagem', 'QR Code inválido ou malformado.');
  end if;

  select * into v_chamada from public.chamadas where id = v_chamada_id;
  if not found then
    return json_build_object('ok', false, 'mensagem', 'Chamada não encontrada.');
  end if;
  if v_chamada.status <> 'aberta' then
    return json_build_object('ok', false, 'mensagem', 'Chamada encerrada pelo professor.');
  end if;

  v_janela_atual := floor(extract(epoch from now()) / v_chamada.qr_intervalo_seg)::bigint;
  if v_janela not in (v_janela_atual, v_janela_atual - 1)
     or encode(hmac((v_chamada.id::text || '.' || v_periodo || '.' || v_janela::text)::bytea,
                    v_chamada.qr_secret::bytea, 'sha256'), 'hex') <> v_hash then
    return json_build_object('ok', false, 'mensagem', 'QR Code expirado. Aguarde a próxima rotação.');
  end if;

  return public._registrar_presenca_interna(v_chamada_id, v_periodo, p_ra, p_device_id);
end;
$$;

-- 5) registrar_presenca_codigo (código curto + senha rotativa + RA) -----
create or replace function public.registrar_presenca_codigo(
  p_codigo text,
  p_pin text,
  p_ra text,
  p_device_id text default null
)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_chamada record;
  v_janela_atual bigint;
  v_periodo text;
  v_j bigint;
  v_achou text := null;
begin
  select * into v_chamada from public.chamadas where codigo = upper(btrim(p_codigo));
  if not found then
    return json_build_object('ok', false, 'mensagem', 'Código da aula não encontrado.');
  end if;
  if v_chamada.status <> 'aberta' then
    return json_build_object('ok', false, 'mensagem', 'Chamada encerrada pelo professor.');
  end if;

  v_janela_atual := floor(extract(epoch from now()) / v_chamada.qr_intervalo_seg)::bigint;

  foreach v_periodo in array array['integral','1a','2a'] loop
    foreach v_j in array array[v_janela_atual, v_janela_atual - 1] loop
      if public.pin_dinamico(v_chamada.id, v_periodo, v_j) = btrim(p_pin) then
        v_achou := v_periodo;
        exit;
      end if;
    end loop;
    exit when v_achou is not null;
  end loop;

  if v_achou is null then
    return json_build_object('ok', false, 'mensagem', 'Senha incorreta ou expirada. Confira a senha que está no telão.');
  end if;

  return public._registrar_presenca_interna(v_chamada.id, v_achou, p_ra, p_device_id);
end;
$$;

-- 6) telao_estado: devolve também código e senha do momento -------------
create or replace function public.telao_estado(
  p_chamada_id uuid,
  p_key text,
  p_periodo text default '1a'
)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_chamada record;
  v_turma record;
  v_disciplina record;
  v_atividade record;
  v_total_alunos int;
  v_total_presentes int;
  v_janela bigint;
  v_segundos_restantes int;
  v_token text;
  v_payload text;
  v_epoch bigint;
begin
  if p_periodo not in ('1a','2a','integral') then
    raise exception 'Período inválido';
  end if;

  select * into v_chamada from public.chamadas where id = p_chamada_id;
  if not found or v_chamada.telao_key <> p_key then
    raise exception 'Chave do telão inválida ou chamada não encontrada';
  end if;

  select * into v_turma from public.turmas where id = v_chamada.turma_id;
  select * into v_disciplina from public.disciplinas where id = v_chamada.disciplina_id;
  if v_chamada.atividade_id is not null then
    select * into v_atividade from public.atividades where id = v_chamada.atividade_id;
  end if;

  select count(*) into v_total_alunos from public.turma_alunos where turma_id = v_chamada.turma_id;

  if p_periodo = 'integral' then
    select count(distinct p1.aluno_id) into v_total_presentes
      from public.presencas p1
      join public.presencas p2 on p1.chamada_id = p2.chamada_id and p1.aluno_id = p2.aluno_id
     where p1.chamada_id = p_chamada_id
       and p1.periodo = '1a' and p1.status in ('presente','justificada')
       and p2.periodo = '2a' and p2.status in ('presente','justificada');
  else
    select count(distinct aluno_id) into v_total_presentes
      from public.presencas
     where chamada_id = p_chamada_id and periodo = p_periodo
       and status in ('presente','justificada');
  end if;

  v_epoch := extract(epoch from now())::bigint;
  v_janela := floor(v_epoch / v_chamada.qr_intervalo_seg)::bigint;
  v_segundos_restantes := v_chamada.qr_intervalo_seg - (v_epoch % v_chamada.qr_intervalo_seg)::int;

  v_payload := v_chamada.id::text || '.' || p_periodo || '.' || v_janela::text;
  v_token := v_payload || '.' || encode(hmac(v_payload::bytea, v_chamada.qr_secret::bytea, 'sha256'), 'hex');

  return json_build_object(
    'status', v_chamada.status,
    'titulo', coalesce(v_chamada.titulo, v_atividade.titulo, v_disciplina.nome),
    'categoria', v_chamada.categoria,
    'laboratorio', v_chamada.laboratorio,
    'atividade_nome', v_atividade.nome,
    'turma_nome', v_turma.nome,
    'disciplina_nome', v_disciplina.nome,
    'total_alunos', v_total_alunos,
    'total_presentes', v_total_presentes,
    'qr_intervalo_seg', v_chamada.qr_intervalo_seg,
    'segundos_restantes', v_segundos_restantes,
    'token', v_token,
    'codigo', v_chamada.codigo,
    'pin', public.pin_dinamico(v_chamada.id, p_periodo, v_janela),
    'periodo', p_periodo,
    'status_chamada', v_chamada.status,
    'pausada', v_chamada.pausada
  );
end;
$$;

create or replace function public.liberar_dispositivo_aluno(p_aluno_id uuid)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.eh_professor_ativo() then
    raise exception 'Sem permissão';
  end if;
  update public.alunos set device_id = null where id = p_aluno_id;
  return json_build_object('ok', true, 'mensagem', 'Dispositivo liberado com sucesso.');
end;
$$;


-- 7) Realtime já cobre a tabela chamadas; nada a fazer.

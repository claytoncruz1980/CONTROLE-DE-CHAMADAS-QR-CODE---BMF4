-- BMF4 Medicina Uninove Schema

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

-- 8. Chamadas
create table if not exists public.chamadas (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid references public.turmas(id) on delete cascade,
  disciplina_id uuid references public.disciplinas(id) on delete cascade,
  professor_id uuid references public.professores(id) on delete cascade,
  categoria text not null check (categoria in ('teorica','pratica')),
  subtipo text check (subtipo in ('regular','atividade_pratica')),
  atividade_id uuid references public.atividades(id) on delete set null,
  laboratorio text check (laboratorio in ('anatomia','histologia','integrado')),
  titulo text,
  data_aula date not null default current_date,
  status text not null default 'aberta' check (status in ('aberta','encerrada')),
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
  registrado_por uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (chamada_id, aluno_id, periodo)
);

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

-- Trigger for updated_at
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
  foreach t in array array['professores','disciplinas','turmas','alunos','turma_alunos','vinculos','atividades','chamadas','presencas','notas','atestados']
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

-- RLS Policies
create policy "Professores leitura" on public.professores for select using (true);
create policy "Professores escrita admin" on public.professores for all using (public.eh_admin()) with check (public.eh_admin());

create policy "Disciplinas auth" on public.disciplinas for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());
create policy "Turmas auth" on public.turmas for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());
create policy "Alunos auth" on public.alunos for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());
create policy "Turma Alunos auth" on public.turma_alunos for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());
create policy "Vinculos auth" on public.vinculos for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());
create policy "Atividades auth" on public.atividades for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());
create policy "Chamadas auth" on public.chamadas for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());
create policy "Presencas auth" on public.presencas for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());
create policy "Notas auth" on public.notas for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());
create policy "Atestados auth" on public.atestados for all using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());

-- Realtime Publication
drop publication if exists supabase_realtime;
create publication supabase_realtime for table
  public.professores,
  public.disciplinas,
  public.turmas,
  public.alunos,
  public.turma_alunos,
  public.vinculos,
  public.atividades,
  public.chamadas,
  public.presencas,
  public.notas,
  public.atestados;

-- Replica identity full for all tables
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
  -- Validate telao_key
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

  select count(distinct aluno_id) into v_total_presentes
  from public.presencas
  where chamada_id = p_chamada_id
    and periodo = p_periodo
    and status in ('presente','justificada');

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
    'periodo', p_periodo
  );
end;
$$ language plpgsql security definer set search_path = public, extensions;

-- RPC: registrar_presenca_qr()
create or replace function public.registrar_presenca_qr(
  p_token text,
  p_ra text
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
begin
  v_parts := string_to_array(p_token, '.');
  if array_length(v_parts, 1) <> 4 then
    return json_build_object('ok', false, 'mensagem', 'QR Code inválido ou malformado.');
  end if;

  v_chamada_id := v_parts[1]::uuid;
  v_periodo := v_parts[2];
  v_janela := v_parts[3]::bigint;
  v_hash := v_parts[4];

  select * into v_chamada from public.chamadas where id = v_chamada_id;
  if not found then
    return json_build_object('ok', false, 'mensagem', 'Chamada não encontrada.');
  end if;

  if v_chamada.status <> 'aberta' then
    return json_build_object('ok', false, 'mensagem', 'Chamada encerrada pelo professor.');
  end if;

  -- Validate HMAC for current or previous window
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

  -- Find student by RA
  select * into v_aluno from public.alunos where ra = p_ra;
  if not found then
    return json_build_object('ok', false, 'mensagem', 'RA não encontrado no sistema.');
  end if;

  -- Check if student belongs to the class
  select exists (
    select 1 from public.turma_alunos
    where turma_id = v_chamada.turma_id and aluno_id = v_aluno.id
  ) into v_vinculo_existe;

  if not v_vinculo_existe then
    return json_build_object('ok', false, 'mensagem', 'Aluno não pertence à turma desta chamada.');
  end if;

  -- Determine periods to register (if p_periodo is 'integral', record both '1a' and '2a', otherwise record specific)
  if v_periodo = 'integral' then
    v_periodos := array['1a', '2a'];
  else
    v_periodos := array[v_periodo];
  end if;

  foreach v_p in array v_periodos
  loop
    insert into public.presencas (chamada_id, aluno_id, periodo, status, origem)
    values (v_chamada_id, v_aluno.id, v_p, 'presente', 'qr_dinamico')
    on conflict (chamada_id, aluno_id, periodo)
    do update set status = 'presente', origem = 'qr_dinamico', updated_at = now();
  end loop;

  return json_build_object(
    'ok', true,
    'mensagem', 'Presença registrada com sucesso!',
    'nome_aluno', v_aluno.nome
  );
end;
$$ language plpgsql security definer set search_path = public, extensions;

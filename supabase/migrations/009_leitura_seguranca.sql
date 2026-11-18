-- 009_leitura_seguranca.sql  (revisado)
-- Idempotente. Rode DEPOIS do 008. Supabase > SQL Editor > New query > Run.
--
-- O que faz:
--  1) Tabela presenca_alertas (tentativas de RA fora da turma / inexistente) com Realtime.
--  2) _registrar_presenca_interna devolve `ok` + `codigo` (ok, ja_presente, fora_da_turma,
--     ra_inexistente, pausada, encerrada, dispositivo_repetido, periodo_invalido, erro).
--  3) registrar_presenca_professor usa a mesma lógica (origem 'leitura_professor').
--  4) adicionar_aluno_turma_e_registrar (cadastra/vincula e registra).
--  5) pausar_chamada e encerrar_chamada passam a validar o dono da chamada.

-- 1) Alertas -------------------------------------------------------------------
create table if not exists public.presenca_alertas (
  id uuid primary key default gen_random_uuid(),
  chamada_id uuid not null references public.chamadas(id) on delete cascade,
  ra text not null,
  aluno_id uuid references public.alunos(id) on delete set null,
  motivo text not null check (motivo in ('fora_da_turma', 'ra_inexistente')),
  resolvido boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists presenca_alertas_chamada_idx on public.presenca_alertas (chamada_id, resolvido);
-- no máximo 1 alerta pendente por chamada + RA + motivo (evita repetir a cada tentativa)
create unique index if not exists presenca_alertas_pendente_uidx
  on public.presenca_alertas (chamada_id, ra, motivo) where resolvido = false;

alter table public.presenca_alertas enable row level security;

drop policy if exists "Alertas leitura" on public.presenca_alertas;
create policy "Alertas leitura" on public.presenca_alertas
  for select to authenticated using (public.eh_professor_ativo());

drop policy if exists "Alertas escrita" on public.presenca_alertas;
drop policy if exists "Alertas atualizar" on public.presenca_alertas;
create policy "Alertas atualizar" on public.presenca_alertas
  for update to authenticated using (public.eh_professor_ativo()) with check (public.eh_professor_ativo());
-- (inserções só acontecem dentro das funções security definer abaixo)

do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'presenca_alertas') then
    alter publication supabase_realtime add table public.presenca_alertas;
  end if;
end $$;
alter table public.presenca_alertas replica identity full;

-- 2) Colunas de pausa ----------------------------------------------------------
alter table public.chamadas add column if not exists pausada_por uuid references public.professores(id) on delete set null;
alter table public.chamadas add column if not exists pausada_em timestamptz;

-- Quem pode controlar (pausar, encerrar, registrar RA) uma chamada:
-- admin, o professor da chamada, ou professor vinculado àquela turma + disciplina.
create or replace function public._pode_controlar_chamada(p_chamada_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select public.eh_professor_ativo() and exists (
    select 1 from public.chamadas c
     where c.id = p_chamada_id
       and (
         public.eh_admin()
         or c.professor_id = auth.uid()
         or exists (select 1 from public.vinculos v
                     where v.professor_id = auth.uid()
                       and v.turma_id = c.turma_id
                       and v.disciplina_id = c.disciplina_id)
       )
  );
$$;
revoke all on function public._pode_controlar_chamada(uuid) from public, anon;
grant execute on function public._pode_controlar_chamada(uuid) to authenticated;

-- 3) Lógica única de registro --------------------------------------------------
drop function if exists public._registrar_presenca_interna(uuid, text, text, text);

create or replace function public._registrar_presenca_interna(
  p_chamada_id uuid,
  p_periodo text,
  p_ra text,
  p_device_id text,
  p_origem text default 'qr_dinamico',
  p_alertar boolean default true,
  p_ignorar_pausa boolean default false
)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_chamada public.chamadas%rowtype;
  v_ra text := btrim(coalesce(p_ra, ''));
  v_aluno_id uuid;
  v_aluno_nome text;
  v_periodos text[];
  v_faltando text[] := '{}';
  v_p text;
  v_hora timestamptz;
  v_origem text;
  v_hora_ja timestamptz;
  v_origem_ja text;
begin
  if p_periodo not in ('1a', '2a', 'integral') then
    return json_build_object('ok', false, 'codigo', 'periodo_invalido', 'mensagem', 'Período inválido.');
  end if;
  if v_ra = '' then
    return json_build_object('ok', false, 'codigo', 'ra_inexistente', 'mensagem', 'Informe o RA.');
  end if;

  select * into v_chamada from public.chamadas where id = p_chamada_id;
  if not found then
    return json_build_object('ok', false, 'codigo', 'erro', 'mensagem', 'Chamada não encontrada.');
  end if;
  if v_chamada.status <> 'aberta' then
    return json_build_object('ok', false, 'codigo', 'encerrada', 'mensagem', 'Chamada encerrada pelo professor.');
  end if;
  if coalesce(v_chamada.pausada, false) and not p_ignorar_pausa then
    return json_build_object('ok', false, 'codigo', 'pausada',
      'mensagem', 'Chamada pausada pelo professor. Aguarde a retomada e tente de novo.');
  end if;

  select id, nome into v_aluno_id, v_aluno_nome from public.alunos where ra = v_ra;
  if v_aluno_id is null then
    if p_alertar then
      insert into public.presenca_alertas (chamada_id, ra, motivo)
      values (p_chamada_id, v_ra, 'ra_inexistente')
      on conflict (chamada_id, ra, motivo) where resolvido = false do nothing;
    end if;
    return json_build_object('ok', false, 'codigo', 'ra_inexistente', 'ra', v_ra,
      'mensagem', 'RA não encontrado no sistema.');
  end if;

  if not exists (select 1 from public.turma_alunos
                  where turma_id = v_chamada.turma_id and aluno_id = v_aluno_id) then
    if p_alertar then
      insert into public.presenca_alertas (chamada_id, ra, aluno_id, motivo)
      values (p_chamada_id, v_ra, v_aluno_id, 'fora_da_turma')
      on conflict (chamada_id, ra, motivo) where resolvido = false do nothing;
    end if;
    return json_build_object('ok', false, 'codigo', 'fora_da_turma', 'ra', v_ra,
      'aluno_id', v_aluno_id, 'nome', v_aluno_nome,
      'mensagem', 'Aluno não pertence à turma desta chamada.');
  end if;

  v_periodos := case when p_periodo = 'integral' then array['1a', '2a'] else array[p_periodo] end;

  foreach v_p in array v_periodos loop
    select updated_at, origem into v_hora, v_origem
      from public.presencas
     where chamada_id = p_chamada_id and aluno_id = v_aluno_id
       and periodo = v_p and status = 'presente';
    if found then
      v_hora_ja := coalesce(v_hora_ja, v_hora);
      v_origem_ja := coalesce(v_origem_ja, v_origem);
    else
      v_faltando := v_faltando || v_p;
    end if;
  end loop;

  -- já estava presente em todos os períodos pedidos: não sobrescreve
  if coalesce(array_length(v_faltando, 1), 0) = 0 then
    return json_build_object('ok', false, 'codigo', 'ja_presente',
      'nome', v_aluno_nome, 'nome_aluno', split_part(v_aluno_nome, ' ', 1), 'ra', v_ra,
      'hora', v_hora_ja, 'origem', v_origem_ja,
      'mensagem', split_part(v_aluno_nome, ' ', 1) || ' já registrou presença às '
        || to_char(v_hora_ja at time zone 'America/Sao_Paulo', 'HH24:MI')
        || case v_origem_ja
             when 'qr_dinamico' then ' (pelo QR).'
             when 'leitura_professor' then ' (pelo professor).'
             else ' (manual).'
           end);
  end if;

  begin
    foreach v_p in array v_faltando loop
      insert into public.presencas (chamada_id, aluno_id, periodo, status, origem, device_id, registrado_por)
      values (p_chamada_id, v_aluno_id, v_p, 'presente', p_origem, p_device_id,
              case when p_origem = 'leitura_professor' then auth.uid() else null end)
      on conflict (chamada_id, aluno_id, periodo)
      do update set status = 'presente',
                    origem = excluded.origem,
                    device_id = coalesce(excluded.device_id, public.presencas.device_id),
                    registrado_por = coalesce(excluded.registrado_por, public.presencas.registrado_por),
                    updated_at = now();
    end loop;
  exception when unique_violation then
    return json_build_object('ok', false, 'codigo', 'dispositivo_repetido',
      'mensagem', 'Este celular já registrou a presença de outro aluno nesta aula.');
  end;

  update public.presenca_alertas set resolvido = true
   where chamada_id = p_chamada_id and ra = v_ra and resolvido = false;

  return json_build_object('ok', true, 'codigo', 'ok', 'mensagem', 'Presença registrada com sucesso!',
    'nome', v_aluno_nome, 'nome_aluno', split_part(v_aluno_nome, ' ', 1), 'ra', v_ra);
end;
$$;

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
  v_aluno public.alunos%rowtype;
  v_periodos text[];
  v_p text;
  v_status text := 'presente';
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

  -- Suporte a p_tipo como período ('1a', '2a', 'integral') ou como status ('presente', 'falta', 'justificada')
  if p_tipo in ('1a', '2a', 'integral') then
    v_periodos := case when p_tipo = 'integral' then array['1a', '2a'] else array[p_tipo] end;
    v_status := 'presente';
  else
    if p_tipo in ('presente', 'falta', 'justificada') then
      v_status := p_tipo;
    end if;
    v_periodos := case
      when v_chamada.formato = 'integral' then array['1a', '2a']
      when coalesce(v_chamada.periodo_atual, '1a') = '2a' then array['2a']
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


-- 4) Leitura de RA pelo professor ------------------------------------------------
create or replace function public.registrar_presenca_professor(
  p_chamada_id uuid,
  p_periodo text,
  p_ra text
)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public._pode_controlar_chamada(p_chamada_id) then
    raise exception 'Você não é responsável por esta chamada';
  end if;
  -- professor registra mesmo com a chamada pausada; não gera alerta
  return public._registrar_presenca_interna(p_chamada_id, p_periodo, p_ra, null, 'leitura_professor', false, true);
end;
$$;
revoke all on function public.registrar_presenca_professor(uuid, text, text) from public, anon;
grant execute on function public.registrar_presenca_professor(uuid, text, text) to authenticated;

-- 5) Cadastrar / adicionar à turma e registrar ----------------------------------
create or replace function public.adicionar_aluno_turma_e_registrar(
  p_chamada_id uuid,
  p_periodo text,
  p_ra text,
  p_nome text default null,
  p_curso text default 'Medicina'
)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_chamada public.chamadas%rowtype;
  v_ra text := btrim(coalesce(p_ra, ''));
  v_aluno_id uuid;
begin
  if not public._pode_controlar_chamada(p_chamada_id) then
    raise exception 'Você não é responsável por esta chamada';
  end if;
  if v_ra = '' then
    raise exception 'Informe o RA';
  end if;

  select * into v_chamada from public.chamadas where id = p_chamada_id;
  if v_chamada.status <> 'aberta' then
    return json_build_object('ok', false, 'codigo', 'encerrada', 'mensagem', 'Chamada encerrada pelo professor.');
  end if;

  select id into v_aluno_id from public.alunos where ra = v_ra;
  if v_aluno_id is null then
    if btrim(coalesce(p_nome, '')) = '' then
      raise exception 'Informe o nome do aluno para cadastrar';
    end if;
    insert into public.alunos (ra, nome, curso)
    values (v_ra, btrim(p_nome), coalesce(nullif(btrim(coalesce(p_curso, '')), ''), 'Medicina'))
    on conflict (ra) do nothing;
    select id into v_aluno_id from public.alunos where ra = v_ra;
  end if;

  insert into public.turma_alunos (turma_id, aluno_id)
  values (v_chamada.turma_id, v_aluno_id)
  on conflict do nothing;

  return public._registrar_presenca_interna(p_chamada_id, p_periodo, v_ra, null, 'leitura_professor', false, true);
end;
$$;
revoke all on function public.adicionar_aluno_turma_e_registrar(uuid, text, text, text, text) from public, anon;
grant execute on function public.adicionar_aluno_turma_e_registrar(uuid, text, text, text, text) to authenticated;

-- Dispensar um alerta sem cadastrar ("Ignorar")
create or replace function public.ignorar_alerta_presenca(p_alerta_id uuid)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_chamada_id uuid;
begin
  select chamada_id into v_chamada_id from public.presenca_alertas where id = p_alerta_id;
  if v_chamada_id is null or not public._pode_controlar_chamada(v_chamada_id) then
    raise exception 'Sem permissão';
  end if;
  update public.presenca_alertas set resolvido = true where id = p_alerta_id;
end;
$$;
revoke all on function public.ignorar_alerta_presenca(uuid) from public, anon;
grant execute on function public.ignorar_alerta_presenca(uuid) to authenticated;

-- 6) Pausar / retomar (mesmo nome usado pelo app) --------------------------------
create or replace function public.pausar_chamada(p_chamada_id uuid, p_pausada boolean)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_status text;
  v_em timestamptz;
begin
  select status into v_status from public.chamadas where id = p_chamada_id for update;
  if not found then
    raise exception 'Chamada não encontrada';
  end if;
  if not public._pode_controlar_chamada(p_chamada_id) then
    raise exception 'Você não é responsável por esta chamada';
  end if;
  if v_status <> 'aberta' then
    raise exception 'Esta chamada já foi encerrada';
  end if;

  v_em := case when p_pausada then now() else null end;
  update public.chamadas
     set pausada = p_pausada,
         pausada_por = case when p_pausada then auth.uid() else null end,
         pausada_em = v_em
   where id = p_chamada_id;

  return json_build_object('ok', true, 'pausada', p_pausada, 'pausada_em', v_em);
end;
$$;
revoke all on function public.pausar_chamada(uuid, boolean) from public, anon;
grant execute on function public.pausar_chamada(uuid, boolean) to authenticated;

-- 7) Encerrar (valida dono, limpa pausa, devolve resumo) --------------------------
create or replace function public.encerrar_chamada(p_chamada_id uuid)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_chamada public.chamadas%rowtype;
  v_total int;
  v_p1 int; v_p2 int; v_f1 int; v_f2 int; v_j int;
begin
  select * into v_chamada from public.chamadas where id = p_chamada_id for update;
  if not found then
    raise exception 'Chamada não encontrada';
  end if;
  if not public._pode_controlar_chamada(p_chamada_id) then
    raise exception 'Você não é responsável por esta chamada';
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
     set status = 'encerrada', pausada = false, pausada_por = null, pausada_em = null, encerrada_em = now()
   where id = v_chamada.id;

  update public.presenca_alertas set resolvido = true where chamada_id = v_chamada.id and resolvido = false;

  select count(*) into v_total from public.turma_alunos where turma_id = v_chamada.turma_id;
  select count(*) filter (where periodo = '1a' and status = 'presente'),
         count(*) filter (where periodo = '2a' and status = 'presente'),
         count(*) filter (where periodo = '1a' and status = 'falta'),
         count(*) filter (where periodo = '2a' and status = 'falta'),
         count(*) filter (where status = 'justificada')
    into v_p1, v_p2, v_f1, v_f2, v_j
    from public.presencas where chamada_id = v_chamada.id;

  return json_build_object('ok', true, 'mensagem', 'Chamada encerrada.',
    'resumo', json_build_object('total_alunos', v_total,
      'presentes_1a', v_p1, 'presentes_2a', v_p2,
      'faltas_1a', v_f1, 'faltas_2a', v_f2, 'justificadas', v_j));
end;
$$;
revoke all on function public.encerrar_chamada(uuid) from public, anon;
grant execute on function public.encerrar_chamada(uuid) to authenticated;

notify pgrst, 'reload schema';

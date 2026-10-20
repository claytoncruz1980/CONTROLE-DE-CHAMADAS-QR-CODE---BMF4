-- Migration 001: BMF4 Correções

create extension if not exists "pgcrypto";

-- 1) Sistema inicializado
create or replace function public.sistema_inicializado()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (select 1 from public.professores);
$$;

-- 2) Política de leitura de professores restrita a autenticados ativos
drop policy if exists "Professores leitura" on public.professores;
create policy "Professores leitura" on public.professores
  for select to authenticated
  using (public.eh_professor_ativo());

-- 3) Excluir professor não apaga o histórico de chamadas (on delete set null)
alter table public.chamadas drop constraint if exists chamadas_professor_id_fkey;
alter table public.chamadas
  add constraint chamadas_professor_id_fkey
  foreign key (professor_id) references public.professores(id) on delete set null;

-- 4) Remover trigger updated_at de turma_alunos
drop trigger if exists set_updated_at on public.turma_alunos;

-- 5) Adicionar coluna device_id em presencas se não existir
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='presencas' and column_name='device_id') then
    alter table public.presencas add column device_id text;
  end if;
end $$;

-- Unique constraint por device_id, chamada_id, periodo (anti-fraude: um celular por aluno por período)
alter table public.presencas drop constraint if exists presencas_device_periodo_unique;
create unique index if not exists presencas_device_idx on public.presencas(chamada_id, periodo, device_id) where device_id is not null;

-- 6) RPC encerrar_chamada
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

-- 7) RPC telao_estado atualizada para integral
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

-- 8) RPC registrar_presenca_qr com device_id e primeiro nome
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

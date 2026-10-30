-- Migration 007: pausar / retomar chamada (idempotente)
-- Rode no Supabase: SQL Editor > New query > cole tudo > Run.

alter table public.chamadas add column if not exists pausada boolean not null default false;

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

  return json_build_object('ok', true, 'mensagem', 'Presença registrada com sucesso!',
                           'nome_aluno', split_part(v_aluno.nome, ' ', 1));
end;
$$;
revoke all on function public._registrar_presenca_interna(uuid, text, text, text) from public, anon, authenticated;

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
    'codigo', v_chamada.codigo,
    'pin', public.pin_dinamico(v_chamada.id, p_periodo, v_janela),
    'periodo', p_periodo,
    'status_chamada', v_chamada.status,
    'pausada', v_chamada.pausada
  );
end;
$$;


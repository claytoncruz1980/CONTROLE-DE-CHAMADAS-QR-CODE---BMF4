-- 016_comprovante_biosseguranca.sql
-- Inclui metadados da aula e observacoes/biossegurança no retorno de _registrar_presenca_interna
-- para exibição imediata no comprovante do aluno (QR dinâmico e código curto).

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
  v_turma_nome text;
  v_disciplina_nome text;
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

  select nome into v_turma_nome from public.turmas where id = v_chamada.turma_id;
  select nome into v_disciplina_nome from public.disciplinas where id = v_chamada.disciplina_id;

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

  if coalesce(array_length(v_faltando, 1), 0) = 0 then
    return json_build_object('ok', false, 'codigo', 'ja_presente',
      'nome', v_aluno_nome, 'nome_aluno', split_part(v_aluno_nome, ' ', 1), 'ra', v_ra,
      'hora', v_hora_ja, 'origem', v_origem_ja,
      'chamada_id', v_chamada.id,
      'chamada_titulo', v_chamada.titulo,
      'turma_nome', v_turma_nome,
      'disciplina_nome', v_disciplina_nome,
      'data_aula', v_chamada.data_aula,
      'tipo_aula', v_chamada.tipo_aula,
      'laboratorio', v_chamada.laboratorio,
      'observacoes', v_chamada.observacoes,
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

  return json_build_object(
    'ok', true,
    'codigo', 'ok',
    'mensagem', 'Presença registrada com sucesso!',
    'nome', v_aluno_nome,
    'nome_aluno', split_part(v_aluno_nome, ' ', 1),
    'ra', v_ra,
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

revoke all on function public._registrar_presenca_interna(uuid, text, text, text, text, boolean, boolean)
  from public, anon, authenticated;

notify pgrst, 'reload schema';

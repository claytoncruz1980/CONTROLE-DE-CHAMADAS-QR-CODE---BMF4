-- 015_registrar_presenca_interna.sql
-- Cria/atualiza a versão canônica de _registrar_presenca_interna(uuid, uuid, text, text)
-- executada após 011_chamadas_periodos.sql, com DROP prévio para evitar conflitos de tipo/retorno.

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
  if not exists (
    select 1 from public.turma_alunos
    where turma_id = v_chamada.turma_id and aluno_id = p_aluno_id
  ) then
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

notify pgrst, 'reload schema';

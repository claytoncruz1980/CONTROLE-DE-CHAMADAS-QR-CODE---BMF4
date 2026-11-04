-- 012_fix_encerrar_aula.sql

-- Atualiza a função encerrar_aula para preencher faltas automaticamente, igual a encerrar_chamada
create or replace function public.encerrar_aula(p_chamada_id uuid)
returns public.chamadas language plpgsql security definer as $$
declare
  v_chamada public.chamadas;
begin
  if not public.eh_professor_ativo() then raise exception 'Sem permissão'; end if;
  
  select * into v_chamada from public.chamadas where id = p_chamada_id for update;
  if not found then raise exception 'Chamada não encontrada'; end if;

  -- Insere faltas para quem não tem presença registrada (1a e 2a aula)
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

  -- Fecha a chamada
  update public.chamadas set etapa = 'encerrada', encerrada_em = now() 
  where id = p_chamada_id returning * into v_chamada;
  
  return v_chamada;
end;
$$;

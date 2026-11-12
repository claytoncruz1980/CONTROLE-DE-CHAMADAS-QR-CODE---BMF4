-- 013_vincular_dispositivo.sql

-- 1. Adicionar column device_id em alunos
alter table public.alunos add column if not exists device_id text;

-- 2. RPC para liberar dispositivo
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

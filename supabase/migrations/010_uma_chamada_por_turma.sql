-- 010_uma_chamada_por_turma.sql
-- Garante que cada turma só pode ter 1 chamada com status 'aberta' por vez.
-- Primeiro fecha ou limpa chamadas duplicadas abertas na mesma turma para evitar conflito de índice único.

update public.chamadas
set status = 'encerrada', encerrada_em = now()
where id in (
  select id from (
    select id, row_number() over (partition by turma_id order by created_at desc) as rn
    from public.chamadas
    where status = 'aberta'
  ) t where t.rn > 1
);

create unique index if not exists chamadas_uma_aberta_por_turma_idx
  on public.chamadas (turma_id)
  where status = 'aberta';

create or replace function public.verificar_chamada_aberta_unica()
returns trigger
language plpgsql
security definer
as $$
begin
  if new.status = 'aberta' then
    if exists (
      select 1 from public.chamadas
      where turma_id = new.turma_id
        and status = 'aberta'
        and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid)
    ) then
      raise exception 'Já existe uma chamada aberta para esta turma. Encerre a chamada atual antes de abrir uma nova.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_verificar_chamada_aberta on public.chamadas;
create trigger trg_verificar_chamada_aberta
  before insert or update of status, turma_id on public.chamadas
  for each row
  execute function public.verificar_chamada_aberta_unica();

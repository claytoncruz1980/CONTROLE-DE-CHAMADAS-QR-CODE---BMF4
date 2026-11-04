-- 009_chamadas_periodos.sql

-- 1. Atividades: nova coluna tipo
alter table public.atividades add column if not exists tipo text check (tipo in ('teorica','pratica','prova'));

-- 2. Chamadas: novas colunas
alter table public.chamadas add column if not exists formato text check (formato in ('1a_2a','integral'));
alter table public.chamadas add column if not exists tipo_aula text check (tipo_aula in ('aula','atividade','prova'));
alter table public.chamadas add column if not exists periodo_atual text check (periodo_atual in ('1a','2a','integral'));
alter table public.chamadas add column if not exists etapa text default 'p1_aberta' check (etapa in ('p1_aberta','intervalo','p2_aberta','encerrada'));
alter table public.chamadas add column if not exists p1_encerrada_em timestamptz;
alter table public.chamadas add column if not exists p2_aberta_em timestamptz;
alter table public.chamadas add column if not exists p1_encerrada_por uuid references public.professores(id);
alter table public.chamadas add column if not exists p2_aberta_por uuid references public.professores(id);

-- 3. Backfill de dados antigos
update public.chamadas 
set tipo_aula = 'aula', 
    formato = '1a_2a', 
    periodo_atual = '1a', 
    etapa = case when status = 'encerrada' then 'encerrada' else 'p1_aberta' end
where categoria = 'teorica' or categoria = 'pratica';

update public.chamadas 
set tipo_aula = 'atividade' 
where categoria = 'pratica' and subtipo = 'atividade_pratica';

-- 4. Trigger para sincronizar status com etapa
create or replace function public.sync_chamada_status()
returns trigger language plpgsql as $$
begin
  if new.etapa = 'encerrada' then
    new.status := 'encerrada';
  else
    new.status := 'aberta';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_chamada_status on public.chamadas;
create trigger trg_sync_chamada_status
before insert or update on public.chamadas
for each row execute function public.sync_chamada_status();

-- 5. RPC: Encerrar Primeira Aula
drop function if exists public.encerrar_primeira_aula(uuid, text);
create or replace function public.encerrar_primeira_aula(p_chamada_id uuid, p_acao text)
returns public.chamadas language plpgsql security definer as $$
declare
  v_chamada public.chamadas;
begin
  if not public.eh_professor_ativo() then raise exception 'Sem permissão'; end if;
  
  select * into v_chamada from public.chamadas where id = p_chamada_id for update;
  if v_chamada.etapa <> 'p1_aberta' then raise exception 'Etapa inválida'; end if;

  update public.chamadas set 
    etapa = case 
      when p_acao = 'abrir_segunda' then 'p2_aberta'
      when p_acao = 'nao_abrir' then 'encerrada'
      when p_acao = 'depois' then 'intervalo'
    end,
    periodo_atual = case when p_acao = 'abrir_segunda' then '2a' else periodo_atual end,
    p1_encerrada_em = now(),
    p1_encerrada_por = auth.uid(),
    encerrada_em = case when p_acao = 'nao_abrir' then now() else null end
  where id = p_chamada_id returning * into v_chamada;
  
  return v_chamada;
end;
$$;

-- 6. RPC: Abrir Segunda Chamada
drop function if exists public.abrir_segunda_chamada(uuid);
create or replace function public.abrir_segunda_chamada(p_chamada_id uuid)
returns public.chamadas language plpgsql security definer as $$
declare
  v_chamada public.chamadas;
begin
  if not public.eh_professor_ativo() then raise exception 'Sem permissão'; end if;
  select * into v_chamada from public.chamadas where id = p_chamada_id for update;
  if v_chamada.etapa <> 'intervalo' then raise exception 'Não está em intervalo'; end if;
  
  update public.chamadas set etapa = 'p2_aberta', periodo_atual = '2a', p2_aberta_em = now(), p2_aberta_por = auth.uid() 
  where id = p_chamada_id returning * into v_chamada;
  return v_chamada;
end;
$$;

-- 7. RPC: Encerrar Aula (Definitivo)
drop function if exists public.encerrar_aula(uuid);
create or replace function public.encerrar_aula(p_chamada_id uuid)
returns public.chamadas language plpgsql security definer as $$
declare
  v_chamada public.chamadas;
begin
  if not public.eh_professor_ativo() then raise exception 'Sem permissão'; end if;
  update public.chamadas set etapa = 'encerrada', encerrada_em = now() 
  where id = p_chamada_id returning * into v_chamada;
  return v_chamada;
end;
$$;

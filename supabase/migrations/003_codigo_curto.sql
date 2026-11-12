-- =====================================================================
-- 003 — Código curto da chamada (BMF-XXXXX) + senha rotativa de 6 dígitos
-- Permite ao aluno registrar presença SEM ler QR (câmera ruim, sem leitor):
-- ele abre /presenca, digita o código da aula, a senha que aparece no telão e o RA.
-- A senha muda a cada rotação do QR (mesmo intervalo) e vale a atual + a anterior.
-- Idempotente: pode rodar mais de uma vez.
-- Rodar DEPOIS de 001 e 002.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- 1) Coluna + geração automática (sem colisão) -------------------------
alter table public.chamadas add column if not exists codigo text;

create or replace function public.gerar_codigo_chamada()
returns trigger
language plpgsql
as $$
declare
  v_alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- sem 0/O/1/I
  v_codigo text;
  v_bytes bytea;
  i int;
begin
  if new.codigo is not null and new.codigo <> '' then
    new.codigo := upper(new.codigo);
    return new;
  end if;
  loop
    v_bytes := extensions.gen_random_bytes(5);
    v_codigo := 'BMF-';
    for i in 0..4 loop
      v_codigo := v_codigo || substr(v_alfabeto, (get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.chamadas where codigo = v_codigo);
  end loop;
  new.codigo := v_codigo;
  return new;
end;
$$;

drop trigger if exists trg_codigo_chamada on public.chamadas;
create trigger trg_codigo_chamada
before insert on public.chamadas
for each row execute function public.gerar_codigo_chamada();

-- Preenche as chamadas que já existem
create or replace function public._preencher_codigos()
returns void language plpgsql as $$
declare
  r record;
  v_alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_codigo text; v_bytes bytea; i int;
begin
  for r in select id from public.chamadas where codigo is null loop
    loop
      v_bytes := extensions.gen_random_bytes(5);
      v_codigo := 'BMF-';
      for i in 0..4 loop
        v_codigo := v_codigo || substr(v_alfabeto, (get_byte(v_bytes, i) % 32) + 1, 1);
      end loop;
      exit when not exists (select 1 from public.chamadas where codigo = v_codigo);
    end loop;
    update public.chamadas set codigo = v_codigo where id = r.id;
  end loop;
end $$;
select public._preencher_codigos();
drop function public._preencher_codigos();

create unique index if not exists chamadas_codigo_uidx on public.chamadas (codigo);

-- 2) Senha rotativa (6 dígitos) ----------------------------------------
create or replace function public.pin_dinamico(p_chamada_id uuid, p_periodo text, p_janela bigint)
returns text
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_secret text;
  v_hex text;
begin
  select qr_secret into v_secret from public.chamadas where id = p_chamada_id;
  if v_secret is null then return null; end if;
  v_hex := encode(hmac(('pin.' || p_chamada_id::text || '.' || p_periodo || '.' || p_janela::text)::bytea,
                       v_secret::bytea, 'sha256'), 'hex');
  return lpad((('x' || substr(v_hex, 1, 8))::bit(32)::bigint % 1000000)::text, 6, '0');
end;
$$;
-- ninguém de fora chama diretamente (revela a senha): só funções internas
revoke all on function public.pin_dinamico(uuid, text, bigint) from public, anon, authenticated;

-- 3) Registro de presença: lógica única, usada pelo QR e pelo código ----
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

-- 4) registrar_presenca_qr (token do QR) — reaproveita a lógica única ---
create or replace function public.registrar_presenca_qr(
  p_token text,
  p_ra text,
  p_device_id text default null
)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_parts text[];
  v_chamada_id uuid;
  v_periodo text;
  v_janela bigint;
  v_hash text;
  v_chamada record;
  v_janela_atual bigint;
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

  if v_periodo not in ('1a','2a','integral') then
    return json_build_object('ok', false, 'mensagem', 'QR Code inválido ou malformado.');
  end if;

  select * into v_chamada from public.chamadas where id = v_chamada_id;
  if not found then
    return json_build_object('ok', false, 'mensagem', 'Chamada não encontrada.');
  end if;
  if v_chamada.status <> 'aberta' then
    return json_build_object('ok', false, 'mensagem', 'Chamada encerrada pelo professor.');
  end if;

  v_janela_atual := floor(extract(epoch from now()) / v_chamada.qr_intervalo_seg)::bigint;
  if v_janela not in (v_janela_atual, v_janela_atual - 1)
     or encode(hmac((v_chamada.id::text || '.' || v_periodo || '.' || v_janela::text)::bytea,
                    v_chamada.qr_secret::bytea, 'sha256'), 'hex') <> v_hash then
    return json_build_object('ok', false, 'mensagem', 'QR Code expirado. Aguarde a próxima rotação.');
  end if;

  return public._registrar_presenca_interna(v_chamada_id, v_periodo, p_ra, p_device_id);
end;
$$;

-- 5) registrar_presenca_codigo (código curto + senha rotativa + RA) -----
create or replace function public.registrar_presenca_codigo(
  p_codigo text,
  p_pin text,
  p_ra text,
  p_device_id text default null
)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_chamada record;
  v_janela_atual bigint;
  v_periodo text;
  v_j bigint;
  v_achou text := null;
begin
  select * into v_chamada from public.chamadas where codigo = upper(btrim(p_codigo));
  if not found then
    return json_build_object('ok', false, 'mensagem', 'Código da aula não encontrado.');
  end if;
  if v_chamada.status <> 'aberta' then
    return json_build_object('ok', false, 'mensagem', 'Chamada encerrada pelo professor.');
  end if;

  v_janela_atual := floor(extract(epoch from now()) / v_chamada.qr_intervalo_seg)::bigint;

  foreach v_periodo in array array['integral','1a','2a'] loop
    foreach v_j in array array[v_janela_atual, v_janela_atual - 1] loop
      if public.pin_dinamico(v_chamada.id, v_periodo, v_j) = btrim(p_pin) then
        v_achou := v_periodo;
        exit;
      end if;
    end loop;
    exit when v_achou is not null;
  end loop;

  if v_achou is null then
    return json_build_object('ok', false, 'mensagem', 'Senha incorreta ou expirada. Confira a senha que está no telão.');
  end if;

  return public._registrar_presenca_interna(v_chamada.id, v_achou, p_ra, p_device_id);
end;
$$;

-- 6) telao_estado: devolve também código e senha do momento -------------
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

-- 7) Realtime já cobre a tabela chamadas; nada a fazer.

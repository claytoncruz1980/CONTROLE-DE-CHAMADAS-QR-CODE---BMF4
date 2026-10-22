-- =====================================================================
-- 006 — Segurança: remove PIN em texto aberto da tabela professores
-- O PIN de cada professor vive SOMENTE no Supabase Auth (senha criptografada).
-- Uma coluna "pin" na tabela era lida por todos os professores logados e
-- viajava pelo Realtime. Idempotente (funciona mesmo se a coluna não existir).
-- =====================================================================
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='professores' and column_name='pin') then
    execute 'update public.professores set pin = null';
    execute 'alter table public.professores drop column pin';
  end if;
end $$;

-- Conferência: não pode listar a coluna "pin"
select column_name from information_schema.columns
where table_schema='public' and table_name='professores' order by ordinal_position;

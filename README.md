# BMF4 – Medicina Uninove

Sistema web de controle de presença, faltas e notas para o curso de Medicina da Uninove (aulas teóricas, práticas de laboratório e atividades práticas).

## 🚀 Guia de Configuração e Deploy

### 1. Supabase (Banco de Dados e Auth)
1. Crie um projeto em [Supabase](https://supabase.com).
2. No painel do Supabase, vá em **SQL Editor** e execute o script completo localizado em `supabase/schema.sql`.
3. Em **Project Settings > API**, copie a **Project URL** e a **anon public key**.
4. Em **Project Settings > API**, copie também a **service_role secret key** (necessária para as funções serverless de gerenciamento de professores).
5. Crie um Storage Bucket chamado `atestados` (privado).

### 2. Variáveis de Ambiente
Configure as seguintes variáveis no seu ambiente de desenvolvimento (`.env` ou `.env.local`) e na Vercel:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `CRON_SECRET`

### 3. Deploy na Vercel
1. Conecte o repositório GitHub na Vercel.
2. Adicione as variáveis de ambiente acima.
3. Faça o deploy. A Vercel automaticamente configurará as funções serverless na pasta `api/` e o cron job diário de keepalive.

### 4. Configuração Inicial
Na primeira execução com o banco vazio, o aplicativo exibirá a tela de **Configuração Inicial**, permitindo cadastrar o primeiro Administrador Geral do sistema.

---

## 🧪 Testes de Aceite

1. **Cadastro de Professor em Tempo Real**: Cadastre um professor no aparelho A → verifique que ele aparece no aparelho B em até 2 segundos, sem recarregar.
2. **Persistência**: Recarregue a página e feche/reabra o app nos dois aparelhos → o professor continua autenticado/listado.
3. **Edição e Exclusão**: Edite o nome de um professor no A → atualiza no B. Exclua no A → some no B e não retorna ao recarregar.
4. **Isolamento de Sessão**: Faça login com um professor comum no mesmo navegador do admin → entra na visão de professor (nunca reverte para admin).
5. **Erro Explícito de Credenciais**: Remova `VITE_SUPABASE_URL` → o app exibe uma tela de erro em tela cheia informando exatamente a ausência da variável.
6. **Resiliência Offline**: Desconecte a internet e tente salvar → alerta vermelho claro de erro; ao reconectar, dados são sincronizados sem duplicidade.
7. **Chamada e Telão QR**: Abra chamada pelo modal (Prática, Lab. Anatomia, Anato/Histo 1) → o telão exibe o QR Code dinâmico com rotação baseada no intervalo configurado. O aluno acessa `/presenca?t=...`, digita o RA e a presença é computada ao vivo.
8. **Períodos de Aula**: Presença na 1ª Aula não afeta a 2ª. "Chamada Integral" registra ambas.
9. **Validação de QR e Faltas**: QR expirado, RA inexistente e chamada encerrada exibem mensagens específicas. O encerramento da aula converte ausências em falta (ou abonadas se houver atestado aprovado).
10. **Limpeza e Exclusão Segura**: "Limpar Turma" remove apenas os vínculos de matrícula, preservando os cadastros dos alunos. Exclusão de aluno remove suas presenças e notas em cascata.

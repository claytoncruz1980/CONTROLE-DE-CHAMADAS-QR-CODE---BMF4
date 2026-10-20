# BMF4 — Passo a passo para colocar o app para funcionar

Tempo estimado: 30 a 40 minutos. Faça na ordem. Não pule a ordem do passo 3 (SQL).

## 1. Subir o código novo no GitHub

1. Descompacte o `bmf4-corrigido.zip` no computador.
2. Abra o repositório do app no GitHub (site) → botão **Add file → Upload files**.
3. Arraste TODO o conteúdo da pasta descompactada (pastas `src`, `api`, `supabase` e os arquivos soltos). Confirme a substituição dos arquivos que já existem.
4. Não envie `node_modules`, `.env` nem `.env.local`.
5. Escreva uma mensagem (ex.: "correções rodada 3") e clique **Commit changes**.
6. A Vercel começa o deploy sozinha. Abra **Vercel → seu projeto → Deployments** e espere o status **Ready** (verde).
   - Se der **Error**: abra o deploy, copie as últimas linhas do log vermelho e me envie.

## 2. Conferir as variáveis na Vercel

**Vercel → projeto → Settings → Environment Variables.** Devem existir as quatro:

| Nome | Onde pegar |
|---|---|
| `VITE_SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase → Project Settings → API → chave `anon public` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → chave `service_role` (SECRETA: nunca no GitHub nem no código) |
| `CRON_SECRET` | invente uma senha longa (30+ caracteres) |

Se você criou ou alterou alguma, clique em **Deployments → ⋯ → Redeploy**, porque o app só lê as variáveis na hora do deploy.

## 3. Configurar o Supabase (nesta ordem)

**3.1 Desligar a confirmação de e-mail.** Supabase → **Authentication → Sign In / Providers → Email** → desligue **Confirm email** → Save. Sem isso o login por PIN falha com "E-mail não confirmado".

**3.2 Rodar o SQL.** Supabase → **SQL Editor → New query**. Cole o conteúdo do arquivo, clique **Run** e espere "Success".

- Banco já existe e tem os dados do app novo: rode `supabase/migrations/001_correcoes.sql` e depois `supabase/migrations/002_recursos_app_antigo.sql`. Os dois podem ser rodados mais de uma vez sem problema.
- Banco vazio ou projeto novo: rode só `supabase/schema.sql` (já inclui tudo).
- Se aparecer erro como "column ... does not exist" ou "already exists with different type", o banco tem restos de tentativas antigas. O mais seguro é criar um projeto Supabase novo (região São Paulo), rodar só o `schema.sql` e trocar `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` na Vercel (depois, Redeploy). O app começa vazio e sem divergências.

**3.3 Conferir.** Supabase → **Storage**: deve existir o bucket `atestados`. **Database → Tables**: aparecem `professores`, `turmas`, `alunos`, `chamadas`, `presencas`, `temas_aula` etc.

## 4. Primeiro acesso

1. Abra o endereço do app (o `.vercel.app`).
2. Se o sistema estiver vazio, aparece **Criar Administrador**: informe nome, e-mail e um PIN de **6 números**. Anote o PIN.
3. Depois disso o app mostra a tela de login: escolha o nome do professor e digite só o PIN.

## 5. Montar a estrutura (menu **Docentes**)

Faça nesta ordem, com o administrador:

1. **Turmas → Nova Disciplina**: crie, por exemplo, `BMF4`.
2. **Turmas → Cadastrar Turma**: nome (ex.: `TURMA A`), semestre (ex.: `2026.2`), marque a disciplina `BMF4`. Se já tiver a lista, carregue o arquivo (Word, PDF, Excel, CSV) ou cole o texto na própria janela.
3. **Alunos**: confira a lista da turma. Use **Novo Aluno** para um por um ou **Importar Alunos** para uma lista. "Substituir alunos existentes" tira da turma quem não estiver na lista. Para tirar alunos: botão de remover da turma (mantém o cadastro) ou lixeira (exclui de tudo; só admin).
4. **Professores → Cadastrar Novo Docente**: nome, e-mail, PIN (use o botão de gerar). O app mostra o PIN uma vez: anote e entregue ao professor. Ali você também edita, redefine o PIN, desativa ou exclui.

Qualquer professor logado vê e usa a turma escolhida no seletor do topo. Cadastros e exclusões aparecem nos outros aparelhos em poucos segundos.

## 6. Fazer uma chamada

1. Menu **Chamada → Configurar & Abrir Nova Aula**.
2. Escolha docente, turma e tipo (Teórica, Prática Regular ou Anato/Histo 1–5). Se não houver atividades, use o botão **Criar Anato/Histo 1 a 5 para esta turma**.
3. Para aula prática, escolha o laboratório. Informe data, horário, tema (use **Cadastrar Título** para reaproveitar depois) e observações.
4. Toque em **Iniciar Chamada e Abrir Telão**.
5. No **Telão**: **Link Modo Telão** copia o endereço e **Enviar por e-mail** abre o e-mail com o link. Abra esse link no computador da TV: ele mostra só o QR, sem login. Escolha 1ª Aula, 2ª Aula ou Chamada Integral.
6. O aluno aponta a câmera do celular para o QR, abre a página de presença, digita o RA e confirma. A presença aparece no telão na hora.
7. Também dá para registrar na aba **Chamada**: botões P / F / J, **Marcar Todos**, **Zerar** e **Ler RA** (câmera do professor lendo o QR impresso do aluno; imprima em **Docentes → Alunos → Imprimir QRs**).
8. Ao final toque em **Encerrar**: quem não registrou fica com falta (ou justificada, se houver atestado aprovado).

## 7. Notas e atestados

- **Notas**: crie as atividades e lance as notas por aluno. A média ponderada usa o peso de cada atividade.
- **Docentes → Atestados**: **Inserir Novo Atestado** com anexo (PDF, JPG ou PNG até 5 MB). Ao aprovar, as faltas do aluno nas aulas encerradas do período viram "justificada".

## 8. Teste de aceite (faça com dois aparelhos)

1. Cadastre um professor no celular A; ele aparece no computador B sem recarregar.
2. Recarregue as páginas: nada some.
3. Exclua um aluno no A; sai no B e não volta depois de recarregar.
4. Abra uma chamada, abra o link do telão em outra aba e escaneie o QR com um celular: a contagem sobe.
5. Encerre a chamada e confira faltas e presenças no Relatório.

## 9. Se algo der errado

| Sintoma | O que fazer |
|---|---|
| Tela "Erro de Conexão com o Supabase" | Variáveis `VITE_...` erradas ou ausentes na Vercel; corrija e faça Redeploy. |
| Login "PIN incorreto" | O PIN tem de ter 6 números; confirme o passo 3.1 (Confirm email desligado). |
| Lista de docentes vazia no login | Rode o SQL do passo 3.2 e atualize a página. |
| Cadastro de professor com erro 500 ou "Configuração incompleta" | Falta `SUPABASE_SERVICE_ROLE_KEY` na Vercel (passo 2). |
| "Acesso negado" ao cadastrar professor | Só o administrador pode; entre com o admin. |
| Anexo do atestado dá erro de "bucket" | Rode `002_recursos_app_antigo.sql`. |
| Aluno vê "QR expirado" | O QR gira a cada alguns segundos (padrão 60 s); escaneie o QR que está na tela agora. Confirme que rodou o `001_correcoes.sql` novo (versão desta rodada). |
| "Este celular já registrou a presença de outro aluno" | Proteção anti-fraude: cada celular registra um aluno por aula. |

Para me enviar um erro: abra o app, aperte **F12 → Console** (ou, na Vercel, **Logs**), copie a mensagem vermelha e cole aqui.

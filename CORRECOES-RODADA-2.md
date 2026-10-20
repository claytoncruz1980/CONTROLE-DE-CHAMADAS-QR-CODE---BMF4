# Histórico de correções (BMF4)

## Rodada 3
- Docentes reescrito em 4 abas (Professores, Alunos, Turmas, Atestados), no padrão do app antigo.
- Professores: cards, busca, cadastrar/editar/excluir, redefinir PIN, gerar PIN, ativar/desativar (API `atualizar`).
- Alunos: novo, editar (inclui curso e observações médicas), remover da turma, excluir (admin), seleção em lote, filtro <75%, frequência só com aulas encerradas, imprimir QRs.
- Turmas e Disciplinas: criar, editar, excluir (com contagem do que será apagado), vincular disciplinas, importar lista junto.
- Importação de alunos: Excel, CSV, Word, PDF ou texto colado; prévia; modo "substituir alunos existentes"; gravação em lote sem duplicar.
- Atestados: inserir com anexo, busca, filtros, aprovar (justifica faltas do período), recusar, excluir.
- Modal de abrir aula: data, horários, temas salvos (cadastrar/limpar), observações, disciplinas da turma, botão para criar Anato/Histo 1–5.
- Telão: botão Encerrar; lista mostra só presentes/justificadas.
- Banco: migração 002 (observacoes em alunos; hora_inicio, hora_fim e observacoes em chamadas; tabela temas_aula; bucket `atestados` com políticas; índices). Também incluída no schema.sql.
- Correção: `new Map(...)` com tipos explícitos.

## Rodada 2
- SQL: registrar_presenca_qr lia o hash do QR errado (todo check-in dava "QR expirado"); celular repetido recebe mensagem clara.
- App.tsx: tela de login aparecia como "Criar Administrador"; dados só carregam depois do login.
- repository.ts: paginação com ordem fixa; sem piscar "carregando".
- Professores: criar/editar/excluir agora passam pelas APIs (antes inseriam direto na tabela e nunca gravavam).
- Chamada: encerrar via RPC, marcar todos em lote, zerar, câmera estável, chamada em foco mais recente.
- Notas e modal de aula: pequenos ajustes de sincronização.

Ainda não tem (do app antigo): Pausar chamada, aba "QR Code Dinâmico" dentro da tela de Chamada, código curto da chamada (BMF-XXXX), "Restaurar turmas padrão".
Não testado em build/execução: rode `npm install && npm run lint && npm run build` se for testar localmente.

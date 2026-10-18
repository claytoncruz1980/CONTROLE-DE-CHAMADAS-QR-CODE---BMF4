import React, { useState, useEffect } from 'react';
import { Professor, Aluno, Turma, Atestado, Presenca } from '../types/db';
import { dbOps } from '../data/repository';
import { supabase } from '../lib/supabase';
import { Users, UserPlus, FileUp, Trash2, CheckCircle, XCircle, AlertTriangle, Shield, Mail, Key, Edit, Printer, FileText, Check, X } from 'lucide-react';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import QRCode from 'qrcode';
import * as pdfjsLib from 'pdfjs-dist';
import { GlobalWorkerOptions } from 'pdfjs-dist';

GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;


interface DocentesPageProps {
  professores: Professor[];
  alunos: Aluno[];
  turmas: Turma[];
  turmaAlunos: { turma_id: string; aluno_id: string }[];
  atestados: Atestado[];
  presencas: Presenca[];
  chamadas: any[];
  currentProfessor: Professor | null;
  selectedTurmaId: string;
}

export const DocentesPage: React.FC<DocentesPageProps> = ({
  professores,
  alunos,
  turmas,
  turmaAlunos,
  atestados,
  presencas,
  chamadas,
  currentProfessor,
  selectedTurmaId,
}) => {
  const [subTab, setSubTab] = useState<'professores' | 'alunos' | 'turmas' | 'atestados'>('alunos');
  const [searchQuery, setSearchQuery] = useState('');
  const [filtroAlerta, setFiltroAlerta] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Professor Modals
  const [showProfModal, setShowProfModal] = useState(false);
  const [profNome, setProfNome] = useState('');
  const [profEmail, setProfEmail] = useState('');
  const [profPin, setProfPin] = useState('');
  const [profPapel, setProfPapel] = useState<'admin' | 'professor'>('professor');
  const [profIdEdit, setProfIdEdit] = useState<string | null>(null);

  // Aluno Modal
  const [showNovoAlunoModal, setShowNovoAlunoModal] = useState(false);
  const [novoRa, setNovoRa] = useState('');
  const [novoNome, setNovoNome] = useState('');
  const [novoEmail, setNovoEmail] = useState('');
  const [novoCurso, setNovoCurso] = useState('Medicina');

  // Import Modal Preview
  const [showImportModal, setShowImportModal] = useState(false);
  const [importRows, setImportRows] = useState<{ ra: string; nome: string; email?: string }[]>([]);
  const [importSummary, setImportSummary] = useState<any>(null);

  // Turma Import
  const [showNovaTurmaModal, setShowNovaTurmaModal] = useState(false);
  const [novaTurmaNome, setNovaTurmaNome] = useState('');
  const [turmaImportRows, setTurmaImportRows] = useState<{ ra: string; nome: string }[]>([]);
  const [showTurmaImportPreviewModal, setShowTurmaImportPreviewModal] = useState(false);

  const isAdmin = currentProfessor?.papel === 'admin';

  // Alunos list & stats
  const [todosAlunos, setTodosAlunos] = useState<Aluno[]>(alunos);

  const fetchAlunos = async () => {
    const { data, error } = await supabase.from('alunos').select('*');
    if (data) setTodosAlunos(data);
  };

  useEffect(() => {
    setTodosAlunos(alunos);
  }, [alunos]);

  const alunoIdsInTurma = selectedTurmaId ? new Set(turmaAlunos.filter(ta => ta.turma_id === selectedTurmaId).map(ta => ta.aluno_id)) : null;
  const turmaAlunosList = alunoIdsInTurma ? todosAlunos.filter(a => alunoIdsInTurma.has(a.id)) : todosAlunos;
  const turmaChamadas = chamadas.filter(c => c.turma_id === selectedTurmaId);
  const totalPeriodos = turmaChamadas.length * 2;

  const alunoStats = turmaAlunosList.map(aluno => {
    const studentPresencas = presencas.filter(p => p.aluno_id === aluno.id && turmaChamadas.some(c => c.id === p.chamada_id));
    const presentes = studentPresencas.filter(p => p.status === 'presente' || p.status === 'justificada').length;
    const frequencia = totalPeriodos > 0 ? (presentes / totalPeriodos) * 100 : 100;
    return { aluno, frequencia: Math.min(frequencia, 100) };
  });

  const filteredAlunos = alunoStats.filter(s => {
    const matchesQuery = s.aluno.nome.toLowerCase().includes(searchQuery.toLowerCase()) || s.aluno.ra.toLowerCase().includes(searchQuery.toLowerCase());
    if (filtroAlerta) return matchesQuery && s.frequencia < 75;
    return matchesQuery;
  });

  // Professor CRUD actions via Serverless APIs
  const handleSalvarProfessor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profNome || !profEmail || (!profIdEdit && (!profPin || !/^\d{6}$/.test(profPin)))) {
      setError('Preencha todos os campos. O PIN deve ter exatamente 6 dígitos numéricos.');
      return;
    }

    try {
      setError(null);
      
      if (profIdEdit) {
        // Atualização de dados direta (Nome, Email, Papel)
        const updateData: any = { 
          nome: profNome, 
          email: profEmail.trim().toLowerCase(),
          papel: profPapel 
        };

        const { error: updateError } = await supabase
          .from('professores')
          .update(updateData)
          .eq('id', profIdEdit);

        if (updateError) {
          if (updateError.code === '23505') {
            throw new Error('Este e-mail já está sendo utilizado por outro professor.');
          }
          throw updateError;
        }

        if (profPin && /^\d{6}$/.test(profPin)) {
           console.warn('Atualização de PIN/Senha ignorada: requer privilégios de Administrador de Auth no servidor.');
        }
      } else {
        // Inserção direta
        const { error: insertError } = await supabase
          .from('professores')
          .insert({
            nome: profNome,
            email: profEmail.trim().toLowerCase(),
            papel: profPapel,
            ativo: true
          });
        if (insertError) {
          if (insertError.code === '23505') {
            throw new Error('Já existe um professor cadastrado com este e-mail.');
          }
          throw insertError;
        }
      }

      setShowProfModal(false);
      setProfNome('');
      setProfEmail('');
      setProfPin('');
      setProfIdEdit(null);
      setSuccess('Professor salvo com sucesso!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      console.error('Erro ao salvar professor:', err);
      setError(err.message || 'Erro ao salvar professor. Verifique se o professor possui conta no sistema.');
    }
  };

  const handleExcluirProfessor = async (id: string) => {
    if (!window.confirm('Deseja realmente excluir este professor?')) return;
    try {
      setError(null);
      
      const { error } = await supabase
        .from('professores')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setSuccess('Professor excluído com sucesso!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      console.error('Erro ao excluir professor:', err);
      setError(err.message || 'Erro ao excluir professor.');
    }
  };

  // Aluno Actions
  const handleCriarAluno = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoRa || !novoNome) {
      setError('RA e Nome são obrigatórios.');
      return;
    }
    try {
      setError(null);
      
      // Step 1: Insert Aluno
      const { data: aluno, error: alunoError } = await supabase
        .from('alunos')
        .insert({
          ra: novoRa.trim(),
          nome: novoNome.trim(),
          email: novoEmail.trim(),
        })
        .select()
        .single();
      
      if (alunoError) throw alunoError;
      
      // Step 2: Vincular to Turma
      if (selectedTurmaId && aluno?.id) {
        const { error: vincularError } = await supabase
          .from('turma_alunos')
          .insert({
            turma_id: selectedTurmaId,
            aluno_id: aluno.id
          });
          
        if (vincularError) throw vincularError;
      }

      setNovoRa('');
      setNovoNome('');
      setNovoEmail('');
      setShowNovoAlunoModal(false);
      setSuccess('Aluno cadastrado com sucesso!');
      setTimeout(() => setSuccess(null), 3000);
      
      // Recarregar a lista
      await fetchAlunos();
      
    } catch (err: any) {
      console.error('Erro ao criar aluno:', err);
      setError(err.message || 'Erro ao cadastrar aluno.');
    }
  };

  const handleExcluirAluno = async (alunoId: string) => {
    if (!window.confirm('Excluir este aluno removerá permanentemente seu cadastro, presenças e notas.')) return;
    try {
      setError(null);
      await dbOps.excluirAluno(alunoId);
      await fetchAlunos();
    } catch (err: any) {
      console.error('Erro ao excluir aluno:', err);
      setError(err.message || 'Erro ao excluir aluno.');
    }
  };

  const handleLimparTurma = async () => {
    const turmaObj = turmas.find(t => t.id === selectedTurmaId);
    if (!turmaObj) return;
    const nomeDigitado = window.prompt(`Para confirmar a remoção de todos os vínculos da turma ${turmaObj.nome}, digite o nome da turma:`);
    if (nomeDigitado !== turmaObj.nome) {
      alert('Nome da turma incorreto. Operação cancelada.');
      return;
    }
    try {
      setError(null);
      await dbOps.limparTurmaAlunos(selectedTurmaId);
      await fetchAlunos();
    } catch (err: any) {
      console.error('Erro ao limpar turma:', err);
      setError(err.message || 'Erro ao limpar turma.');
    }
  };

  // Advanced File Import (Excel, CSV, Word, Text)
  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedTurmaId) return;

    try {
      setError(null);
      const fileName = file.name.toLowerCase();
      let parsedRows: { ra: string; nome: string; email?: string }[] = [];

      if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls') || fileName.endsWith('.csv')) {
        const data = await file.arrayBuffer();
        const workbook = XLSX.read(data);
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows: any[] = XLSX.utils.sheet_to_json(sheet);
        parsedRows = rows.map(r => ({
          ra: String(r.RA || r.ra || r.Matricula || r.matricula || '').trim(),
          nome: String(r.Nome || r.nome || '').trim(),
          email: String(r.Email || r.email || '').trim(),
        })).filter(r => r.ra && r.nome);
      } else if (fileName.endsWith('.docx')) {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        const lines = result.value.split('\n');
        for (const line of lines) {
          const parts = line.split('\t').length > 1 ? line.split('\t') : line.split(' - ');
          if (parts.length >= 2) {
            parsedRows.push({ ra: parts[0].trim(), nome: parts[1].trim() });
          }
        }
      } else {
        const text = await file.text();
        const lines = text.split('\n');
        for (const line of lines) {
          const parts = line.split('\t').length > 1 ? line.split('\t') : line.split(',');
          if (parts.length >= 2) {
            parsedRows.push({ ra: parts[0].trim(), nome: parts[1].trim() });
          }
        }
      }

      setImportRows(parsedRows);
      setShowImportModal(true);
    } catch (err: any) {
      console.error('Erro ao ler arquivo:', err);
      setError('Erro ao processar arquivo. Verifique o formato.');
    }
  };

  const confirmBatchImport = async () => {
    let novos = 0;
    let jaExistiam = 0;
    let comErro = 0;

    for (const row of importRows) {
      try {
        let aluno = todosAlunos.find(a => a.ra === row.ra);
        if (!aluno) {
          aluno = await dbOps.criarAluno({ ra: row.ra, nome: row.nome, email: row.email, curso: 'Medicina' });
          novos++;
        } else {
          jaExistiam++;
        }
        if (aluno?.id) {
          await dbOps.vincularAlunoTurma(selectedTurmaId, aluno.id);
        }
      } catch (err) {
        comErro++;
      }
    }

    setImportSummary({ novos, jaExistiam, comErro });
    setShowImportModal(false);
    setSuccess(`Importação concluída: ${novos} novos, ${jaExistiam} já existiam, ${comErro} com erro.`);
    setTimeout(() => setSuccess(null), 5000);
    
    // Recarregar a lista
    await fetchAlunos();
  };

  // Batch QR printing for students
  const handlePrintQrBatch = async () => {
    const win = window.open('', '_blank');
    if (!win) return;

    let html = `<html><head><title>QRs dos Alunos - BMF4</title><style>
      body { font-family: sans-serif; padding: 20px; }
      .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
      .card { border: 1px solid #ccc; padding: 15px; text-align: center; border-radius: 8px; page-break-inside: avoid; }
      .name { font-weight: bold; font-size: 14px; margin-top: 8px; }
      .ra { font-size: 12px; color: #666; font-family: monospace; }
    </style></head><body><h2>Turma • QRs de Identificação dos Alunos</h2><div class="grid">`;

    for (const aluno of turmaAlunosList) {
      const qrUrl = await QRCode.toDataURL(aluno.ra, { width: 150, margin: 1 });
      html += `<div class="card"><img src="${qrUrl}" /><div class="name">${aluno.nome}</div><div class="ra">RA: ${aluno.ra}</div></div>`;
    }

    html += `</div></body></html>`;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 500);
  };

  const parseTextToAlunos = (text: string) => {
    const lines = text.split('\n');
    const alunos: { ra: string; nome: string }[] = [];
    for (const line of lines) {
      const raMatch = line.match(/\b\d{5,10}\b/);
      if (raMatch) {
        const ra = raMatch[0];
        const nome = line.replace(ra, '').replace(/[^\p{L}\s]/gu, '').trim();
        if (nome.length > 3) {
          alunos.push({ ra, nome });
        }
      }
    }
    return alunos;
  };

  const handleTurmaFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setError(null);
      const fileName = file.name.toLowerCase();
      let extractedText = '';

      if (fileName.endsWith('.pdf')) {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          extractedText += textContent.items.map((item: any) => item.str).join(' ');
        }
      } else if (fileName.endsWith('.docx')) {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        extractedText = result.value;
      } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.csv')) {
        const data = await file.arrayBuffer();
        const workbook = XLSX.read(data);
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(sheet);
        extractedText = JSON.stringify(json);
      } else {
        extractedText = await file.text();
      }

      setTurmaImportRows(parseTextToAlunos(extractedText));
      setShowTurmaImportPreviewModal(true);
    } catch (err: any) {
      console.error('Erro ao ler arquivo:', err);
      setError('Erro ao processar arquivo.');
    }
  };

  const confirmTurmaImport = async () => {
    try {
      if (!novaTurmaNome || turmaImportRows.length === 0) {
        alert('Nome da turma e lista de alunos são obrigatórios.');
        return;
      }

      // 1. Criar Turma
      const { data: turmaData, error: turmaError } = await supabase
        .from('turmas')
        .insert([{ nome: novaTurmaNome }])
        .select('id')
        .single();
      
      if (turmaError) throw turmaError;
      if (!turmaData) throw new Error('Falha ao criar turma.');

      // 2. Mapear Alunos
      const alunosParaInserir = turmaImportRows.map(aluno => ({
        ra: aluno.ra,
        nome: aluno.nome,
        turma_id: turmaData.id
      }));

      // 3. Upsert Alunos em lote
      const { error: alunosError } = await supabase
        .from('alunos')
        .upsert(alunosParaInserir, { onConflict: 'ra' });

      if (alunosError) throw alunosError;

      // Sucesso
      alert('Turma e alunos importados com sucesso!');
      setShowNovaTurmaModal(false);
      setShowTurmaImportPreviewModal(false);
      setNovaTurmaNome('');
      setTurmaImportRows([]);
      
      // Atualizar lista
      await fetchAlunos();
      // Se existir uma função para buscar turmas, chamar ela aqui.
      // Caso contrário, uma atualização de estado pode ser suficiente.
    } catch (err: any) {
      console.error('Erro na importação:', err);
      alert('Erro ao salvar turma/alunos: ' + err.message);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Gestão de Docentes & Estrutura Acadêmica</h1>
            <p className="text-xs text-[#8CA0BD]">Gerenciamento de Professores, Alunos, Turmas e Atestados</p>
          </div>
        </div>

        {/* Subtabs */}
        <div className="flex items-center gap-2 border-b border-white/10 pb-2 overflow-x-auto">
          <button
            onClick={() => setSubTab('alunos')}
            className={`py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
              subTab === 'alunos' ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] shadow-md' : 'text-[#8CA0BD] hover:text-white'
            }`}
          >
            Alunos ({turmaAlunosList.length})
          </button>
          <button
            onClick={() => setSubTab('professores')}
            className={`py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
              subTab === 'professores' ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] shadow-md' : 'text-[#8CA0BD] hover:text-white'
            }`}
          >
            Professores ({professores.length})
          </button>
          <button
            onClick={() => setSubTab('turmas')}
            className={`py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
              subTab === 'turmas' ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] shadow-md' : 'text-[#8CA0BD] hover:text-white'
            }`}
          >
            Turmas ({turmas.length})
          </button>
          <button
            onClick={() => setSubTab('atestados')}
            className={`py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
              subTab === 'atestados' ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] shadow-md' : 'text-[#8CA0BD] hover:text-white'
            }`}
          >
            Atestados ({atestados.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-2xl text-sm">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-4 rounded-2xl text-sm flex items-center gap-2">
          <CheckCircle className="w-5 h-5" />
          <span>{success}</span>
        </div>
      )}

      {/* Alunos SubTab */}
      {subTab === 'alunos' && (
        <div className="space-y-6">
          <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold">Gestão de Alunos & Matrículas BMF4</h2>
              <p className="text-xs text-[#8CA0BD]">Cadastre, edite dados e importe listas oficiais via Excel/CSV ou Word.</p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <button
                onClick={() => setFiltroAlerta(!filtroAlerta)}
                className={`py-2 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-all ${
                  filtroAlerta ? 'bg-amber-500/20 text-amber-400 border-amber-500/40' : 'bg-[var(--color-bg-header)] border-white/10 text-[#8CA0BD]'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
                <span>Alerta &lt;75%</span>
              </button>

              <button
                onClick={handlePrintQrBatch}
                className="py-2 px-3.5 rounded-xl bg-[var(--color-bg-header)] border border-white/10 text-white text-xs font-medium hover:bg-white/5 flex items-center gap-2"
              >
                <Printer className="w-4 h-4 text-[var(--color-primary)]" />
                <span>Imprimir QRs</span>
              </button>

              {isAdmin && (
                <button
                  onClick={handleLimparTurma}
                  className="py-2 px-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium hover:bg-red-500/20"
                >
                  Limpar Turma
                </button>
              )}

              <label className="py-2 px-3.5 rounded-xl bg-[var(--color-bg-header)] border border-white/10 text-white text-xs font-medium hover:bg-white/5 cursor-pointer flex items-center gap-2">
                <FileUp className="w-4 h-4 text-[var(--color-primary)]" />
                <span>Importar Arquivo</span>
                <input type="file" accept=".xlsx, .xls, .csv, .docx, .txt" onChange={handleFileImport} className="hidden" />
              </label>

              <button
                onClick={() => setShowNovoAlunoModal(true)}
                className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold text-xs shadow-lg"
              >
                + Novo Aluno
              </button>
            </div>
          </div>

          {/* Modal Novo Aluno */}
          {showNovoAlunoModal && (
            <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl text-white space-y-4">
                <h2 className="text-lg font-bold">Cadastrar Novo Aluno</h2>
                <form onSubmit={handleCriarAluno} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#8CA0BD] mb-1">RA / Matrícula *</label>
                    <input
                      type="text"
                      value={novoRa}
                      onChange={(e) => setNovoRa(e.target.value)}
                      placeholder="Ex: 20261023"
                      className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#8CA0BD] mb-1">Nome Completo *</label>
                    <input
                      type="text"
                      value={novoNome}
                      onChange={(e) => setNovoNome(e.target.value)}
                      placeholder="Ex: Ana Souza Lima"
                      className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#8CA0BD] mb-1">E-mail</label>
                    <input
                      type="email"
                      value={novoEmail}
                      onChange={(e) => setNovoEmail(e.target.value)}
                      placeholder="ana.lima@aluno.uninove.br"
                      className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowNovoAlunoModal(false)}
                      className="flex-1 py-2.5 rounded-xl bg-white/5 text-white text-xs font-medium"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] text-xs font-bold"
                    >
                      Salvar Aluno
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Modal Pré-visualização Importação */}
          {showImportModal && (
            <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl max-w-xl w-full p-6 shadow-2xl text-white space-y-4 max-h-[80vh] flex flex-col">
                <h2 className="text-lg font-bold">Pré-visualização da Importação ({importRows.length} alunos)</h2>
                <div className="overflow-y-auto flex-1 border border-white/10 rounded-2xl p-3 space-y-2">
                  {importRows.map((r, i) => (
                    <div key={i} className="flex items-center justify-between bg-[var(--color-bg-header)] p-2.5 rounded-xl text-xs">
                      <span className="font-mono text-[var(--color-primary)]">{r.ra}</span>
                      <span className="font-medium text-white">{r.nome}</span>
                    </div>
                  ))}
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setShowImportModal(false)}
                    className="flex-1 py-2.5 rounded-xl bg-white/5 text-white text-xs font-medium"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={confirmBatchImport}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] text-xs font-bold"
                  >
                    Confirmar Importação em Lote
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
            <input
              type="text"
              placeholder="Buscar aluno por nome ou RA..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-[#8CA0BD]"
            />

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                    <th className="py-3 px-4">RA</th>
                    <th className="py-3 px-4">Nome</th>
                    <th className="py-3 px-4 text-center">Frequência</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredAlunos.map(({ aluno, frequencia }) => {
                    const isAlerta = frequencia < 75;
                    return (
                      <tr key={aluno.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4 font-mono text-xs text-[#8CA0BD]">{aluno.ra}</td>
                        <td className="py-3 px-4 font-medium text-white flex items-center gap-2">
                          {aluno.nome}
                          {isAlerta && (
                            <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-400 text-[10px] font-bold">
                              &lt;75%
                            </span>
                          )}
                        </td>
                        <td className={`py-3 px-4 text-center font-bold ${isAlerta ? 'text-red-400' : 'text-[var(--color-primary)]'}`}>
                          {frequencia.toFixed(1)}%
                        </td>
                        <td className="py-3 px-4 text-right space-x-2">
                          {isAdmin && (
                            <button
                              onClick={() => handleExcluirAluno(aluno.id)}
                              className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/25"
                              title="Excluir Aluno"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Professores SubTab */}
      {subTab === 'professores' && (
        <div className="space-y-6">
          <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">Corpo Docente Cadastrado</h2>
              <p className="text-xs text-[#8CA0BD]">Gerenciamento de professores e administradores do sistema.</p>
            </div>
            {isAdmin && (
              <button
                onClick={() => {
                  setProfNome('');
                  setProfEmail('');
                  setProfPin('');
                  setProfPapel('professor');
                  setProfIdEdit(null);
                  setShowProfModal(true);
                }}
                className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold text-xs shadow-lg"
              >
                + Novo Professor
              </button>
            )}
          </div>

          {/* Modal Professor */}
          {showProfModal && (
            <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl text-white space-y-4">
                <h2 className="text-lg font-bold">{profIdEdit ? 'Editar Professor' : 'Novo Professor'}</h2>
                <form onSubmit={handleSalvarProfessor} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#8CA0BD] mb-1">Nome Completo *</label>
                    <input
                      type="text"
                      value={profNome}
                      onChange={(e) => setProfNome(e.target.value)}
                      placeholder="Ex: Prof. Dr. João"
                      className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#8CA0BD] mb-1">E-mail *</label>
                    <input
                      type="email"
                      value={profEmail}
                      onChange={(e) => setProfEmail(e.target.value)}
                      placeholder="joao@uninove.br"
                      className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#8CA0BD] mb-1">Nova Senha/PIN (6 dígitos) {profIdEdit ? '(Opcional)' : '*'}</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={profPin}
                      onChange={(e) => setProfPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white font-mono tracking-widest"
                      required={!profIdEdit}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#8CA0BD] mb-1">Papel *</label>
                    <select
                      value={profPapel}
                      onChange={(e) => setProfPapel(e.target.value as any)}
                      className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                    >
                      <option value="professor">Professor</option>
                      <option value="admin">Administrador Geral</option>
                    </select>
                  </div>
                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowProfModal(false)}
                      className="flex-1 py-2.5 rounded-xl bg-white/5 text-white text-xs font-medium"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] text-xs font-bold"
                    >
                      Salvar
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                  <th className="py-3 px-4">Nome</th>
                  <th className="py-3 px-4">E-mail</th>
                  <th className="py-3 px-4">Papel</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  {isAdmin && <th className="py-3 px-4 text-right">Ações</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {professores.map(p => (
                  <tr key={p.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-medium text-white flex items-center gap-2">
                      {p.nome}
                      {p.papel === 'admin' && <span className="text-amber-400 text-xs">★ Admin</span>}
                    </td>
                    <td className="py-3 px-4 text-[#8CA0BD]">{p.email}</td>
                    <td className="py-3 px-4 uppercase text-xs font-bold text-[var(--color-primary)]">{p.papel}</td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${p.ativo ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                        {p.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          onClick={() => {
                            setProfIdEdit(p.id);
                            setProfNome(p.nome);
                            setProfEmail(p.email);
                            setProfPapel(p.papel as any);
                            setProfPin('');
                            setShowProfModal(true);
                          }}
                          className="p-1.5 rounded-lg bg-white/5 text-white hover:bg-white/10"
                          title="Editar / Redefinir PIN"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleExcluirProfessor(p.id)}
                          className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/25"
                          title="Excluir Professor"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Turmas SubTab */}
      {subTab === 'turmas' && (
        <div className="space-y-6">
          <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">Turmas de Medicina BMF4</h2>
              <p className="text-xs text-[#8CA0BD]">Gerenciamento e importação de turmas.</p>
            </div>
            {isAdmin && (
              <button
                onClick={() => setShowNovaTurmaModal(true)}
                className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold text-xs shadow-lg"
              >
                + Nova Turma / Importar
              </button>
            )}
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {turmas.map(t => (
              <div key={t.id} className="bg-[var(--color-bg-header)] border border-white/15 p-5 rounded-2xl space-y-3">
                <div className="font-bold text-white text-base">{t.nome}</div>
                <div className="text-xs text-[#8CA0BD]">Semestre: {t.semestre}</div>
                <div className="text-xs text-emerald-400 font-semibold">{t.ativa ? 'Turma Ativa' : 'Arquivada'}</div>
              </div>
            ))}
          </div>

          {/* Modal Nova Turma */}
          {showNovaTurmaModal && (
            <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl text-white space-y-4">
                <h2 className="text-lg font-bold">Nova Turma / Importar</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#8CA0BD] mb-1">Nome da Turma *</label>
                    <input
                      type="text"
                      value={novaTurmaNome}
                      onChange={(e) => setNovaTurmaNome(e.target.value)}
                      placeholder="Ex: Medicina 2026.2"
                      className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#8CA0BD] mb-1">Arquivo de Lista (.pdf, .docx, .xlsx)</label>
                    <input
                      type="file"
                      accept=".pdf, .docx, .xlsx, .csv"
                      onChange={handleTurmaFileImport}
                      className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <button
                    onClick={() => setShowNovaTurmaModal(false)}
                    className="w-full py-2.5 rounded-xl bg-white/5 text-white text-xs font-medium"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal Preview Turma */}
          {showTurmaImportPreviewModal && (
            <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl max-w-xl w-full p-6 shadow-2xl text-white space-y-4 max-h-[80vh] flex flex-col">
                <h2 className="text-lg font-bold">Preview: {turmaImportRows.length} alunos encontrados</h2>
                <div className="overflow-y-auto flex-1 border border-white/10 rounded-2xl p-3 space-y-2">
                  {turmaImportRows.map((r, i) => (
                    <div key={i} className="flex items-center justify-between bg-[var(--color-bg-header)] p-2.5 rounded-xl text-xs">
                      <span className="font-mono text-[var(--color-primary)]">{r.ra}</span>
                      <span className="font-medium text-white">{r.nome}</span>
                    </div>
                  ))}
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setShowTurmaImportPreviewModal(false)}
                    className="flex-1 py-2.5 rounded-xl bg-white/5 text-white text-xs font-medium"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={confirmTurmaImport}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] text-xs font-bold"
                  >
                    Confirmar Importação
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Atestados SubTab */}
      {subTab === 'atestados' && (
        <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <h2 className="text-lg font-bold">Atestados Médicos</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                  <th className="py-3 px-4">Aluno</th>
                  <th className="py-3 px-4">Período</th>
                  <th className="py-3 px-4">Motivo</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {atestados.map(at => {
                  const aluno = alunos.find(a => a.id === at.aluno_id);
                  return (
                    <tr key={at.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-medium text-white">{aluno?.nome || 'Aluno'}</td>
                      <td className="py-3 px-4 text-[#8CA0BD]">{at.data_inicio} até {at.data_fim}</td>
                      <td className="py-3 px-4 text-[#8CA0BD]">{at.motivo || '-'}</td>
                      <td className="py-3 px-4 text-center">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          at.status === 'aprovado' ? 'bg-emerald-500/20 text-emerald-400' :
                          at.status === 'recusado' ? 'bg-red-500/20 text-red-400' :
                          'bg-amber-500/20 text-amber-400'
                        }`}>
                          {at.status.toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

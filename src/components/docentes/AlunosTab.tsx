import React, { useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { AlertTriangle, Edit, FileUp, GraduationCap, Plus, Printer, Search, ShieldOff, Trash2, UserMinus, Users, X } from 'lucide-react';
import { Aluno, Chamada, Presenca, Professor, Turma, TurmaAluno } from '../../types/db';
import { dbOps } from '../../data/repository';
import { ImportarAlunosModal } from './ImportarAlunosModal';
import { btnDanger, btnGhost, btnPrimary, ErroBox, escapeHtml, iconBtn, iconBtnDanger, inputCls, labelCls, Modal, Notify, Vazio } from './ui';
import { useConfirm } from '../ConfirmProvider';

interface Props {
  alunos: Aluno[];
  turmas: Turma[];
  turmaAlunos: TurmaAluno[];
  presencas: Presenca[];
  chamadas: Chamada[];
  notas?: any[];
  atividades?: any[];
  professores: Professor[];
  selectedTurmaId: string;
  isAdmin: boolean;
  notify: Notify;
  onSelectTurma: (id: string) => void;
  onIrParaTurmas: () => void;
}

type FormAluno = { id: string | null; nome: string; ra: string; curso: string; turmaId: string; observacoes: string; email: string };

const CURSOS = ['Medicina', 'Odontologia', 'Enfermagem', 'Biomedicina', 'Outro'];

export const AlunosTab: React.FC<Props> = ({
  alunos, turmas, turmaAlunos, presencas, chamadas, notas = [], atividades = [], professores, selectedTurmaId, isAdmin, notify, onSelectTurma, onIrParaTurmas,
}) => {
  const { confirmar } = useConfirm();
  const [busca, setBusca] = useState('');
  const [soAlerta, setSoAlerta] = useState(false);
  const [modoGeral, setModoGeral] = useState(false);
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [form, setForm] = useState<FormAluno | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [alunoRelatorio, setAlunoRelatorio] = useState<Aluno | null>(null);

  const [importando, setImportando] = useState(false);

  const turma = turmas.find(t => t.id === selectedTurmaId);

  const stats = useMemo(() => {
    if (modoGeral) {
      const profEmails = new Set(professores.map(p => (p.email || '').toLowerCase()));
      const profNomes = new Set(professores.map(p => (p.nome || '').toLowerCase()));
      return alunos
        .filter(aluno => {
          const email = (aluno.email || '').toLowerCase();
          const nome = (aluno.nome || '').toLowerCase();
          if (email && profEmails.has(email)) return false;
          if (nome && profNomes.has(nome)) return false;
          return true;
        })
        .slice()
        .sort((a, b) => (a.nome || '').localeCompare(b.nome || ''))
        .map(aluno => {
          const tIds = turmaAlunos.filter(ta => ta.aluno_id === aluno.id).map(ta => ta.turma_id);
          const tObjs = turmas.filter(t => tIds.includes(t.id));
          const turmaStr = tObjs.length > 0 ? tObjs.map(t => t.nome).join(', ') : 'Sem turma';
          return { aluno, freq: null, turmaStr };
        });
    }
    if (!turma) return [];
    const ids = new Set(turmaAlunos.filter(ta => ta.turma_id === turma.id).map(ta => ta.aluno_id));
    const encerradas = new Set(chamadas.filter(c => c.turma_id === turma.id && c.status === 'encerrada').map(c => c.id));
    const totalPeriodos = encerradas.size * 2;
    const porAluno = new Map<string, number>();
    for (const p of presencas) {
      if (encerradas.has(p.chamada_id) && (p.status === 'presente' || p.status === 'justificada')) {
        porAluno.set(p.aluno_id, (porAluno.get(p.aluno_id) || 0) + 1);
      }
    }
    return alunos
      .filter(a => ids.has(a.id))
      .sort((a, b) => (a.nome || '').localeCompare(b.nome || ''))
      .map(aluno => {
        const freq = totalPeriodos > 0 ? Math.min(100, ((porAluno.get(aluno.id) || 0) / totalPeriodos) * 100) : null;
        return { aluno, freq, turmaStr: turma.nome };
      });
  }, [modoGeral, turma, alunos, turmaAlunos, chamadas, presencas, professores, turmas]);

  const termo = busca.trim().toLowerCase();
  const visiveis = stats.filter(s => {
    const okBusca = !termo || s.aluno.nome.toLowerCase().includes(termo) || s.aluno.ra.toLowerCase().includes(termo);
    const okAlerta = !soAlerta || (s.freq !== null && s.freq < 75);
    return okBusca && okAlerta;
  });

  const todosMarcados = visiveis.length > 0 && visiveis.every(s => selecionados.has(s.aluno.id));
  const alternarTodos = () => {
    const novo = new Set(selecionados);
    if (todosMarcados) visiveis.forEach(s => novo.delete(s.aluno.id));
    else visiveis.forEach(s => novo.add(s.aluno.id));
    setSelecionados(novo);
  };
  const alternarUm = (id: string) => {
    const novo = new Set(selecionados);
    if (novo.has(id)) novo.delete(id);
    else novo.add(id);
    setSelecionados(novo);
  };

  const getAlunoStats = (alunoId: string) => {
    if (!turma) return { total: 0, presentes: 0, faltas: 0, justificadas: 0, freq: null, historico: [] };
    const encerradas = chamadas.filter(c => c.turma_id === turma.id && c.status === 'encerrada');
    const presencasAluno = presencas.filter(p => p.aluno_id === alunoId);
    const presencasMap = new Map<string, string>();
    presencasAluno.forEach(p => presencasMap.set(`${p.chamada_id}_${p.periodo}`, p.status));

    let pres = 0;
    let faltas = 0;
    let just = 0;
    const historico = encerradas.map(c => {
      const s1 = presencasMap.get(`${c.id}_1a`) || 'falta';
      const s2 = presencasMap.get(`${c.id}_2a`) || 'falta';
      if (s1 === 'presente') pres++; else if (s1 === 'justificada') just++; else faltas++;
      if (s2 === 'presente') pres++; else if (s2 === 'justificada') just++; else faltas++;
      return { chamada: c, s1, s2 };
    });

    const total = encerradas.length * 2;
    const freq = total > 0 ? Math.min(100, ((pres + just) / total) * 100) : null;
    return { total, presentes: pres, faltas, justificadas: just, freq, historico };
  };

  const renderFreqBadge = (freq: number | null) => {
    if (freq === null) return <span className="text-[#8CA0BD]">Sem chamadas</span>;
    if (freq < 75) {
      return (
        <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/30 text-[10px] font-bold whitespace-nowrap">
          Risco &lt; 75% ({freq.toFixed(1)}%)
        </span>
      );
    }
    if (freq < 80) {
      return (
        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold whitespace-nowrap">
          Atenção {freq.toFixed(1)}%
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold whitespace-nowrap">
        {freq.toFixed(1)}%
      </span>
    );
  };

  // ---------- Cadastro / edição ----------
  const abrirNovo = () => {
    setErro(null);
    setForm({ id: null, nome: '', ra: '', curso: 'Medicina', turmaId: selectedTurmaId, observacoes: '', email: '' });
  };
  const abrirEditar = (a: Aluno) => {
    setErro(null);
    setForm({ id: a.id, nome: a.nome, ra: a.ra, curso: a.curso || 'Medicina', turmaId: '', observacoes: a.observacoes || '', email: a.email || '' });
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const nome = form.nome.trim();
    const ra = form.ra.trim();
    if (!nome || !ra) return setErro('Informe o nome e o RA do aluno.');

    try {
      setSalvando(true);
      setErro(null);
      if (form.id) {
        await dbOps.atualizarAluno(form.id, {
          nome, ra, curso: form.curso, email: form.email.trim() || undefined, observacoes: form.observacoes.trim() || null,
        });
        notify('Aluno atualizado.');
      } else {
        const existente = alunos.find(a => a.ra === ra);
        let alunoId = existente?.id;
        if (!existente) {
          const criado = await dbOps.criarAluno({
            nome, ra, curso: form.curso, email: form.email.trim() || undefined, observacoes: form.observacoes.trim() || null,
          });
          alunoId = criado.id;
        }
        if (form.turmaId && alunoId) {
          const jaNaTurma = turmaAlunos.some(ta => ta.turma_id === form.turmaId && ta.aluno_id === alunoId);
          if (jaNaTurma) throw new Error(`O RA ${ra} já está nesta turma (${existente?.nome}).`);
          await dbOps.vincularAlunoTurma(form.turmaId, alunoId);
        }
        notify(existente ? `RA já existia (${existente.nome}); aluno vinculado à turma.` : 'Aluno cadastrado.');
      }
      setForm(null);
    } catch (err: any) {
      const msg = err?.code === '23505' ? 'Já existe outro aluno com este RA.' : err?.message || 'Erro ao salvar aluno.';
      setErro(msg);
    } finally {
      setSalvando(false);
    }
  };

  // ---------- Remover / excluir ----------
  const removerDaTurma = async (ids: string[]) => {
    if (!turma || ids.length === 0) return;
    const ok = await confirmar({
      titulo: 'Remover Alunos da Turma?',
      mensagem: `Remover ${ids.length} aluno(s) da turma ${turma.nome}? O cadastro e o histórico deles continuam salvos.`,
      confirmarTexto: 'Remover da Turma',
      tom: 'aviso',
    });
    if (!ok) return;
    try {
      await dbOps.desvincularAlunosLote(turma.id, ids);
      setSelecionados(new Set());
      notify(`${ids.length} aluno(s) removido(s) da turma.`, 'exclusao');
    } catch (err: any) {
      notify(err.message || 'Erro ao remover da turma.', 'erro');
    }
  };

  const excluirCadastros = async (ids: string[]) => {
    if (ids.length === 0) return;
    const ok = await confirmar({
      titulo: 'Excluir Alunos do Sistema?',
      mensagem: `EXCLUIR permanentemente ${ids.length} aluno(s) do sistema? Isso apaga o cadastro, as presenças, as notas e os atestados deles em TODAS as turmas. Não dá para desfazer.`,
      confirmarTexto: 'Excluir Permanentemente',
      tom: 'perigo',
    });
    if (!ok) return;
    try {
      await dbOps.excluirAlunosLote(ids);
      setSelecionados(new Set());
      notify(`${ids.length} aluno(s) excluído(s).`, 'exclusao');
    } catch (err: any) {
      notify(err.message || 'Erro ao excluir aluno.', 'erro');
    }
  };

  const limparTurma = async () => {
    if (!turma || stats.length === 0) return;
    const ok = await confirmar({
      titulo: `Limpar Turma ${turma.nome}?`,
      mensagem: `Remover TODOS os ${stats.length} alunos da turma ${turma.nome}? Os cadastros individuais continuarão salvos no sistema.`,
      confirmarTexto: 'Limpar Todos os Alunos',
      tom: 'perigo',
    });
    if (!ok) return;
    try {
      await dbOps.limparTurmaAlunos(turma.id);
      setSelecionados(new Set());
      notify('Turma esvaziada.', 'exclusao');
    } catch (err: any) {
      notify(err.message || 'Erro ao limpar a turma.', 'erro');
    }
  };

  const desvincularDispositivoAluno = async (alunoId: string) => {
    const ok = await confirmar({
      titulo: 'Desvincular Dispositivo?',
      mensagem: 'Deseja desvincular o dispositivo cadastrado para este aluno? Ele poderá registrar um novo dispositivo no próximo check-in.',
      confirmarTexto: 'Desvincular Dispositivo',
      tom: 'aviso',
    });
    if (!ok) return;
    try {
      await dbOps.desvincularDispositivo(alunoId);
      notify('Dispositivo desvinculado com sucesso.');
    } catch (err: any) {
      notify(err.message || 'Erro ao desvincular dispositivo.', 'erro');
    }
  };

  // ---------- QRs ----------
  const imprimirQrs = async () => {
    if (stats.length === 0) return;
    const win = window.open('', '_blank');
    if (!win) return notify('O navegador bloqueou a janela de impressão. Permita pop-ups e tente de novo.', 'erro');
    let html = `<html><head><title>QRs dos Alunos - ${escapeHtml(turma?.nome || '')}</title><style>
      body{font-family:sans-serif;padding:20px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
      .card{border:1px solid #ccc;padding:12px;text-align:center;border-radius:8px;page-break-inside:avoid}
      .name{font-weight:bold;font-size:13px;margin-top:6px}.ra{font-size:12px;color:#555;font-family:monospace}
    </style></head><body><h2>${escapeHtml(turma?.nome || '')} • QR de identificação dos alunos</h2><div class="grid">`;
    for (const { aluno } of stats) {
      const url = await QRCode.toDataURL(aluno.ra, { width: 150, margin: 1 });
      html += `<div class="card"><img src="${url}" width="150" height="150"/><div class="name">${escapeHtml(aluno.nome)}</div><div class="ra">RA: ${escapeHtml(aluno.ra)}</div></div>`;
    }
    html += '</div></body></html>';
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 600);
  };

  // ---------- Render ----------
  if (turmas.length === 0) {
    return (
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl">
        <Vazio icon={<GraduationCap className="w-6 h-6" />} texto="Nenhuma turma cadastrada. Crie uma turma para cadastrar alunos." />
        <div className="text-center"><button className={btnPrimary} onClick={onIrParaTurmas}>Ir para Turmas</button></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Users className="w-5 h-5 text-[var(--color-primary)]" />
              {modoGeral ? 'Alunos — Lista Geral (Ordem Alfabética)' : `Alunos — ${turma?.nome || 'selecione uma turma'}`}
            </h2>
            <p className="text-xs text-[#8CA0BD]">
              {modoGeral ? `${stats.length} aluno(s) cadastrados no sistema em ordem alfabética.` : `${stats.length} aluno(s) na turma. Cadastre, edite, importe listas e remova quando precisar.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setModoGeral(!modoGeral)}
              className={`py-2 px-3.5 rounded-xl text-xs font-bold flex items-center gap-2 border transition-all ${
                modoGeral ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] border-[var(--color-primary)]' : 'bg-white/5 border-white/10 text-[#8CA0BD] hover:text-white'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>{modoGeral ? 'Ver por Turma' : 'Lista Geral (Ordem Alfabética)'}</span>
            </button>
            <button className={btnPrimary} onClick={abrirNovo}><Plus className="w-4 h-4" /> Novo Aluno</button>
            <button className={btnGhost} onClick={() => setImportando(true)}><FileUp className="w-4 h-4 text-[var(--color-primary)]" /> Importar Alunos</button>
            <button className={btnGhost} onClick={imprimirQrs} disabled={stats.length === 0}><Printer className="w-4 h-4 text-[var(--color-primary)]" /> Imprimir QRs</button>
            {isAdmin && <button className={btnDanger} onClick={limparTurma} disabled={stats.length === 0 || modoGeral}>Esvaziar Turma</button>}
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-[#8CA0BD]" />
            <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar aluno por nome ou RA..." className={`${inputCls} pl-10`} />
          </div>
          {!modoGeral && (
            <button
              onClick={() => setSoAlerta(!soAlerta)}
              className={`py-2 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 border ${soAlerta ? 'bg-amber-500/20 text-amber-400 border-amber-500/40' : 'bg-[var(--color-bg-header)] border-white/10 text-[#8CA0BD]'}`}
            >
              <AlertTriangle className="w-4 h-4" /> Frequência &lt; 75%
            </button>
          )}
        </div>
        {selecionados.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/30 rounded-xl px-4 py-3 text-xs">
            <span className="font-semibold text-white mr-2">{selecionados.size} selecionado(s)</span>
            <button className={btnGhost} onClick={() => removerDaTurma(Array.from(selecionados))}><UserMinus className="w-4 h-4" /> Remover da turma</button>
            {isAdmin && <button className={btnDanger} onClick={() => excluirCadastros(Array.from(selecionados))}><Trash2 className="w-4 h-4" /> Excluir cadastro</button>}
            <button className="ml-auto text-[#8CA0BD] hover:text-white" onClick={() => setSelecionados(new Set())}>Limpar seleção</button>
          </div>
        )}
      </div>

      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-4 sm:p-6 shadow-xl overflow-x-auto">
        {visiveis.length === 0 ? (
          <Vazio icon={<Users className="w-6 h-6" />} texto={stats.length === 0 ? 'Esta turma ainda não tem alunos. Use "Novo Aluno" ou "Importar Alunos".' : 'Nenhum aluno encontrado com esse filtro.'} />
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                <th className="py-3 px-2 w-8"><input type="checkbox" checked={todosMarcados} onChange={alternarTodos} aria-label="Selecionar todos" /></th>
                <th className="py-3 px-3">RA</th>
                <th className="py-3 px-3">Nome</th>
                {modoGeral && <th className="py-3 px-3">Turma(s)</th>}
                <th className="py-3 px-3 text-center">Frequência</th>
                <th className="py-3 px-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {visiveis.map(({ aluno, freq, turmaStr }) => {
                return (
                  <tr key={aluno.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-2"><input type="checkbox" checked={selecionados.has(aluno.id)} onChange={() => alternarUm(aluno.id)} /></td>
                    <td className="py-3 px-3 font-mono text-xs text-[#8CA0BD]">{aluno.ra}</td>
                    <td className="py-3 px-3 font-medium text-white">
                      {aluno.nome}
                      {aluno.observacoes && <span title={aluno.observacoes} className="ml-2 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-bold">OBS</span>}
                    </td>
                    {modoGeral && (
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${turmaStr === 'Sem turma' ? 'bg-white/5 text-[#8CA0BD]' : 'bg-[var(--color-primary)]/15 text-[var(--color-primary)]'}`}>
                          {turmaStr}
                        </span>
                      </td>
                    )}
                    <td className="py-3 px-3 text-center">{renderFreqBadge(freq)}</td>
                    <td className="py-3 px-3">
                      <div className="flex justify-end gap-1.5">
                        <button className={iconBtn} title="Relatório Individual PDF" onClick={() => setAlunoRelatorio(aluno)}><Printer className="w-4 h-4 text-emerald-400" /></button>
                        <button className={iconBtn} title="Editar" onClick={() => abrirEditar(aluno)}><Edit className="w-4 h-4" /></button>
                        <button className={iconBtn} title="Desvincular Dispositivo" onClick={() => desvincularDispositivoAluno(aluno.id)}><ShieldOff className="w-4 h-4 text-amber-400" /></button>
                        <button className={iconBtn} title="Remover da turma" onClick={() => removerDaTurma([aluno.id])}><UserMinus className="w-4 h-4" /></button>
                        {isAdmin && <button className={iconBtnDanger} title="Excluir cadastro" onClick={() => excluirCadastros([aluno.id])}><Trash2 className="w-4 h-4" /></button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal Relatório Individual do Aluno em PDF */}
      {alunoRelatorio && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-[80] flex items-center justify-center p-4 overflow-y-auto print:p-0 print:bg-white print:text-black">
          <div className="bg-[#0F1B33] border border-white/10 rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl text-[#E6EDF7] space-y-6 relative my-auto print:bg-white print:text-black print:border-none print:shadow-none print:max-w-none">
            
            <div className="flex items-center justify-between border-b border-white/10 pb-4 print:border-black/20">
              <div>
                <div className="text-[10px] text-[var(--color-primary)] uppercase tracking-wider font-bold">UNINOVE • Medicina • BMF4 Neuro</div>
                <h2 className="text-lg font-bold text-white print:text-black">Relatório Individual do Aluno</h2>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="py-2 px-3.5 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs flex items-center gap-2 shadow-md hover:opacity-95"
                >
                  <Printer className="w-4 h-4" /> Imprimir / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setAlunoRelatorio(null)}
                  className="p-2 text-[#8CA0BD] hover:text-white rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {(() => {
              const st = getAlunoStats(alunoRelatorio.id);
              const alunoNotas = (notas || []).filter((n: any) => n.aluno_id === alunoRelatorio.id);
              const risco = st.freq !== null && st.freq < 75;

              return (
                <div className="space-y-6 text-xs print:text-sm">
                  {/* Dados do Aluno */}
                  <div className="bg-[#0B1730] border border-white/10 p-4 rounded-2xl space-y-2 print:bg-slate-50 print:border-black/20">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div><span className="text-[#8CA0BD] print:text-gray-600">Nome:</span> <b className="text-white print:text-black">{alunoRelatorio.nome}</b></div>
                      <div><span className="text-[#8CA0BD] print:text-gray-600">RA:</span> <b className="font-mono text-white print:text-black">{alunoRelatorio.ra}</b></div>
                      <div><span className="text-[#8CA0BD] print:text-gray-600">Turma:</span> <b className="text-white print:text-black">{turma?.nome || '—'}</b></div>
                      <div><span className="text-[#8CA0BD] print:text-gray-600">Curso:</span> <b className="text-white print:text-black">{alunoRelatorio.curso || 'Medicina'}</b></div>
                    </div>
                  </div>

                  {/* Resumo Estatístico */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-[#0B1730] border border-white/10 p-3 rounded-xl text-center print:bg-slate-50 print:border-black/20">
                      <div className="text-[#8CA0BD] print:text-gray-600 text-[11px]">Total Aulas</div>
                      <div className="text-base font-bold text-white print:text-black">{st.total}</div>
                    </div>
                    <div className="bg-[#0B1730] border border-white/10 p-3 rounded-xl text-center print:bg-slate-50 print:border-black/20">
                      <div className="text-[#8CA0BD] print:text-gray-600 text-[11px]">Presenças</div>
                      <div className="text-base font-bold text-emerald-400 print:text-black">{st.presentes}</div>
                    </div>
                    <div className="bg-[#0B1730] border border-white/10 p-3 rounded-xl text-center print:bg-slate-50 print:border-black/20">
                      <div className="text-[#8CA0BD] print:text-gray-600 text-[11px]">Faltas / Abonadas</div>
                      <div className="text-base font-bold text-amber-400 print:text-black">{st.faltas} / {st.justificadas}</div>
                    </div>
                    <div className="bg-[#0B1730] border border-white/10 p-3 rounded-xl text-center print:bg-slate-50 print:border-black/20">
                      <div className="text-[#8CA0BD] print:text-gray-600 text-[11px]">Frequência Final</div>
                      <div className={`text-base font-bold ${risco ? 'text-red-400' : 'text-emerald-400'}`}>
                        {st.freq === null ? '—' : `${st.freq.toFixed(1)}%`}
                      </div>
                    </div>
                  </div>

                  {/* Situação Acadêmica */}
                  <div className={`p-4 rounded-2xl border flex items-center justify-between ${
                    risco ? 'bg-red-500/10 border-red-500/30 text-red-300' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  }`}>
                    <div>
                      <div className="font-bold uppercase tracking-wider text-xs">Situação Acadêmica</div>
                      <div className="text-sm font-black mt-0.5">
                        {risco ? '⚠️ RISCO DE REPROVAÇÃO POR FREQUÊNCIA (< 75%)' : '✓ Frequência Regular (≥ 75%)'}
                      </div>
                    </div>
                  </div>

                  {/* Notas Registradas */}
                  <div className="space-y-2">
                    <h3 className="font-bold text-white print:text-black text-xs uppercase tracking-wider">Notas & Avaliações</h3>
                    {alunoNotas.length === 0 ? (
                      <p className="text-xs text-[#8CA0BD]">Nenhuma nota registrada para este aluno.</p>
                    ) : (
                      <table className="w-full text-left text-xs border border-white/10 print:border-black/20">
                        <thead>
                          <tr className="bg-[#0B1730] text-[#8CA0BD] border-b border-white/10 print:bg-slate-100 print:text-black">
                            <th className="py-2 px-3">Atividade</th>
                            <th className="py-2 px-3 text-center">Nota Atribuída</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 print:divide-black/10">
                          {alunoNotas.map((n: any) => {
                            const ativ = (atividades || []).find((a: any) => a.id === n.atividade_id);
                            return (
                              <tr key={n.id}>
                                <td className="py-2 px-3 text-white print:text-black">{ativ?.nome || 'Atividade'}</td>
                                <td className="py-2 px-3 text-center font-bold text-[var(--color-primary)] print:text-black">{n.valor}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {/* Histórico Data a Data */}
                  <div className="space-y-2">
                    <h3 className="font-bold text-white print:text-black text-xs uppercase tracking-wider">Histórico Detalhado de Chamadas</h3>
                    {st.historico.length === 0 ? (
                      <p className="text-xs text-[#8CA0BD]">Nenhuma chamada encerrada registrada.</p>
                    ) : (
                      <div className="max-h-60 overflow-y-auto pr-1 border border-white/10 rounded-xl print:max-h-none print:overflow-visible">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="bg-[#0B1730] text-[#8CA0BD] border-b border-white/10 sticky top-0 print:bg-slate-100 print:text-black">
                              <th className="py-2 px-3">Data</th>
                              <th className="py-2 px-3">Título / Aula</th>
                              <th className="py-2 px-3 text-center">1ª Aula</th>
                              <th className="py-2 px-3 text-center">2ª Aula</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5 print:divide-black/10">
                            {st.historico.map(({ chamada, s1, s2 }) => (
                              <tr key={chamada.id}>
                                <td className="py-2 px-3 font-mono text-[#8CA0BD] print:text-black">{chamada.data_aula.split('-').reverse().join('/')}</td>
                                <td className="py-2 px-3 font-medium text-white print:text-black">{chamada.titulo || 'Aula Regular'}</td>
                                <td className="py-2 px-3 text-center uppercase font-bold text-[10px]">
                                  <span className={`px-2 py-0.5 rounded ${s1 === 'presente' ? 'text-emerald-400' : s1 === 'justificada' ? 'text-amber-400' : 'text-red-400'}`}>
                                    {s1}
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-center uppercase font-bold text-[10px]">
                                  <span className={`px-2 py-0.5 rounded ${s2 === 'presente' ? 'text-emerald-400' : s2 === 'justificada' ? 'text-amber-400' : 'text-red-400'}`}>
                                    {s2}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="print:hidden pt-4 border-t border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => setAlunoRelatorio(null)}
                className="py-2.5 px-5 rounded-xl bg-white/10 text-white font-bold text-xs hover:bg-white/15 transition-colors"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {form && (
        <Modal
          title={form.id ? 'Editar Aluno' : 'Cadastrar Novo Aluno'}
          onClose={() => setForm(null)}
          footer={
            <>
              <button type="button" className={`${btnGhost} flex-1`} onClick={() => setForm(null)}>Cancelar</button>
              <button type="submit" form="form-aluno" className={`${btnPrimary} flex-1`} disabled={salvando}>{salvando ? 'Salvando...' : form.id ? 'Salvar' : 'Confirmar Cadastro'}</button>
            </>
          }
        >
          <ErroBox msg={erro} />
          <form id="form-aluno" onSubmit={salvar} className="space-y-4">
            <div>
              <label className={labelCls}>Nome completo do aluno *</label>
              <input className={inputCls} value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} placeholder="Ex: Mariana Costa Lima" required />
            </div>
            <div>
              <label className={labelCls}>Matrícula / RA *</label>
              <input className={`${inputCls} font-mono`} value={form.ra} onChange={e => setForm({ ...form, ra: e.target.value })} placeholder="Ex: 20263872" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Curso</label>
                <select className={inputCls} value={form.curso} onChange={e => setForm({ ...form, curso: e.target.value })}>
                  {CURSOS.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              {!form.id && (
                <div>
                  <label className={labelCls}>Turma</label>
                  <select className={inputCls} value={form.turmaId} onChange={e => setForm({ ...form, turmaId: e.target.value })}>
                    <option value="">Sem turma</option>
                    {turmas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
                  </select>
                </div>
              )}
            </div>
            <div>
              <label className={labelCls}>E-mail (opcional)</label>
              <input type="email" className={inputCls} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="aluno@uninove.br" />
            </div>
            <div>
              <label className={labelCls}>Observações médicas / restrições (opcional)</label>
              <textarea rows={2} className={inputCls} value={form.observacoes} onChange={e => setForm({ ...form, observacoes: e.target.value })} placeholder="Ex: Alergia a látex, dispensa de peças com formol concentrado..." />
            </div>
          </form>
        </Modal>
      )}

      {importando && (
        <ImportarAlunosModal
          turmas={turmas}
          turmaInicialId={selectedTurmaId}
          notify={notify}
          onClose={() => setImportando(false)}
          onImportado={id => { if (id !== selectedTurmaId) onSelectTurma(id); }}
        />
      )}
    </div>
  );
};

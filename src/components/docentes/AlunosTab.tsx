import React, { useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { AlertTriangle, Edit, FileUp, GraduationCap, Plus, Printer, Search, ShieldOff, Trash2, UserMinus, Users } from 'lucide-react';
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
  alunos, turmas, turmaAlunos, presencas, chamadas, professores, selectedTurmaId, isAdmin, notify, onSelectTurma, onIrParaTurmas,
}) => {
  const { confirmar } = useConfirm();
  const [busca, setBusca] = useState('');
  const [soAlerta, setSoAlerta] = useState(false);
  const [modoGeral, setModoGeral] = useState(false);
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [form, setForm] = useState<FormAluno | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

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
                const alerta = freq !== null && freq < 75;
                return (
                  <tr key={aluno.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-2"><input type="checkbox" checked={selecionados.has(aluno.id)} onChange={() => alternarUm(aluno.id)} /></td>
                    <td className="py-3 px-3 font-mono text-xs text-[#8CA0BD]">{aluno.ra}</td>
                    <td className="py-3 px-3 font-medium text-white">
                      {aluno.nome}
                      {aluno.observacoes && <span title={aluno.observacoes} className="ml-2 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-bold">OBS</span>}
                      {alerta && <span className="ml-2 px-1.5 py-0.5 rounded bg-red-500/20 text-red-400 text-[10px] font-bold">&lt;75%</span>}
                    </td>
                    {modoGeral && (
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${turmaStr === 'Sem turma' ? 'bg-white/5 text-[#8CA0BD]' : 'bg-[var(--color-primary)]/15 text-[var(--color-primary)]'}`}>
                          {turmaStr}
                        </span>
                      </td>
                    )}
                    <td className={`py-3 px-3 text-center font-bold ${alerta ? 'text-red-400' : 'text-[var(--color-primary)]'}`}>{freq === null ? '—' : `${freq.toFixed(1)}%`}</td>
                    <td className="py-3 px-3">
                      <div className="flex justify-end gap-1.5">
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

import React, { useState } from 'react';
import { Check, FileText, Paperclip, Plus, Search, Trash2, X } from 'lucide-react';
import { Aluno, Atestado, Chamada, Professor, TurmaAluno } from '../../types/db';
import { dbOps } from '../../data/repository';
import { btnGhost, btnPrimary, ErroBox, iconBtn, iconBtnDanger, inputCls, labelCls, Modal, Notify, Vazio } from './ui';
import { useConfirm } from '../ConfirmProvider';

interface Props {
  atestados: Atestado[];
  alunos: Aluno[];
  turmaAlunos: TurmaAluno[];
  chamadas: Chamada[];
  selectedTurmaId: string;
  currentProfessor: Professor | null;
  notify: Notify;
}

type Filtro = 'todos' | 'pendente' | 'aprovado' | 'recusado';

const hoje = () => new Date().toISOString().slice(0, 10);
const fmtData = (d?: string) => (d ? d.split('-').reverse().join('/') : '—');
const TIPOS = ['application/pdf', 'image/jpeg', 'image/png'];

export const AtestadosTab: React.FC<Props> = ({ atestados, alunos, turmaAlunos, chamadas, selectedTurmaId, currentProfessor, notify }) => {
  const { confirmar } = useConfirm();
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [modal, setModal] = useState(false);
  const [alunoId, setAlunoId] = useState('');
  const [inicio, setInicio] = useState(hoje());
  const [fim, setFim] = useState(hoje());
  const [motivo, setMotivo] = useState('');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const alunoPorId = new Map<string, Aluno>(alunos.map(a => [a.id, a] as [string, Aluno]));
  const idsDaTurma = new Set(turmaAlunos.filter(ta => ta.turma_id === selectedTurmaId).map(ta => ta.aluno_id));
  const alunosDaTurma = alunos.filter(a => idsDaTurma.has(a.id)).sort((a, b) => a.nome.localeCompare(b.nome));

  const termo = busca.trim().toLowerCase();
  const base = atestados
    .filter(at => {
      const a = alunoPorId.get(at.aluno_id);
      if (!termo) return true;
      return `${a?.nome || ''} ${a?.ra || ''} ${at.motivo || ''} ${at.arquivo_path || ''}`.toLowerCase().includes(termo);
    })
    .sort((x, y) => (y.created_at || '').localeCompare(x.created_at || ''));
  const contagem = (f: Filtro) => (f === 'todos' ? base.length : base.filter(a => a.status === f).length);
  const lista = filtro === 'todos' ? base : base.filter(a => a.status === filtro);

  const abrirModal = () => {
    setErro(null);
    setAlunoId('');
    setInicio(hoje());
    setFim(hoje());
    setMotivo('');
    setArquivo(null);
    setModal(true);
  };

  const escolherArquivo = (f: File | null) => {
    if (!f) return setArquivo(null);
    if (!TIPOS.includes(f.type)) return setErro('Anexe um PDF, JPG ou PNG.');
    if (f.size > 5 * 1024 * 1024) return setErro('O arquivo passa de 5 MB.');
    setErro(null);
    setArquivo(f);
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alunoId) return setErro('Escolha o aluno.');
    if (!inicio || !fim || fim < inicio) return setErro('A data final não pode ser antes da inicial.');
    try {
      setSalvando(true);
      setErro(null);
      let path: string | undefined;
      if (arquivo) path = await dbOps.uploadAtestadoArquivo(arquivo);
      await dbOps.criarAtestado({
        aluno_id: alunoId,
        data_inicio: inicio,
        data_fim: fim,
        motivo: motivo.trim() || undefined,
        arquivo_path: path,
        status: 'pendente',
      });
      notify('Atestado registrado como pendente.');
      setModal(false);
    } catch (err: any) {
      setErro(err.message || 'Erro ao salvar o atestado. Se o erro citar "bucket", rode a migração 002 no Supabase.');
    } finally {
      setSalvando(false);
    }
  };

  const decidir = async (at: Atestado, status: 'aprovado' | 'recusado') => {
    try {
      if (status === 'aprovado') {
        const turmasDoAluno = new Set(turmaAlunos.filter(ta => ta.aluno_id === at.aluno_id).map(ta => ta.turma_id));
        const ids = chamadas
          .filter(c => turmasDoAluno.has(c.turma_id) && c.status === 'encerrada' && (!at.data_inicio || c.data_aula >= at.data_inicio) && (!at.data_fim || c.data_aula <= at.data_fim))
          .map(c => c.id);
        const nome = alunoPorId.get(at.aluno_id)?.nome || 'o aluno';
        if (ids.length > 0) {
          const ok = await confirmar({
            titulo: 'Aprovar Atestado?',
            mensagem: `Aprovar o atestado de ${nome}? As faltas dele nas aulas encerradas de ${fmtData(at.data_inicio)} a ${fmtData(at.data_fim)} viram "justificada".`,
            confirmarTexto: 'Aprovar Atestado',
            tom: 'aviso',
          });
          if (!ok) return;
        }
        await dbOps.atualizarAtestado(at.id, { status, analisado_por: currentProfessor?.id });
        const n = ids.length > 0 ? await dbOps.justificarFaltasAluno(at.aluno_id, ids) : 0;
        notify(`Atestado aprovado.${n > 0 ? ` ${n} falta(s) justificada(s).` : ''}`);
      } else {
        await dbOps.atualizarAtestado(at.id, { status, analisado_por: currentProfessor?.id });
        notify('Atestado recusado.', 'exclusao');
      }
    } catch (err: any) {
      notify(err.message || 'Erro ao atualizar o atestado.', 'erro');
    }
  };

  const excluir = async (at: Atestado) => {
    const ok = await confirmar({
      titulo: 'Excluir Atestado?',
      mensagem: 'Excluir este atestado? As faltas que já foram justificadas por ele continuam justificadas.',
      confirmarTexto: 'Excluir Atestado',
      tom: 'perigo',
    });
    if (!ok) return;
    try {
      await dbOps.excluirAtestado(at.id);
      notify('Atestado excluído.', 'exclusao');
    } catch (err: any) {
      notify(err.message || 'Erro ao excluir.', 'erro');
    }
  };

  const abrirAnexo = async (path: string) => {
    try {
      const url = await dbOps.getAtestadoSignedUrl(path);
      window.open(url, '_blank', 'noopener');
    } catch (err: any) {
      notify(err.message || 'Não foi possível abrir o anexo.', 'erro');
    }
  };

  const FILTROS: { id: Filtro; nome: string }[] = [
    { id: 'todos', nome: 'Todos' },
    { id: 'pendente', nome: 'Pendentes' },
    { id: 'aprovado', nome: 'Aprovados' },
    { id: 'recusado', nome: 'Recusados' },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2"><FileText className="w-5 h-5 text-[var(--color-primary)]" /> Justificativas & Atestados Médicos</h2>
          <p className="text-xs text-[#8CA0BD]">Envio, homologação e acompanhamento de atestados com anexo.</p>
        </div>
        <button className={`${btnPrimary} w-full sm:w-auto`} onClick={abrirModal} disabled={alunosDaTurma.length === 0}>
          <Plus className="w-4 h-4" /> Inserir Novo Atestado
        </button>
        {alunosDaTurma.length === 0 && <p className="text-xs text-amber-300">A turma selecionada não tem alunos. Cadastre alunos primeiro.</p>}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-[#8CA0BD]" />
          <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por aluno, RA ou motivo..." className={`${inputCls} pl-10`} />
        </div>
        <div className="flex gap-1.5 bg-[var(--color-bg-header)] p-1.5 rounded-2xl overflow-x-auto">
          {FILTROS.map(f => (
            <button key={f.id} onClick={() => setFiltro(f.id)} className={`flex-1 whitespace-nowrap py-2 px-3 rounded-xl text-xs font-semibold ${filtro === f.id ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)]' : 'text-[#8CA0BD] hover:text-white'}`}>
              {f.nome} ({contagem(f.id)})
            </button>
          ))}
        </div>
      </div>

      {lista.length === 0 ? (
        <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl"><Vazio icon={<FileText className="w-6 h-6" />} texto="Nenhuma justificativa ou atestado registrado." /></div>
      ) : (
        <div className="space-y-3">
          {lista.map(at => {
            const a = alunoPorId.get(at.aluno_id);
            return (
              <div key={at.id} className="bg-[var(--color-surface)] border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 shadow-lg">
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-white truncate">{a?.nome || 'Aluno removido'} <span className="font-mono text-xs text-[#8CA0BD] font-normal">{a?.ra}</span></div>
                  <div className="text-xs text-[#8CA0BD] mt-1">{fmtData(at.data_inicio)} até {fmtData(at.data_fim)} · {at.motivo || 'Sem motivo informado'}</div>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold self-start sm:self-center ${at.status === 'aprovado' ? 'bg-emerald-500/20 text-emerald-400' : at.status === 'recusado' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'}`}>
                  {at.status.toUpperCase()}
                </span>
                <div className="flex gap-1.5">
                  {at.arquivo_path && <button className={iconBtn} title="Ver anexo" onClick={() => abrirAnexo(at.arquivo_path!)}><Paperclip className="w-4 h-4" /></button>}
                  {at.status !== 'aprovado' && <button className={iconBtn} title="Aprovar" onClick={() => decidir(at, 'aprovado')}><Check className="w-4 h-4 text-emerald-400" /></button>}
                  {at.status !== 'recusado' && <button className={iconBtn} title="Recusar" onClick={() => decidir(at, 'recusado')}><X className="w-4 h-4 text-red-400" /></button>}
                  <button className={iconBtnDanger} title="Excluir" onClick={() => excluir(at)}><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modal && (
        <Modal
          title="Inserir Novo Atestado"
          onClose={() => setModal(false)}
          footer={
            <>
              <button type="button" className={`${btnGhost} flex-1`} onClick={() => setModal(false)}>Cancelar</button>
              <button type="submit" form="form-atestado" className={`${btnPrimary} flex-1`} disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar Atestado'}</button>
            </>
          }
        >
          <ErroBox msg={erro} />
          <form id="form-atestado" onSubmit={salvar} className="space-y-4">
            <div>
              <label className={labelCls}>Aluno (turma selecionada) *</label>
              <select className={inputCls} value={alunoId} onChange={e => setAlunoId(e.target.value)} required>
                <option value="">Selecione...</option>
                {alunosDaTurma.map(a => <option key={a.id} value={a.id}>{a.nome} — {a.ra}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelCls}>De *</label><input type="date" className={inputCls} value={inicio} onChange={e => setInicio(e.target.value)} required /></div>
              <div><label className={labelCls}>Até *</label><input type="date" className={inputCls} value={fim} min={inicio} onChange={e => setFim(e.target.value)} required /></div>
            </div>
            <div>
              <label className={labelCls}>Motivo</label>
              <input className={inputCls} value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ex: Atestado médico, consulta, luto..." />
            </div>
            <div>
              <label className={labelCls}>Anexo (PDF, JPG ou PNG, até 5 MB)</label>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => escolherArquivo(e.target.files?.[0] || null)} className="text-xs text-[#8CA0BD]" />
              {arquivo && <div className="text-xs text-[var(--color-primary)] mt-1">{arquivo.name}</div>}
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

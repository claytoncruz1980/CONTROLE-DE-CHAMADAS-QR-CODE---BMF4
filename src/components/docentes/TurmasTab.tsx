import React, { useState } from 'react';
import { BookOpen, Check, Edit, FileUp, GraduationCap, Layers, Plus, Search, Trash2, Users } from 'lucide-react';
import { Chamada, Disciplina, Professor, Turma, TurmaAluno, Vinculo } from '../../types/db';
import { dbOps } from '../../data/repository';
import { AlunoImport } from '../../lib/importAlunos';
import { ImportadorAlunos } from './ImportadorAlunos';
import { ImportarAlunosModal } from './ImportarAlunosModal';
import { btnDanger, btnGhost, btnPrimary, ErroBox, iconBtn, iconBtnDanger, inputCls, labelCls, Modal, Notify, Vazio } from './ui';
import { useConfirm } from '../ConfirmProvider';

interface Props {
  turmas: Turma[];
  disciplinas: Disciplina[];
  vinculos: Vinculo[];
  turmaAlunos: TurmaAluno[];
  chamadas: Chamada[];
  selectedTurmaId: string;
  currentProfessor: Professor | null;
  isAdmin: boolean;
  notify: Notify;
  onSelectTurma: (id: string) => void;
}

type FormTurma = { id: string | null; nome: string; semestre: string; ativa: boolean; disciplinaIds: string[] };
type FormDisc = { id: string | null; nome: string; codigo: string };

function semestreAtual(): string {
  const d = new Date();
  return `${d.getFullYear()}.${d.getMonth() < 6 ? 1 : 2}`;
}

export const TurmasTab: React.FC<Props> = ({
  turmas, disciplinas, vinculos, turmaAlunos, chamadas, selectedTurmaId, currentProfessor, isAdmin, notify, onSelectTurma,
}) => {
  const { confirmar } = useConfirm();
  const [busca, setBusca] = useState('');
  const [ordem, setOrdem] = useState<'az' | 'za' | 'recentes'>('az');
  const [formTurma, setFormTurma] = useState<FormTurma | null>(null);
  const [listaNova, setListaNova] = useState<AlunoImport[]>([]);
  const [formDisc, setFormDisc] = useState<FormDisc | null>(null);
  const [importarEm, setImportarEm] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const termo = busca.trim().toLowerCase();
  const discPorId = new Map<string, Disciplina>(disciplinas.map(d => [d.id, d] as [string, Disciplina]));

  const lista = turmas
    .filter(t => {
      if (!termo) return true;
      const nomesDisc = vinculos.filter(v => v.turma_id === t.id).map(v => discPorId.get(v.disciplina_id)?.nome || '').join(' ');
      return `${t.nome} ${t.semestre} ${nomesDisc}`.toLowerCase().includes(termo);
    })
    .sort((a, b) =>
      ordem === 'az' ? a.nome.localeCompare(b.nome) : ordem === 'za' ? b.nome.localeCompare(a.nome) : (b.created_at || '').localeCompare(a.created_at || '')
    );

  // ---------- Turma ----------
  const abrirNovaTurma = () => {
    setErro(null);
    setListaNova([]);
    setFormTurma({ id: null, nome: '', semestre: semestreAtual(), ativa: true, disciplinaIds: disciplinas.length === 1 ? [disciplinas[0].id] : [] });
  };

  const abrirEditarTurma = (t: Turma) => {
    setErro(null);
    setListaNova([]);
    const ids = Array.from(new Set(vinculos.filter(v => v.turma_id === t.id).map(v => v.disciplina_id)));
    setFormTurma({ id: t.id, nome: t.nome, semestre: t.semestre, ativa: t.ativa, disciplinaIds: ids });
  };

  const sincronizarDisciplinas = async (turmaId: string, selecionadas: string[]) => {
    const atuais = vinculos.filter(v => v.turma_id === turmaId);
    const atuaisIds = new Set(atuais.map(v => v.disciplina_id));
    if (currentProfessor) {
      for (const dId of selecionadas) {
        if (!atuaisIds.has(dId)) await dbOps.criarVinculo({ turma_id: turmaId, disciplina_id: dId, professor_id: currentProfessor.id });
      }
    }
    for (const v of atuais) {
      if (!selecionadas.includes(v.disciplina_id)) await dbOps.excluirVinculo(v.id);
    }
  };

  const salvarTurma = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTurma) return;
    const nome = formTurma.nome.trim();
    const semestre = formTurma.semestre.trim();
    if (!nome || !semestre) return setErro('Informe o nome e o semestre da turma.');
    if (turmas.some(t => t.id !== formTurma.id && t.nome.trim().toLowerCase() === nome.toLowerCase() && t.semestre === semestre)) {
      return setErro('Já existe uma turma com esse nome e semestre.');
    }

    let turmaId = formTurma.id;
    try {
      setSalvando(true);
      setErro(null);
      if (turmaId) {
        await dbOps.atualizarTurma(turmaId, { nome, semestre, ativa: formTurma.ativa });
      } else {
        const criada = await dbOps.criarTurma({ nome, semestre, ativa: formTurma.ativa });
        turmaId = criada.id;
      }
      await sincronizarDisciplinas(turmaId!, formTurma.disciplinaIds);

      if (!formTurma.id && listaNova.length > 0) {
        try {
          const r = await dbOps.importarAlunosNaTurma(turmaId!, listaNova, false);
          notify(`Turma ${nome} criada com ${r.total} aluno(s) (${r.criados} novo(s), ${r.existentes} já cadastrado(s)).`);
        } catch (errImport: any) {
          notify(`Turma ${nome} criada, mas a importação falhou: ${errImport.message}. Importe de novo pelo botão "Importar Alunos".`, 'erro');
        }
      } else {
        notify(formTurma.id ? 'Turma atualizada.' : `Turma ${nome} criada.`);
      }
      if (!formTurma.id) onSelectTurma(turmaId!);
      setFormTurma(null);
    } catch (err: any) {
      setErro(err.message || 'Erro ao salvar a turma.');
    } finally {
      setSalvando(false);
    }
  };

  const excluirTurma = async (t: Turma) => {
    const nAlunos = turmaAlunos.filter(ta => ta.turma_id === t.id).length;
    const nChamadas = chamadas.filter(c => c.turma_id === t.id).length;
    const msg = nAlunos > 0 || nChamadas > 0
      ? `Isso apaga ${nChamadas} chamada(s) com todas as presenças, as atividades e notas da turma e os vínculos de ${nAlunos} aluno(s). Os cadastros dos alunos continuam no sistema. Não dá para desfazer.`
      : `Deseja realmente excluir a turma ${t.nome}?`;

    const ok = await confirmar({
      titulo: `Excluir Turma ${t.nome}?`,
      mensagem: msg,
      confirmarTexto: 'Excluir Turma',
      tom: 'perigo',
    });
    if (!ok) return;

    try {
      await dbOps.excluirTurma(t.id);
      notify(`Turma ${t.nome} excluída.`, 'exclusao');
    } catch (err: any) {
      notify(err.message || 'Erro ao excluir a turma.', 'erro');
    }
  };

  // ---------- Disciplina ----------
  const salvarDisciplina = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formDisc) return;
    const nome = formDisc.nome.trim();
    if (!nome) return setErro('Informe o nome da disciplina.');
    if (disciplinas.some(d => d.id !== formDisc.id && d.nome.trim().toLowerCase() === nome.toLowerCase())) {
      return setErro('Já existe uma disciplina com esse nome.');
    }
    try {
      setSalvando(true);
      setErro(null);
      if (formDisc.id) await dbOps.atualizarDisciplina(formDisc.id, { nome, codigo: formDisc.codigo.trim() || undefined });
      else await dbOps.criarDisciplina({ nome, codigo: formDisc.codigo.trim() || undefined });
      notify(formDisc.id ? 'Disciplina atualizada.' : `Disciplina ${nome} criada.`);
      setFormDisc(null);
    } catch (err: any) {
      setErro(err.message || 'Erro ao salvar a disciplina.');
    } finally {
      setSalvando(false);
    }
  };

  const excluirDisciplina = async (d: Disciplina) => {
    const nChamadas = chamadas.filter(c => c.disciplina_id === d.id).length;
    const msg = nChamadas > 0
      ? `Atenção: ${nChamadas} chamada(s) dessa disciplina, com as presenças e as atividades dela, serão apagadas.`
      : `Deseja realmente excluir a disciplina ${d.nome}?`;

    const ok = await confirmar({
      titulo: `Excluir Disciplina ${d.nome}?`,
      mensagem: msg,
      confirmarTexto: 'Excluir Disciplina',
      tom: 'perigo',
    });
    if (!ok) return;

    try {
      await dbOps.excluirDisciplina(d.id);
      notify(`Disciplina ${d.nome} excluída.`, 'exclusao');
    } catch (err: any) {
      notify(err.message || 'Erro ao excluir a disciplina.', 'erro');
    }
  };

  return (
    <div className="space-y-6">
      {/* Disciplinas */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2"><BookOpen className="w-5 h-5 text-[var(--color-primary)]" /> Disciplinas</h2>
            <p className="text-xs text-[#8CA0BD]">Cadastre as disciplinas (ex: BMF4, Anatomia) e vincule às turmas.</p>
          </div>
          {isAdmin && (
            <button className={btnPrimary} onClick={() => { setErro(null); setFormDisc({ id: null, nome: '', codigo: '' }); }}>
              <Plus className="w-4 h-4" /> Nova Disciplina
            </button>
          )}
        </div>
        {disciplinas.length === 0 ? (
          <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
            Nenhuma disciplina cadastrada. {isAdmin ? 'Crie ao menos uma para poder abrir chamadas.' : 'Peça ao administrador para criar.'}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {disciplinas.map(d => (
              <span key={d.id} className="pl-3.5 pr-1.5 py-1.5 rounded-full bg-[var(--color-bg-header)] border border-white/10 text-xs font-semibold text-white flex items-center gap-2">
                {d.nome}{d.codigo ? <span className="text-[#8CA0BD] font-mono">({d.codigo})</span> : null}
                {isAdmin && (
                  <>
                    <button className="p-1 rounded-full hover:bg-white/10" title="Editar" onClick={() => { setErro(null); setFormDisc({ id: d.id, nome: d.nome, codigo: d.codigo || '' }); }}><Edit className="w-3.5 h-3.5" /></button>
                    <button className="p-1 rounded-full hover:bg-red-500/20 text-red-400" title="Excluir" onClick={() => excluirDisciplina(d)}><Trash2 className="w-3.5 h-3.5" /></button>
                  </>
                )}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Turmas */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-[var(--color-primary)]" /> Gestão de Turmas
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/30 text-[var(--color-primary)] text-[11px] font-semibold">{turmas.length} turma(s)</span>
            </h2>
            <p className="text-xs text-[#8CA0BD]">Cadastre turmas, vincule disciplinas e importe listas de alunos via Word, PDF ou Excel.</p>
          </div>
          {isAdmin && <button className={btnPrimary} onClick={abrirNovaTurma}><Plus className="w-4 h-4" /> Cadastrar Turma</button>}
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-[#8CA0BD]" />
            <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por nome da turma ou disciplina..." className={`${inputCls} pl-10`} />
          </div>
          <select value={ordem} onChange={e => setOrdem(e.target.value as any)} className={`${inputCls} sm:w-52`}>
            <option value="az">Ordem alfabética (A → Z)</option>
            <option value="za">Ordem alfabética (Z → A)</option>
            <option value="recentes">Mais recentes</option>
          </select>
        </div>
      </div>

      {lista.length === 0 ? (
        <Vazio icon={<GraduationCap className="w-6 h-6" />} texto={turmas.length === 0 ? (isAdmin ? 'Nenhuma turma cadastrada. Clique em "Cadastrar Turma".' : 'Nenhuma turma cadastrada. Peça ao administrador.') : 'Nenhuma turma encontrada.'} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {lista.map(t => {
            const nomesDisc = Array.from(new Set(vinculos.filter(v => v.turma_id === t.id).map(v => discPorId.get(v.disciplina_id)?.nome).filter(Boolean)));
            const nAlunos = turmaAlunos.filter(ta => ta.turma_id === t.id).length;
            const nAulas = chamadas.filter(c => c.turma_id === t.id).length;
            const emUso = t.id === selectedTurmaId;
            return (
              <div key={t.id} className={`bg-[var(--color-surface)] border rounded-3xl p-5 space-y-4 shadow-xl ${emUso ? 'border-[var(--color-primary)]/60' : 'border-white/10'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold tracking-wider text-[#8CA0BD]">TURMA • {t.semestre}</div>
                    <div className="text-xl font-extrabold text-white truncate">{t.nome}</div>
                    <div className="text-xs text-[#8CA0BD] mt-1 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 shrink-0" />
                      {nomesDisc.length > 0 ? <>Disciplina: <b className="text-white">{nomesDisc.join(', ')}</b></> : 'Sem disciplina vinculada'}
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${t.ativa ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-white/5 text-[#8CA0BD] border border-white/10'}`}>
                    {t.ativa ? 'Turma Ativa' : 'Arquivada'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-[var(--color-bg-header)] rounded-2xl p-3 flex items-center gap-3">
                    <Users className="w-5 h-5 text-sky-300" />
                    <div><div className="text-lg font-bold text-white leading-none">{nAlunos}</div><div className="text-[10px] text-[#8CA0BD] mt-1 uppercase">Alunos vinculados</div></div>
                  </div>
                  <div className="bg-[var(--color-bg-header)] rounded-2xl p-3 flex items-center gap-3">
                    <Layers className="w-5 h-5 text-indigo-300" />
                    <div><div className="text-lg font-bold text-white leading-none">{nAulas}</div><div className="text-[10px] text-[#8CA0BD] mt-1 uppercase">Aulas realizadas</div></div>
                  </div>
                </div>
                <button
                  onClick={() => onSelectTurma(t.id)}
                  disabled={emUso}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${emUso ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : btnPrimary}`}
                >
                  {emUso ? <><Check className="w-4 h-4" /> Turma em Uso</> : 'Usar esta Turma'}
                </button>
                <div className="flex items-center gap-2">
                  <button className={`${btnGhost} flex-1`} onClick={() => setImportarEm(t.id)}><FileUp className="w-4 h-4 text-[var(--color-primary)]" /> Importar Alunos</button>
                  {isAdmin && (
                    <>
                      <button className={iconBtn} title="Editar turma" onClick={() => abrirEditarTurma(t)}><Edit className="w-4 h-4" /></button>
                      <button className={iconBtnDanger} title="Excluir turma" onClick={() => excluirTurma(t)}><Trash2 className="w-4 h-4" /></button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {formTurma && (
        <Modal
          wide={!formTurma.id}
          title={formTurma.id ? 'Editar Turma' : 'Cadastrar Turma'}
          onClose={() => setFormTurma(null)}
          footer={
            <>
              <button type="button" className={`${btnGhost} flex-1`} onClick={() => setFormTurma(null)}>Cancelar</button>
              <button type="submit" form="form-turma" className={`${btnPrimary} flex-1`} disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar Turma'}</button>
            </>
          }
        >
          <ErroBox msg={erro} />
          <form id="form-turma" onSubmit={salvarTurma} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Nome da turma *</label>
                <input className={inputCls} value={formTurma.nome} onChange={e => setFormTurma({ ...formTurma, nome: e.target.value })} placeholder="Ex: TURMA A" required />
              </div>
              <div>
                <label className={labelCls}>Semestre *</label>
                <input className={inputCls} value={formTurma.semestre} onChange={e => setFormTurma({ ...formTurma, semestre: e.target.value })} placeholder="Ex: 2026.2" required />
              </div>
            </div>
            <div>
              <label className={labelCls}>Disciplinas da turma</label>
              {disciplinas.length === 0 ? (
                <p className="text-xs text-[#8CA0BD]">Nenhuma disciplina cadastrada ainda. Crie em "Disciplinas" acima.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {disciplinas.map(d => {
                    const marcado = formTurma.disciplinaIds.includes(d.id);
                    return (
                      <button
                        type="button"
                        key={d.id}
                        onClick={() => setFormTurma({ ...formTurma, disciplinaIds: marcado ? formTurma.disciplinaIds.filter(x => x !== d.id) : [...formTurma.disciplinaIds, d.id] })}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${marcado ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] border-[var(--color-primary)]' : 'bg-[var(--color-bg-header)] text-[#8CA0BD] border-white/10'}`}
                      >
                        {d.nome}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <label className="flex items-center gap-2 text-xs text-[#8CA0BD]">
              <input type="checkbox" checked={formTurma.ativa} onChange={e => setFormTurma({ ...formTurma, ativa: e.target.checked })} /> Turma ativa
            </label>
            {!formTurma.id && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <label className={labelCls}>Lista de alunos (opcional)</label>
                <ImportadorAlunos rows={listaNova} onChange={setListaNova} />
              </div>
            )}
          </form>
        </Modal>
      )}

      {formDisc && (
        <Modal
          title={formDisc.id ? 'Editar Disciplina' : 'Nova Disciplina'}
          onClose={() => setFormDisc(null)}
          footer={
            <>
              <button type="button" className={`${btnGhost} flex-1`} onClick={() => setFormDisc(null)}>Cancelar</button>
              <button type="submit" form="form-disc" className={`${btnPrimary} flex-1`} disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar'}</button>
            </>
          }
        >
          <ErroBox msg={erro} />
          <form id="form-disc" onSubmit={salvarDisciplina} className="space-y-4">
            <div>
              <label className={labelCls}>Nome *</label>
              <input className={inputCls} value={formDisc.nome} onChange={e => setFormDisc({ ...formDisc, nome: e.target.value })} placeholder="Ex: BMF4" required />
            </div>
            <div>
              <label className={labelCls}>Código (opcional)</label>
              <input className={inputCls} value={formDisc.codigo} onChange={e => setFormDisc({ ...formDisc, codigo: e.target.value })} placeholder="Ex: MED-BMF4" />
            </div>
          </form>
        </Modal>
      )}

      {importarEm && (
        <ImportarAlunosModal turmas={turmas} turmaInicialId={importarEm} notify={notify} onClose={() => setImportarEm(null)} onImportado={id => onSelectTurma(id)} />
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { Turma, Disciplina, Atividade, Aluno, Nota } from '../types/db';
import { dbOps } from '../data/repository';
import { FileText, Plus, Trash2, Edit, Check, AlertCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { useConfirm } from '../components/ConfirmProvider';
import { playDeleteSound, playDenialSound, playPositiveSound } from '../lib/sound';

interface NotasPageProps {
  turmas: Turma[];
  selectedTurmaId: string;
  disciplinas: Disciplina[];
  atividades: Atividade[];
  alunos: Aluno[];
  turmaAlunos: { turma_id: string; aluno_id: string }[];
  notas: Nota[];
}

export const NotasPage: React.FC<NotasPageProps> = ({
  selectedTurmaId,
  disciplinas,
  atividades,
  alunos,
  turmaAlunos,
  notas,
}) => {
  const { confirmar } = useConfirm();
  const [selectedDiscId, setSelectedDiscId] = useState(disciplinas[0]?.id || '');
  const [showNovaAtivModal, setShowNovaAtivModal] = useState(false);
  const [editAtivId, setEditAtivId] = useState<string | null>(null);
  const [nomeAtiv, setNomeAtiv] = useState('');
  const [subtituloAtiv, setSubtituloAtiv] = useState('');
  const [pesoAtiv, setPesoAtiv] = useState(1);
  const [notaMax, setNotaMax] = useState(10);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tableScrollRef = React.useRef<HTMLDivElement>(null);

  const scrollTable = (offset: number) => {
    if (tableScrollRef.current) {
      tableScrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    }
  };

  const turmaAtividades = React.useMemo(() => {
    const list = atividades.filter(
      a => a.turma_id === selectedTurmaId && (!selectedDiscId || a.disciplina_id === selectedDiscId)
    );
    return list.sort((a, b) => {
      if (a.ordem !== undefined && b.ordem !== undefined && a.ordem !== b.ordem) {
        return a.ordem - b.ordem;
      }
      const numA = parseInt((a.nome.match(/\d+/) || ['0'])[0], 10);
      const numB = parseInt((b.nome.match(/\d+/) || ['0'])[0], 10);
      if (numA !== numB) return numA - numB;

      return a.nome.localeCompare(b.nome);
    });
  }, [atividades, selectedTurmaId, selectedDiscId]);

  const alunoIdsInTurma = new Set(turmaAlunos.filter(ta => ta.turma_id === selectedTurmaId).map(ta => ta.aluno_id));
  const turmaAlunosList = alunos
    .filter(a => alunoIdsInTurma.has(a.id))
    .sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));

  const handleSalvarAtividade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomeAtiv || !selectedTurmaId || !selectedDiscId) {
      playDenialSound();
      setError('Preencha os campos obrigatórios.');
      return;
    }
    try {
      setError(null);
      if (editAtivId) {
        await dbOps.atualizarAtividade(editAtivId, {
          nome: nomeAtiv,
          subtitulo: subtituloAtiv,
          peso: Number(pesoAtiv),
          nota_maxima: Number(notaMax),
        });
      } else {
        await dbOps.criarAtividade({
          turma_id: selectedTurmaId,
          disciplina_id: selectedDiscId,
          nome: nomeAtiv,
          subtitulo: subtituloAtiv,
          peso: Number(pesoAtiv),
          nota_maxima: Number(notaMax),
          ordem: turmaAtividades.length + 1,
        });
      }
      playPositiveSound();
      setNomeAtiv('');
      setSubtituloAtiv('');
      setEditAtivId(null);
      setShowNovaAtivModal(false);
    } catch (err: any) {
      console.error('Erro ao salvar atividade:', err);
      playDenialSound();
      setError(err.message || 'Erro ao salvar atividade.');
    }
  };

  const handleExcluirAtividade = async (id: string) => {
    const ok = await confirmar({
      titulo: 'Excluir Atividade?',
      mensagem: 'Excluir esta atividade removerá permanentemente todas as notas associadas.',
      confirmarTexto: 'Excluir Atividade',
      tom: 'perigo',
    });
    if (!ok) return;
    try {
      await dbOps.excluirAtividade(id);
      playDeleteSound();
    } catch (err: any) {
      console.error('Erro ao excluir atividade:', err);
      playDenialSound();
      setError(err.message || 'Erro ao excluir atividade.');
    }
  };

  const handleNotaBlur = async (alunoId: string, ativ: Atividade, valorStr: string) => {
    const key = `${alunoId}-${ativ.id}`;
    if (valorStr === '') return;
    const valor = parseFloat(valorStr);
    if (isNaN(valor) || valor < 0 || valor > ativ.nota_maxima) {
      playDenialSound();
      setErrorKey(key);
      setTimeout(() => setErrorKey(null), 2500);
      return;
    }

    const notaRec = notas.find(n => n.atividade_id === ativ.id && n.aluno_id === alunoId);
    if (notaRec && Number(notaRec.valor) === valor) return;

    try {
      await dbOps.upsertNota({
        atividade_id: ativ.id,
        aluno_id: alunoId,
        valor,
      });
      playPositiveSound();
      // "Salvo" só aparece depois que o servidor confirmou
      setSavingKey(key);
      setTimeout(() => setSavingKey(null), 1500);
    } catch (err: any) {
      console.error('Erro ao salvar nota:', err);
      playDenialSound();
      setErrorKey(key);
      setTimeout(() => setErrorKey(null), 4000);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header bar */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Controle de Notas & Avaliações</h1>
              <p className="text-xs text-[#8CA0BD]">Lançamento de notas por atividade prática e teórica</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={selectedDiscId}
            onChange={(e) => setSelectedDiscId(e.target.value)}
            className="bg-[var(--color-bg-header)] border border-white/10 text-white text-xs font-medium rounded-xl px-3 py-2.5 focus:outline-none focus:border-[var(--color-primary)]"
          >
            {disciplinas.map(d => (
              <option key={d.id} value={d.id}>{d.nome}</option>
            ))}
          </select>

          <button
            onClick={() => {
              setEditAtivId(null);
              setNomeAtiv('');
              setSubtituloAtiv('');
              setPesoAtiv(1);
              setNotaMax(10);
              setShowNovaAtivModal(true);
            }}
            className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold text-xs shadow-lg hover:opacity-95 transition-all flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>+ Nova Atividade</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-2xl text-sm">
          {error}
        </div>
      )}

      {/* Modal Nova / Editar Atividade */}
      {showNovaAtivModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl text-white space-y-4">
            <h2 className="text-lg font-bold">{editAtivId ? 'Editar Atividade' : 'Cadastrar Atividade Avaliativa'}</h2>
            <form onSubmit={handleSalvarAtividade} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#8CA0BD] mb-1">Nome da Atividade *</label>
                <input
                  type="text"
                  value={nomeAtiv}
                  onChange={(e) => setNomeAtiv(e.target.value)}
                  placeholder="Ex: Anato/Histo 1"
                  className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#8CA0BD] mb-1">Subtítulo</label>
                <input
                  type="text"
                  value={subtituloAtiv}
                  onChange={(e) => setSubtituloAtiv(e.target.value)}
                  placeholder="Ex: Atividade Prática 1"
                  className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#8CA0BD] mb-1">Peso</label>
                  <input
                    type="number"
                    step="0.1"
                    value={pesoAtiv}
                    onChange={(e) => setPesoAtiv(Number(e.target.value))}
                    className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#8CA0BD] mb-1">Nota Máxima</label>
                  <input
                    type="number"
                    value={notaMax}
                    onChange={(e) => setNotaMax(Number(e.target.value))}
                    className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNovaAtivModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-white/5 text-white text-xs font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] text-xs font-bold"
                >
                  Salvar Atividade
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Grades Grid Table */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        {/* Atividades list header with edit/delete and quick scroll controls */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 flex-wrap">
          <div className="flex items-center gap-3 overflow-x-auto pb-1 flex-1 min-w-0" ref={tableScrollRef}>
            <div className="text-xs font-bold text-[#8CA0BD] uppercase tracking-wider shrink-0">Atividades:</div>
            {turmaAtividades.map(ativ => (
              <div key={ativ.id} className="bg-[var(--color-bg-header)] px-3 py-1.5 rounded-xl border border-white/10 flex items-center gap-2 shrink-0 text-xs">
                <div>
                  <span className="font-bold text-white">{ativ.nome}</span>
                  <span className="text-[#8CA0BD] ml-1">(Max: {ativ.nota_maxima})</span>
                </div>
                <button
                  onClick={() => {
                    setEditAtivId(ativ.id);
                    setNomeAtiv(ativ.nome);
                    setSubtituloAtiv(ativ.subtitulo || '');
                    setPesoAtiv(ativ.peso);
                    setNotaMax(ativ.nota_maxima);
                    setShowNovaAtivModal(true);
                  }}
                  className="text-[#8CA0BD] hover:text-white"
                >
                  <Edit className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleExcluirAtividade(ativ.id)}
                  className="text-red-400 hover:text-red-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
          {turmaAtividades.length > 2 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => scrollTable(-260)}
                className="p-2 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-colors"
                title="Rolar para esquerda"
              >
                <ChevronLeft className="w-4 h-4 text-[var(--color-primary)]" />
              </button>
              <button
                type="button"
                onClick={() => scrollTable(260)}
                className="p-2 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-colors"
                title="Rolar para direita"
              >
                <ChevronRight className="w-4 h-4 text-[var(--color-primary)]" />
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto pb-3" ref={tableScrollRef}>
          <table className="w-full text-left text-sm min-w-[700px]">
          <thead>
            <tr className="border-b border-white/10 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
              <th className="py-3 px-4">RA</th>
              <th className="py-3 px-4">Aluno</th>
              {turmaAtividades.map(ativ => (
                <th key={ativ.id} className="py-3 px-4 text-center min-w-[120px]">
                  <div>{ativ.nome}</div>
                  <div className="text-[10px] text-[#8CA0BD] font-normal">{ativ.subtitulo}</div>
                </th>
              ))}
              <th className="py-3 px-4 text-center">Média Ponderada</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {turmaAlunosList.map(aluno => {
              let somaPonderada = 0;
              let somaPesos = 0;

              return (
                <tr key={aluno.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-4 font-mono text-xs text-[#8CA0BD]">{aluno.ra}</td>
                  <td className="py-3 px-4 font-medium text-white">{aluno.nome}</td>
                  {turmaAtividades.map(ativ => {
                    const notaRec = notas.find(n => n.atividade_id === ativ.id && n.aluno_id === aluno.id);
                    const val = notaRec ? notaRec.valor : '';
                    const key = `${aluno.id}-${ativ.id}`;
                    const isSaving = savingKey === key;
                    const isError = errorKey === key;

                    if (notaRec) {
                      somaPonderada += Number(notaRec.valor) * ativ.peso;
                      somaPesos += ativ.peso;
                    }

                    return (
                      <td key={ativ.id} className="py-3 px-4 text-center relative">
                        <input
                          key={`${key}-${notaRec?.updated_at || 'new'}`}
                          type="number"
                          step="0.1"
                          min="0"
                          max={ativ.nota_maxima}
                          defaultValue={val}
                          onBlur={(e) => handleNotaBlur(aluno.id, ativ, e.target.value)}
                          className={`w-20 bg-[var(--color-bg-header)] border rounded-xl px-2 py-1.5 text-center text-sm text-white focus:outline-none ${
                            isError ? 'border-red-500 text-red-300' : 'border-white/10 focus:border-[var(--color-primary)]'
                          }`}
                        />
                        {isSaving && (
                          <span className="absolute right-2 top-4 text-[10px] text-[var(--color-primary)]">Salvo</span>
                        )}
                        {isError && (
                          <span className="absolute right-2 top-4 text-[10px] text-red-400">Inválido</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="py-3 px-4 text-center font-bold text-[var(--color-primary)]">
                    {somaPesos > 0 ? (somaPonderada / somaPesos).toFixed(1) : '-'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { Turma, Disciplina, Atividade, Aluno, Nota } from '../types/db';
import { dbOps } from '../data/repository';
import { FileText, Plus, Check, AlertCircle, Trash2 } from 'lucide-react';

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
  const [selectedDiscId, setSelectedDiscId] = useState(disciplinas[0]?.id || '');
  const [showNovaAtivModal, setShowNovaAtivModal] = useState(false);
  const [nomeAtiv, setNomeAtiv] = useState('');
  const [subtituloAtiv, setSubtituloAtiv] = useState('');
  const [pesoAtiv, setPesoAtiv] = useState(1);
  const [notaMax, setNotaMax] = useState(10);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const turmaAtividades = atividades.filter(
    a => a.turma_id === selectedTurmaId && (!selectedDiscId || a.disciplina_id === selectedDiscId)
  );

  const alunoIdsInTurma = new Set(turmaAlunos.filter(ta => ta.turma_id === selectedTurmaId).map(ta => ta.aluno_id));
  const turmaAlunosList = alunos
    .filter(a => alunoIdsInTurma.has(a.id))
    .sort((a, b) => a.nome.localeCompare(b.nome));

  const handleCriarAtividade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomeAtiv || !selectedTurmaId || !selectedDiscId) {
      setError('Preencha os campos obrigatórios.');
      return;
    }
    try {
      setError(null);
      await dbOps.criarAtividade({
        turma_id: selectedTurmaId,
        disciplina_id: selectedDiscId,
        nome: nomeAtiv,
        subtitulo: subtituloAtiv,
        peso: Number(pesoAtiv),
        nota_maxima: Number(notaMax),
        ordem: turmaAtividades.length + 1,
      });
      setNomeAtiv('');
      setSubtituloAtiv('');
      setShowNovaAtivModal(false);
    } catch (err: any) {
      console.error('Erro ao criar atividade:', err);
      setError(err.message || 'Erro ao criar atividade.');
    }
  };

  const handleNotaChange = async (alunoId: string, atividadeId: string, valorStr: string) => {
    const valor = parseFloat(valorStr);
    if (isNaN(valor) || valor < 0) return;
    const key = `${alunoId}-${atividadeId}`;
    try {
      setSavingId(key);
      await dbOps.upsertNota({
        atividade_id: atividadeId,
        aluno_id: alunoId,
        valor,
      });
    } catch (err: any) {
      console.error('Erro ao salvar nota:', err);
    } finally {
      setTimeout(() => setSavingId(null), 800);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header bar */}
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-[#00BFA6]/10 text-[#00BFA6] flex items-center justify-center">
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
            className="bg-[#0B1730] border border-white/10 text-white text-xs font-medium rounded-xl px-3 py-2.5 focus:outline-none focus:border-[#00BFA6]"
          >
            {disciplinas.map(d => (
              <option key={d.id} value={d.id}>{d.nome}</option>
            ))}
          </select>

          <button
            onClick={() => setShowNovaAtivModal(true)}
            className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#050B1E] font-bold text-xs shadow-lg hover:opacity-95 transition-all flex items-center gap-2"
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

      {/* Modal Nova Atividade */}
      {showNovaAtivModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0F1B33] border border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl text-white space-y-4">
            <h2 className="text-lg font-bold">Cadastrar Atividade Avaliativa</h2>
            <form onSubmit={handleCriarAtividade} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#8CA0BD] mb-1">Nome da Atividade *</label>
                <input
                  type="text"
                  value={nomeAtiv}
                  onChange={(e) => setNomeAtiv(e.target.value)}
                  placeholder="Ex: Anato/Histo 1"
                  className="w-full bg-[#0B1730] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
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
                  className="w-full bg-[#0B1730] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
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
                    className="w-full bg-[#0B1730] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#8CA0BD] mb-1">Nota Máxima</label>
                  <input
                    type="number"
                    value={notaMax}
                    onChange={(e) => setNotaMax(Number(e.target.value))}
                    className="w-full bg-[#0B1730] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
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
                  className="flex-1 py-2.5 rounded-xl bg-[#00BFA6] text-[#050B1E] text-xs font-bold"
                >
                  Salvar Atividade
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Grades Grid Table */}
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-white/10 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
              <th className="py-3 px-4">RA</th>
              <th className="py-3 px-4">Aluno</th>
              {turmaAtividades.map(ativ => (
                <th key={ativ.id} className="py-3 px-4 text-center min-w-[120px]">
                  <div>{ativ.nome}</div>
                  <div className="text-[10px] text-[#8CA0BD] font-normal">{ativ.subtitulo} (Max: {ativ.nota_maxima})</div>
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
                    const isSaving = savingId === `${aluno.id}-${ativ.id}`;

                    if (notaRec) {
                      somaPonderada += Number(notaRec.valor) * ativ.peso;
                      somaPesos += ativ.peso;
                    }

                    return (
                      <td key={ativ.id} className="py-3 px-4 text-center relative">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max={ativ.nota_maxima}
                          defaultValue={val}
                          onBlur={(e) => handleNotaChange(aluno.id, ativ.id, e.target.value)}
                          className="w-20 bg-[#0B1730] border border-white/10 rounded-xl px-2 py-1.5 text-center text-sm text-white focus:outline-none focus:border-[#00BFA6]"
                        />
                        {isSaving && (
                          <span className="absolute right-2 top-4 text-[10px] text-[#00BFA6]">Salvo</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="py-3 px-4 text-center font-bold text-[#00BFA6]">
                    {somaPesos > 0 ? (somaPonderada / somaPesos).toFixed(1) : '-'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

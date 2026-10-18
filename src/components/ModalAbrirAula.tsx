import React, { useState } from 'react';
import { Turma, Disciplina, Professor, Atividade } from '../types/db';
import { Tv, X, Heart, Microscope, BookOpen, Layers } from 'lucide-react';

interface ModalAbrirAulaProps {
  isOpen: boolean;
  onClose: () => void;
  turmas: Turma[];
  disciplinas: Disciplina[];
  professores: Professor[];
  atividades: Atividade[];
  currentProfessor: Professor | null;
  selectedTurmaId: string;
  onAbrirAula: (payload: {
    turma_id: string;
    disciplina_id: string;
    professor_id: string;
    categoria: 'teorica' | 'pratica';
    subtipo?: 'regular' | 'atividade_pratica';
    atividade_id?: string;
    laboratorio?: 'anatomia' | 'histologia' | 'integrado';
    titulo?: string;
    qr_intervalo_seg: number;
  }) => Promise<void>;
}

export const ModalAbrirAula: React.FC<ModalAbrirAulaProps> = ({
  isOpen,
  onClose,
  turmas,
  disciplinas,
  professores,
  atividades,
  currentProfessor,
  selectedTurmaId,
  onAbrirAula,
}) => {
  const [turmaId, setTurmaId] = useState(selectedTurmaId || (turmas[0]?.id ?? ''));
  const [professorId, setProfessorId] = useState(currentProfessor?.id ?? '');
  const [disciplinaId, setDisciplinaId] = useState(disciplinas[0]?.id ?? '');
  const [categoria, setCategoria] = useState<'teorica' | 'pratica'>('pratica');
  const [subtipo, setSubtipo] = useState<'regular' | 'atividade_pratica'>('atividade_pratica');
  const [atividadeId, setAtividadeId] = useState<string>('');
  const [laboratorio, setLaboratorio] = useState<'anatomia' | 'histologia' | 'integrado'>('anatomia');
  const [tituloTeorica, setTituloTeorica] = useState('');
  const [intervalo, setIntervalo] = useState<number>(60);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const isAdmin = currentProfessor?.papel === 'admin';
  const turmaAtividades = atividades.filter(a => a.turma_id === turmaId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turmaId || !professorId || !disciplinaId) {
      setError('Preencha todos os campos obrigatórios (*).');
      return;
    }
    if (categoria === 'pratica' && subtipo === 'atividade_pratica' && !atividadeId) {
      setError('Selecione uma atividade prática ou cadastre em Ajustes.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await onAbrirAula({
        turma_id: turmaId,
        disciplina_id: disciplinaId,
        professor_id: professorId,
        categoria,
        subtipo: categoria === 'pratica' ? subtipo : undefined,
        atividade_id: categoria === 'pratica' && subtipo === 'atividade_pratica' ? atividadeId : undefined,
        laboratorio: categoria === 'pratica' ? laboratorio : undefined,
        titulo: categoria === 'teorica' ? tituloTeorica : undefined,
        qr_intervalo_seg: intervalo,
      });
      onClose();
    } catch (err: any) {
      console.error('Erro ao abrir aula:', err);
      setError(err.message || 'Erro ao abrir chamada.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl text-[#E6EDF7]">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#00BFA6]/10 text-[#00BFA6] flex items-center justify-center">
              <Tv className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Identificar Tipo de Aula para o Telão</h2>
              <p className="text-xs text-[#8CA0BD]">Defina o Tipo de Aula e Tema antes de projetar o QR Code</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-[#8CA0BD] hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto flex-1">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3.5 rounded-xl text-xs">
              {error}
            </div>
          )}

          {/* 1. Professor */}
          <div>
            <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-2">
              1. Professor / Docente Responsável *
            </label>
            <select
              value={professorId}
              disabled={!isAdmin}
              onChange={(e) => setProfessorId(e.target.value)}
              className="w-full bg-[#0B1730] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#00BFA6]"
            >
              {professores.map(p => (
                <option key={p.id} value={p.id}>{p.nome} {p.papel === 'admin' ? '(Admin)' : ''}</option>
              ))}
            </select>
          </div>

          {/* 2. Turma */}
          <div>
            <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-2">
              2. Turma de Medicina BMF4 *
            </label>
            <select
              value={turmaId}
              onChange={(e) => setTurmaId(e.target.value)}
              className="w-full bg-[#0B1730] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#00BFA6]"
            >
              {turmas.map(t => (
                <option key={t.id} value={t.id}>{t.nome} - {t.semestre}</option>
              ))}
            </select>
          </div>

          {/* 3. Categoria & Atividade */}
          <div>
            <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-2">
              3. Categoria e Atividade da Aula *
            </label>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <button
                type="button"
                onClick={() => setCategoria('teorica')}
                className={`py-3 px-4 rounded-xl text-sm font-semibold transition-all border ${
                  categoria === 'teorica'
                    ? 'bg-[#00BFA6] text-[#050B1E] border-[#00BFA6] shadow-lg shadow-[#00BFA6]/20'
                    : 'bg-[#0B1730] border-white/10 text-[#8CA0BD] hover:text-white'
                }`}
              >
                Aulas Teóricas
              </button>
              <button
                type="button"
                onClick={() => setCategoria('pratica')}
                className={`py-3 px-4 rounded-xl text-sm font-semibold transition-all border ${
                  categoria === 'pratica'
                    ? 'bg-[#00BFA6] text-[#050B1E] border-[#00BFA6] shadow-lg shadow-[#00BFA6]/20'
                    : 'bg-[#0B1730] border-white/10 text-[#8CA0BD] hover:text-white'
                }`}
              >
                Aulas Práticas & Lab
              </button>
            </div>

            {categoria === 'teorica' ? (
              <div className="space-y-4 bg-[#0B1730] p-4 rounded-2xl border border-white/5">
                <div>
                  <label className="block text-xs font-medium text-[#8CA0BD] mb-1.5">Disciplina</label>
                  <select
                    value={disciplinaId}
                    onChange={(e) => setDisciplinaId(e.target.value)}
                    className="w-full bg-[#152545] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                  >
                    {disciplinas.map(d => (
                      <option key={d.id} value={d.id}>{d.nome}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#8CA0BD] mb-1.5">Título / Tema da Aula *</label>
                  <input
                    type="text"
                    value={tituloTeorica}
                    onChange={(e) => setTituloTeorica(e.target.value)}
                    placeholder="Ex: Sistema Nervoso Central"
                    className="w-full bg-[#152545] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                    required
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Subtipo: Regular vs Atividade Pratica */}
                <div className="grid grid-cols-2 gap-3">
                  <div
                    onClick={() => setSubtipo('regular')}
                    className={`p-3.5 rounded-2xl cursor-pointer border transition-all ${
                      subtipo === 'regular' ? 'bg-[#00BFA6]/10 border-[#00BFA6]' : 'bg-[#0B1730] border-white/5'
                    }`}
                  >
                    <div className="font-bold text-xs text-white mb-1">Aula Prática Regular</div>
                    <div className="text-[11px] text-[#8CA0BD]">Dissecação e estudo de peças</div>
                  </div>
                  <div
                    onClick={() => setSubtipo('atividade_pratica')}
                    className={`p-3.5 rounded-2xl cursor-pointer border transition-all ${
                      subtipo === 'atividade_pratica' ? 'bg-[#00BFA6]/10 border-[#00BFA6]' : 'bg-[#0B1730] border-white/5'
                    }`}
                  >
                    <div className="font-bold text-xs text-white mb-1">Atividade Prática Avaliativa</div>
                    <div className="text-[11px] text-[#8CA0BD]">Nota e avaliação por bancada</div>
                  </div>
                </div>

                {subtipo === 'atividade_pratica' && (
                  <div>
                    <label className="block text-xs font-medium text-[#8CA0BD] mb-2">Selecione a Atividade *</label>
                    {turmaAtividades.length === 0 ? (
                      <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 p-3 rounded-xl text-xs">
                        Nenhuma atividade cadastrada para esta turma. Cadastre em <b>Ajustes</b> ou selecione Aula Regular.
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5 max-h-40 overflow-y-auto pr-1">
                        {turmaAtividades.map(a => {
                          const isSel = atividadeId === a.id;
                          return (
                            <div
                              key={a.id}
                              onClick={() => setAtividadeId(a.id)}
                              className={`p-3 rounded-xl cursor-pointer border transition-all ${
                                isSel ? 'bg-[#00BFA6] text-[#050B1E] font-bold border-[#00BFA6]' : 'bg-[#0B1730] border-white/10 text-white'
                              }`}
                            >
                              <div className="text-xs truncate">{a.nome}</div>
                              <div className={`text-[10px] ${isSel ? 'text-[#050B1E]/80' : 'text-[#8CA0BD]'}`}>{a.subtitulo}</div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#8CA0BD] mb-1.5">Disciplina da Prática</label>
                  <select
                    value={disciplinaId}
                    onChange={(e) => setDisciplinaId(e.target.value)}
                    className="w-full bg-[#0B1730] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                  >
                    {disciplinas.map(d => (
                      <option key={d.id} value={d.id}>{d.nome}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* 4. Laboratorio (Only if pratica) */}
          {categoria === 'pratica' && (
            <div>
              <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-2">
                4. Local do Laboratório da Prática *
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                <div
                  onClick={() => setLaboratorio('anatomia')}
                  className={`p-3 rounded-2xl cursor-pointer border text-center transition-all ${
                    laboratorio === 'anatomia' ? 'bg-amber-500/20 border-amber-500 text-white' : 'bg-[#0B1730] border-white/5 text-[#8CA0BD]'
                  }`}
                >
                  <Heart className="w-5 h-5 mx-auto mb-1 text-amber-400" />
                  <div className="text-xs font-bold">Lab. Anatomia</div>
                  <div className="text-[10px] opacity-75">Bancadas & peças</div>
                </div>
                <div
                  onClick={() => setLaboratorio('histologia')}
                  className={`p-3 rounded-2xl cursor-pointer border text-center transition-all ${
                    laboratorio === 'histologia' ? 'bg-amber-500/20 border-amber-500 text-white' : 'bg-[#0B1730] border-white/5 text-[#8CA0BD]'
                  }`}
                >
                  <Microscope className="w-5 h-5 mx-auto mb-1 text-amber-400" />
                  <div className="text-xs font-bold">Lab. Histologia</div>
                  <div className="text-[10px] opacity-75">Microscópios & lâminas</div>
                </div>
                <div
                  onClick={() => setLaboratorio('integrado')}
                  className={`p-3 rounded-2xl cursor-pointer border text-center transition-all ${
                    laboratorio === 'integrado' ? 'bg-amber-500/20 border-amber-500 text-white' : 'bg-[#0B1730] border-white/5 text-[#8CA0BD]'
                  }`}
                >
                  <Layers className="w-5 h-5 mx-auto mb-1 text-amber-400" />
                  <div className="text-xs font-bold">Anato / Histo</div>
                  <div className="text-[10px] opacity-75">Integrado nos 2 labs</div>
                </div>
              </div>
            </div>
          )}

          {/* QR Interval */}
          <div>
            <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-2">
              Intervalo de Rotação do QR Code Dinâmico
            </label>
            <select
              value={intervalo}
              onChange={(e) => setIntervalo(Number(e.target.value))}
              className="w-full bg-[#0B1730] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#00BFA6]"
            >
              <option value={15}>15 segundos (Alta segurança)</option>
              <option value={30}>30 segundos</option>
              <option value={60}>60 segundos (Padrão)</option>
              <option value={120}>120 segundos (2 minutos)</option>
              <option value={300}>300 segundos (5 minutos)</option>
              <option value={600}>600 segundos (10 minutos)</option>
            </select>
          </div>
        </form>

        {/* Footer fixed */}
        <div className="p-6 border-t border-white/10 bg-[#0B1730] rounded-b-3xl shrink-0 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 px-4 rounded-xl bg-white/5 border border-white/10 text-white font-medium hover:bg-white/10 transition-colors text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleSubmit}
            className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#050B1E] font-bold shadow-lg hover:opacity-95 transition-opacity text-sm flex items-center justify-center gap-2"
          >
            <Tv className="w-4 h-4" />
            {loading ? 'Abrindo...' : 'Abrir chamada e projetar'}
          </button>
        </div>
      </div>
    </div>
  );
};

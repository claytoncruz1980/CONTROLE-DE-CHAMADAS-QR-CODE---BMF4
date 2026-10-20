import React, { useState, useEffect } from 'react';
import { Turma, Disciplina, Professor, Atividade } from '../types/db';
import { dbOps } from '../data/repository';
import { Tv, X, Heart, Microscope, Layers, Plus, Trash2 } from 'lucide-react';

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
    data_aula: string;
    hora_inicio?: string;
    hora_fim?: string;
    observacoes?: string;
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
  const isAdmin = currentProfessor?.papel === 'admin';

  const [turmaId, setTurmaId] = useState(selectedTurmaId || (turmas[0]?.id ?? ''));
  const [professorId, setProfessorId] = useState(currentProfessor?.id ?? (professores[0]?.id ?? ''));
  const [categoria, setCategoria] = useState<'teorica' | 'pratica'>('pratica');
  const [subtipo, setSubtipo] = useState<'regular' | 'atividade_pratica'>('regular');
  const [atividadeId, setAtividadeId] = useState<string>('');
  const [laboratorio, setLaboratorio] = useState<'anatomia' | 'histologia' | 'integrado'>('anatomia');
  const [disciplinaId, setDisciplinaId] = useState('');
  const [dataAula, setDataAula] = useState(new Date().toISOString().split('T')[0]);
  const [horaInicio, setHoraInicio] = useState(new Date().toTimeString().substring(0, 5));
  const [horaFim, setHoraFim] = useState('');
  const [tituloTeorica, setTituloTeorica] = useState('');
  const [titulosSalvos, setTitulosSalvos] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('bmf4_titulos_teorica');
      return saved ? JSON.parse(saved) : ['Introdução ao Sistema Nervoso', 'Cardiologia Básica', 'Pneumologia Clínica'];
    } catch {
      return [];
    }
  });
  const [novoTituloInput, setNovoTituloInput] = useState('');
  const [showNovoTitulo, setShowNovoTitulo] = useState(false);
  const [observacoes, setObservacoes] = useState('');
  const [intervalo, setIntervalo] = useState<number>(60);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset fields ONLY when opening modal (Rule from prompt 3.1)
  useEffect(() => {
    if (isOpen) {
      setTurmaId(selectedTurmaId || (turmas[0]?.id ?? ''));
      setProfessorId(currentProfessor?.id ?? (professores[0]?.id ?? ''));
      setCategoria('pratica');
      setSubtipo('regular');
      setAtividadeId('');
      setLaboratorio('anatomia');
      setDataAula(new Date().toISOString().split('T')[0]);
      setHoraInicio(new Date().toTimeString().substring(0, 5));
      setHoraFim('');
      setTituloTeorica('');
      setObservacoes('');
      setIntervalo(60);
      setError(null);
    }
  }, [isOpen]);

  // Update discipline when turma changes
  useEffect(() => {
    if (turmaId) {
      // Find disciplines linked to this turma
      // For now, if vinculos or disciplinas exist:
      if (disciplinas.length > 0 && !disciplinaId) {
        setDisciplinaId(disciplinas[0].id);
      }
    }
  }, [turmaId, disciplinas]);

  if (!isOpen) return null;

  const turmaAtividades = atividades.filter(a => a.turma_id === turmaId);

  const handleCriarAnatoHisto1a5 = async () => {
    try {
      setError(null);
      const batch = [
        { turma_id: turmaId, disciplina_id: disciplinaId || disciplinas[0]?.id, nome: 'Anato/Histo 1', subtipo: 'Módulo 1', ordem: 1, peso: 1, nota_maxima: 10 },
        { turma_id: turmaId, disciplina_id: disciplinaId || disciplinas[0]?.id, nome: 'Anato/Histo 2', subtipo: 'Módulo 2', ordem: 2, peso: 1, nota_maxima: 10 },
        { turma_id: turmaId, disciplina_id: disciplinaId || disciplinas[0]?.id, nome: 'Anato/Histo 3', subtipo: 'Módulo 3', ordem: 3, peso: 1, nota_maxima: 10 },
        { turma_id: turmaId, disciplina_id: disciplinaId || disciplinas[0]?.id, nome: 'Anato/Histo 4', subtipo: 'Módulo 4', ordem: 4, peso: 1, nota_maxima: 10 },
        { turma_id: turmaId, disciplina_id: disciplinaId || disciplinas[0]?.id, nome: 'Anato/Histo 5', subtipo: 'Módulo 5', ordem: 5, peso: 1, nota_maxima: 10 },
      ];
      for (const item of batch) {
        // Avoid duplicate by checking existing
        const exists = turmaAtividades.some(a => a.nome === item.nome);
        if (!exists) {
          await dbOps.criarAtividade(item);
        }
      }
      alert('Atividades Anato/Histo 1 a 5 criadas com sucesso!');
    } catch (err: any) {
      console.error('Erro ao criar atividades:', err);
      setError(err.message || 'Erro ao criar atividades em lote.');
    }
  };

  const handleAdicionarTituloSalvo = () => {
    if (!novoTituloInput.trim()) return;
    if (!titulosSalvos.includes(novoTituloInput.trim())) {
      const updated = [...titulosSalvos, novoTituloInput.trim()];
      setTitulosSalvos(updated);
      localStorage.setItem('bmf4_titulos_teorica', JSON.stringify(updated));
    }
    setTituloTeorica(novoTituloInput.trim());
    setNovoTituloInput('');
    setShowNovoTitulo(false);
  };

  const handleExcluirTitulos = () => {
    if (window.confirm('Deseja limpar todos os títulos salvos de aulas teóricas?')) {
      setTitulosSalvos([]);
      localStorage.removeItem('bmf4_titulos_teorica');
      setTituloTeorica('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turmaId || !professorId || !disciplinaId) {
      setError('Preencha Professor, Turma e Disciplina obrigatoriamente.');
      return;
    }
    if (disciplinas.length === 0) {
      setError('Cadastre uma disciplina em Docentes > Turmas para poder abrir chamadas.');
      return;
    }
    if (categoria === 'teorica' && !tituloTeorica.trim()) {
      setError('O Tema / Título da aula teórica é obrigatório.');
      return;
    }
    if (categoria === 'pratica' && subtipo === 'atividade_pratica' && !atividadeId) {
      setError('Selecione uma atividade prática avaliativa.');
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
        titulo: categoria === 'teorica' ? tituloTeorica : (subtipo === 'regular' ? 'Aula Prática Regular' : atividades.find(a => a.id === atividadeId)?.nome),
        data_aula: dataAula,
        hora_inicio: horaInicio || undefined,
        hora_fim: horaFim || undefined,
        observacoes: observacoes || undefined,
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
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl text-[#E6EDF7]">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center">
              <Tv className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Identificar Tipo de Aula para o Telão</h2>
              <p className="text-xs text-[#8CA0BD]">Siga os passos abaixo para configurar e abrir a chamada</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-[#8CA0BD] hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} id="formAbrirAula" className="p-6 space-y-6 overflow-y-auto flex-1">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3.5 rounded-xl text-xs flex items-center gap-2">
              <span>{error}</span>
            </div>
          )}

          {/* 1. Professor responsável */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
              1. Professor Responsável
            </label>
            <select
              value={professorId}
              disabled={!isAdmin}
              onChange={(e) => setProfessorId(e.target.value)}
              className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[var(--color-primary)] disabled:opacity-60"
            >
              {professores.map(p => (
                <option key={p.id} value={p.id}>{p.nome} {p.papel === 'admin' ? '(Admin)' : ''}</option>
              ))}
            </select>
          </div>

          {/* 2. Turma */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
              2. Turma de Medicina BMF4
            </label>
            <select
              value={turmaId}
              onChange={(e) => setTurmaId(e.target.value)}
              className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[var(--color-primary)]"
            >
              {turmas.map(t => (
                <option key={t.id} value={t.id}>{t.nome} - {t.semestre} {t.ativa ? '(Ativa)' : '(Arquivada)'}</option>
              ))}
            </select>
          </div>

          {/* 3. Categoria */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
              3. Categoria de Aula
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setCategoria('teorica')}
                className={`py-3 px-4 rounded-xl text-sm font-semibold transition-all border ${
                  categoria === 'teorica'
                    ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] border-[var(--color-primary)] shadow-lg'
                    : 'bg-[var(--color-bg-header)] border-white/10 text-[#8CA0BD] hover:text-white'
                }`}
              >
                Aulas Teóricas
              </button>
              <button
                type="button"
                onClick={() => setCategoria('pratica')}
                className={`py-3 px-4 rounded-xl text-sm font-semibold transition-all border ${
                  categoria === 'pratica'
                    ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] border-[var(--color-primary)] shadow-lg'
                    : 'bg-[var(--color-bg-header)] border-white/10 text-[#8CA0BD] hover:text-white'
                }`}
              >
                Aulas Práticas & Lab
              </button>
            </div>

            {categoria === 'pratica' ? (
              <div className="space-y-3 pt-2">
                <div
                  onClick={() => {
                    setSubtipo('regular');
                    setAtividadeId('');
                  }}
                  className={`p-4 rounded-2xl cursor-pointer border transition-all ${
                    subtipo === 'regular'
                      ? 'bg-[var(--color-primary)]/10 border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]'
                      : 'bg-[var(--color-bg-header)] border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-sm text-white">Aula Prática Regular (1ª & 2ª Aula)</div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--color-primary)]/20 text-[var(--color-primary)] font-semibold">
                      Padrão
                    </span>
                  </div>
                  <div className="text-xs text-[#8CA0BD] mt-1">Estudo laboratorial em bancadas e peças anatômicas</div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-[#8CA0BD]">Atividades Avaliativas da Turma:</span>
                    {turmaAtividades.length === 0 && (
                      <button
                        type="button"
                        onClick={handleCriarAnatoHisto1a5}
                        className="text-xs text-[var(--color-primary)] font-bold hover:underline flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Criar Anato/Histo 1 a 5</span>
                      </button>
                    )}
                  </div>

                  {turmaAtividades.length === 0 ? (
                    <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 p-3 rounded-xl text-xs">
                      Nenhuma atividade cadastrada. Clique no botão acima para inserir automaticamente as 5 atividades de Anato/Histo.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                      {turmaAtividades.map(a => {
                        const isSel = subtipo === 'atividade_pratica' && atividadeId === a.id;
                        return (
                          <div
                            key={a.id}
                            onClick={() => {
                              setSubtipo('atividade_pratica');
                              setAtividadeId(a.id);
                            }}
                            className={`p-3 rounded-xl cursor-pointer border transition-all ${
                              isSel
                                ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold border-[var(--color-primary)]'
                                : 'bg-[var(--color-bg-header)] border-white/10 text-white hover:border-white/20'
                            }`}
                          >
                            <div className="text-xs truncate font-bold">{a.nome}</div>
                            <div className={`text-[10px] ${isSel ? 'text-[var(--color-bg-app)]/80' : 'text-[#8CA0BD]'}`}>{a.subtitulo || 'Avaliação'}</div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3 pt-2 bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#8CA0BD]">Tema / Roteiro da Aula Teórica *</label>
                  {titulosSalvos.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExcluirTitulos}
                      className="text-[10px] text-red-400 hover:underline flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Limpar Títulos ({titulosSalvos.length})</span>
                    </button>
                  )}
                </div>

                <div className="flex gap-2">
                  <select
                    value={tituloTeorica}
                    onChange={(e) => setTituloTeorica(e.target.value)}
                    className="flex-1 bg-[#152545] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                  >
                    <option value="">Selecione um tema salvo ou cadastre abaixo...</option>
                    {titulosSalvos.map((t, idx) => (
                      <option key={idx} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                {showNovoTitulo ? (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={novoTituloInput}
                      onChange={(e) => setNovoTituloInput(e.target.value)}
                      placeholder="Novo tema da aula..."
                      className="flex-1 bg-[#152545] border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                    />
                    <button
                      type="button"
                      onClick={handleAdicionarTituloSalvo}
                      className="px-4 py-2 bg-[var(--color-primary)] text-[var(--color-bg-app)] text-xs font-bold rounded-xl"
                    >
                      Salvar
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNovoTitulo(false)}
                      className="px-3 py-2 bg-white/5 text-white text-xs rounded-xl"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowNovoTitulo(true)}
                    className="text-xs text-[var(--color-primary)] font-bold hover:underline flex items-center gap-1 pt-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Cadastrar Novo Título</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 4. Laboratório (se prática) */}
          {categoria === 'pratica' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                4. Laboratório / Setor
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                <div
                  onClick={() => setLaboratorio('anatomia')}
                  className={`p-3 rounded-2xl cursor-pointer border text-center transition-all ${
                    laboratorio === 'anatomia' ? 'bg-amber-500/20 border-amber-500 text-white ring-1 ring-amber-500' : 'bg-[var(--color-bg-header)] border-white/5 text-[#8CA0BD]'
                  }`}
                >
                  <Heart className="w-5 h-5 mx-auto mb-1 text-amber-400" />
                  <div className="text-xs font-bold">Anatomia</div>
                </div>
                <div
                  onClick={() => setLaboratorio('histologia')}
                  className={`p-3 rounded-2xl cursor-pointer border text-center transition-all ${
                    laboratorio === 'histologia' ? 'bg-amber-500/20 border-amber-500 text-white ring-1 ring-amber-500' : 'bg-[var(--color-bg-header)] border-white/5 text-[#8CA0BD]'
                  }`}
                >
                  <Microscope className="w-5 h-5 mx-auto mb-1 text-amber-400" />
                  <div className="text-xs font-bold">Histologia</div>
                </div>
                <div
                  onClick={() => setLaboratorio('integrado')}
                  className={`p-3 rounded-2xl cursor-pointer border text-center transition-all ${
                    laboratorio === 'integrado' ? 'bg-amber-500/20 border-amber-500 text-white ring-1 ring-amber-500' : 'bg-[var(--color-bg-header)] border-white/5 text-[#8CA0BD]'
                  }`}
                >
                  <Layers className="w-5 h-5 mx-auto mb-1 text-amber-400" />
                  <div className="text-xs font-bold">Anato/Histo</div>
                </div>
              </div>
            </div>
          )}

          {/* 5. Disciplina */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
              5. Disciplina *
            </label>
            {disciplinas.length === 0 ? (
              <div className="text-xs text-red-400 bg-red-500/10 p-3 rounded-xl border border-red-500/20">
                Cadastre uma disciplina em Docentes &gt; Turmas para poder abrir chamadas.
              </div>
            ) : (
              <select
                value={disciplinaId}
                onChange={(e) => setDisciplinaId(e.target.value)}
                className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[var(--color-primary)]"
                required
              >
                {disciplinas.map(d => (
                  <option key={d.id} value={d.id}>{d.nome} {d.codigo ? `(${d.codigo})` : ''}</option>
                ))}
              </select>
            )}
          </div>

          {/* 6. Data, Horários e Intervalo */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-1.5">Data da Aula</label>
              <input
                type="date"
                value={dataAula}
                onChange={(e) => setDataAula(e.target.value)}
                className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-1.5">Início</label>
              <input
                type="time"
                value={horaInicio}
                onChange={(e) => setHoraInicio(e.target.value)}
                className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-1.5">Término</label>
              <input
                type="time"
                value={horaFim}
                onChange={(e) => setHoraFim(e.target.value)}
                className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-1.5">
              Intervalo de Rotação do QR Code
            </label>
            <select
              value={intervalo}
              onChange={(e) => setIntervalo(Number(e.target.value))}
              className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-4 py-3 text-sm text-white"
            >
              <option value={15}>15 segundos (Alta segurança)</option>
              <option value={30}>30 segundos</option>
              <option value={60}>60 segundos (Padrão)</option>
              <option value={120}>120 segundos (2 min)</option>
              <option value={300}>300 segundos (5 min)</option>
              <option value={600}>600 segundos (10 min)</option>
            </select>
          </div>
        </form>

        {/* Footer */}
        <div className="p-6 border-t border-white/10 bg-[var(--color-bg-header)] rounded-b-3xl shrink-0 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 px-4 rounded-xl bg-white/5 border border-white/10 text-white font-medium hover:bg-white/10 transition-colors text-sm"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="formAbrirAula"
            disabled={loading}
            className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold shadow-lg hover:opacity-95 transition-opacity text-sm flex items-center justify-center gap-2"
          >
            <Tv className="w-4 h-4" />
            {loading ? 'Iniciando...' : 'Iniciar Chamada e Abrir Telão'}
          </button>
        </div>
      </div>
    </div>
  );
};

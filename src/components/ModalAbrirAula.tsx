import React, { useState, useEffect, useMemo } from 'react';
import { Turma, Disciplina, Professor, Atividade, Vinculo, TemaAula, Chamada } from '../types/db';
import { dbOps } from '../data/repository';
import { Tv, X, Heart, Microscope, Layers, Plus, Trash2, CalendarDays, Clock, AlertCircle } from 'lucide-react';
import { CampoListaFlutuante } from './CampoListaFlutuante';

function dataHoje(): string {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

function horaAgora(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

interface ModalAbrirAulaProps {
  isOpen: boolean;
  onClose: () => void;
  turmas: Turma[];
  disciplinas: Disciplina[];
  professores: Professor[];
  atividades: Atividade[];
  vinculos: Vinculo[];
  temasAula: TemaAula[];
  currentProfessor: Professor | null;
  selectedTurmaId: string;
  chamadas: Chamada[];
  defaultCategoria?: 'teorica' | 'pratica';
  defaultSubtipo?: 'regular' | 'atividade_pratica';
  onContinuarChamada: (id: string) => void;
  onRecarregar: () => void;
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
    hora_inicio?: string | null;
    hora_fim?: string | null;
    observacoes?: string | null;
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
  vinculos,
  temasAula,
  currentProfessor,
  selectedTurmaId,
  chamadas,
  defaultCategoria,
  defaultSubtipo,
  onContinuarChamada,
  onRecarregar,
  onAbrirAula,
}) => {
  const [turmaId, setTurmaId] = useState(selectedTurmaId || (turmas[0]?.id ?? ''));
  const [professorId, setProfessorId] = useState(currentProfessor?.id ?? '');
  const [disciplinaId, setDisciplinaId] = useState(disciplinas[0]?.id ?? '');
  const [categoria, setCategoria] = useState<'teorica' | 'pratica'>(defaultCategoria || 'pratica');
  const [subtipo, setSubtipo] = useState<'regular' | 'atividade_pratica'>(defaultSubtipo || 'regular');
  const [atividadeId, setAtividadeId] = useState<string>('');
  const [laboratorio, setLaboratorio] = useState<'anatomia' | 'histologia' | 'integrado'>('anatomia');
  const [tituloTeorica, setTituloTeorica] = useState('');
  const [intervalo, setIntervalo] = useState<number>(60);
  const [tema, setTema] = useState('');
  const [dataAula, setDataAula] = useState(dataHoje());
  const [horaInicio, setHoraInicio] = useState(horaAgora());
  const [horaFim, setHoraFim] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [criandoAtividades, setCriandoAtividades] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMenuTema, setShowMenuTema] = useState(false);
  const [abertoDisciplina, setAbertoDisciplina] = useState(false);
  const [abertoTema, setAbertoTema] = useState(false);
  const [abertoProfessor, setAbertoProfessor] = useState(false);
  const [abertoTurma, setAbertoTurma] = useState(false);
  const [abertoIntervalo, setAbertoIntervalo] = useState(false);
  const [localDisciplinas, setLocalDisciplinas] = useState<Disciplina[]>(disciplinas);
  const [localTemas, setLocalTemas] = useState<TemaAula[]>(temasAula);

  // Initialize and keep in sync
  useEffect(() => { setLocalDisciplinas(disciplinas); }, [disciplinas]);
  useEffect(() => { setLocalTemas(temasAula); }, [temasAula]);

  // Reset ONLY on open
  useEffect(() => {
    if (isOpen) {
      setTurmaId(selectedTurmaId);
      setProfessorId(currentProfessor?.id ?? '');
      setDisciplinaId(disciplinas[0]?.id ?? '');
      setCategoria(defaultCategoria || 'pratica');
      setSubtipo(defaultSubtipo || 'regular');
      setTituloTeorica('');
      setTema('');
      setError(null);
    }
  }, [isOpen, selectedTurmaId, currentProfessor, disciplinas, defaultCategoria, defaultSubtipo]);

  const disciplinaOpcoes = useMemo(() => {
    const idsVinculados = new Set(vinculos.filter(v => v.turma_id === turmaId).map(v => v.disciplina_id));
    return (idsVinculados.size > 0
      ? localDisciplinas.filter(d => idsVinculados.has(d.id) || d.id === disciplinaId)
      : localDisciplinas
    ).slice().sort((a: Disciplina, b: Disciplina) => a.nome.localeCompare(b.nome));
  }, [localDisciplinas, turmaId, vinculos, disciplinaId]);

  const chamadaAbertaNestaTurma = useMemo(() => {
    return (chamadas || []).find(c => c.turma_id === turmaId && c.status === 'aberta');
  }, [chamadas, turmaId]);

  if (!isOpen) return null;

  const isAdmin = currentProfessor?.papel === 'admin';
  const turmaAtividades = atividades
    .filter(a => a.turma_id === turmaId)
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));

  // Disciplinas já filtradas no useMemo acima
  const disciplinaOpcoesFinal = disciplinaOpcoes;

  const disciplinaOpcoesFormatadas = disciplinaOpcoes.map(d => ({ id: d.id, texto: d.nome }));
  const temasFormatados = localTemas.map(t => ({ id: t.id, texto: t.titulo }));

  const cadastrarDisciplina = async (nome: string) => {
    try {
      setError(null);
      const nomeFormatado = nome.trim().replace(/\s+/g, ' ');
      if (!nomeFormatado) return;

      const existente = localDisciplinas.find(
        d => d.nome.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') ===
             nomeFormatado.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      );
      if (existente) {
        setDisciplinaId(existente.id);
        return;
      }

      const nova = await dbOps.criarDisciplina({ nome: nomeFormatado });
      if (nova?.id) {
        setLocalDisciplinas(prev => {
          if (prev.some(d => d.id === nova.id)) return prev;
          return [...prev, nova];
        });
        setDisciplinaId(nova.id);
        onRecarregar();
      }
    } catch (err: any) {
      setError(err.message || 'Erro ao cadastrar disciplina.');
      throw err;
    }
  };

  const excluirDisciplina = async (id: string) => {
    try {
      setError(null);
      await dbOps.excluirDisciplina(id);
      setLocalDisciplinas(prev => prev.filter(d => d.id !== id));
      if (id === disciplinaId) setDisciplinaId('');
      onRecarregar();
    } catch (err: any) {
      setError(err.message || 'Erro ao excluir disciplina.');
      throw err;
    }
  };

  const salvarTema = async (titulo: string) => {
    try {
      const novo = await dbOps.criarTema(titulo, currentProfessor?.id);
      if (novo?.id) {
        setLocalTemas(prev => [...prev, novo]);
        onRecarregar();
      }
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  };

  const excluirTema = async (id: string) => {
    try {
      await dbOps.excluirTema(id);
      setLocalTemas(prev => prev.filter(t => t.id !== id));
      onRecarregar();
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  };

  const limparTemas = async () => {
    try {
      await dbOps.limparTemas();
      setLocalTemas([]);
      onRecarregar();
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  };
  const temaAtual = (categoria === 'teorica' ? tituloTeorica : tema).trim();
  const handleDisciplinaChange = (nome: string) => {
    if (!nome) {
      setDisciplinaId('');
      return;
    }
    const disc = localDisciplinas.find(d => d.nome === nome);
    if (disc) setDisciplinaId(disc.id);
  };
  
  const handleTemaChange = (texto: string) => {
    if (categoria === 'teorica') setTituloTeorica(texto);
    else setTema(texto);
  };

  const criarAtividadesPadrao = async () => {
    if (!turmaId || !disciplinaId) return setError('Escolha a turma e a disciplina antes.');
    try {
      setCriandoAtividades(true);
      setError(null);
      await dbOps.criarAtividadesPadrao(turmaId, disciplinaId, turmaAtividades.map(a => a.nome));
    } catch (err: any) {
      setError(err.message || 'Erro ao criar as atividades.');
    } finally {
      setCriandoAtividades(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turmaId || !professorId || !disciplinaId) {
      setError(disciplinaOpcoes.length === 0 ? 'Cadastre uma disciplina em Docentes > Turmas antes de abrir a chamada.' : 'Preencha todos os campos obrigatórios (*).');
      return;
    }
    if (!dataAula) {
      setError('Informe a data da aula.');
      return;
    }
    if (categoria === 'teorica' && !tituloTeorica.trim()) {
      setError('O título ou tema da aula teórica é obrigatório.');
      return;
    }
    if (categoria === 'pratica' && subtipo === 'atividade_pratica' && !atividadeId) {
      setError('Selecione uma atividade prática ou cadastre em Ajustes.');
      return;
    }
    if (chamadaAbertaNestaTurma) {
      setError(`Esta turma já possui a chamada "${chamadaAbertaNestaTurma.titulo || 'Aula'}" aberta no momento. Encerre-a antes de iniciar uma nova aula.`);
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
        titulo:
          categoria === 'teorica'
            ? tituloTeorica.trim()
            : tema.trim() || (subtipo === 'regular' ? 'Aula Prática Regular' : undefined),
        data_aula: dataAula,
        hora_inicio: horaInicio || null,
        hora_fim: horaFim || null,
        observacoes: observacoes.trim() || null,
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
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl text-[#E6EDF7]">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center">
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
        <form onSubmit={handleSubmit} id="formAbrirAula" className="p-6 space-y-6 overflow-y-auto flex-1">
          {chamadaAbertaNestaTurma && (
            <div className="bg-red-500/25 border-2 border-red-500 p-4 rounded-2xl space-y-3 animate-pulse shadow-2xl">
              <div className="flex items-center gap-2 text-red-300 font-black text-xs uppercase tracking-wider">
                <AlertCircle className="w-5 h-5 shrink-0 text-red-400" />
                <span>Atenção: Aula já aberta nesta turma</span>
              </div>
              <p className="text-xs text-white leading-relaxed font-semibold">
                A turma selecionada possui a chamada ativa <b>"{chamadaAbertaNestaTurma.titulo || 'Aula'}"</b>. Cada turma só pode ter uma chamada aberta por vez.
              </p>
              <div className="flex items-center gap-2 pt-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    onContinuarChamada(chamadaAbertaNestaTurma.id);
                    onClose();
                  }}
                  className="py-2.5 px-4 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md hover:bg-emerald-400 transition-colors"
                >
                  <Tv className="w-4 h-4" /> Aceder / Projetar no Telão
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3.5 rounded-xl text-xs">
              {error}
            </div>
          )}

          {/* 1. Professor */}
          <div>
            <CampoListaFlutuante
              label="1. Professor / Docente Responsável *"
              valor={professores.find(p => p.id === professorId)?.nome || ''}
              onChange={(nome) => {
                const p = professores.find(pr => pr.nome === nome);
                if (p) setProfessorId(p.id);
              }}
              opcoes={professores.map(p => ({ id: p.id, texto: p.nome }))}
              aberto={abertoProfessor}
              onAbrirChange={(a) => { setAbertoProfessor(a); if(a) { setAbertoDisciplina(false); setAbertoTema(false); setAbertoTurma(false); setAbertoIntervalo(false); }}}
              placeholder="Selecione o professor..."
            />
          </div>

          {/* 2. Turma */}
          <div>
            <CampoListaFlutuante
              label="2. Turma de Medicina BMF4 *"
              valor={turmas.find(t => t.id === turmaId)?.nome || ''}
              onChange={(nome) => {
                const t = turmas.find(tr => tr.nome === nome.split(' - ')[0]);
                if (t) setTurmaId(t.id);
              }}
              opcoes={turmas.sort((a, b) => a.nome.localeCompare(b.nome)).map(t => ({ id: t.id, texto: `${t.nome} - ${t.semestre}` }))}
              aberto={abertoTurma}
              onAbrirChange={(a) => { setAbertoTurma(a); if(a) { setAbertoDisciplina(false); setAbertoTema(false); setAbertoProfessor(false); setAbertoIntervalo(false); }}}
              placeholder="Selecione a turma..."
            />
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
                    ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] border-[var(--color-primary)] shadow-lg shadow-[var(--color-primary)]/20'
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
                    ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] border-[var(--color-primary)] shadow-lg shadow-[var(--color-primary)]/20'
                    : 'bg-[var(--color-bg-header)] border-white/10 text-[#8CA0BD] hover:text-white'
                }`}
              >
                Aulas Práticas & Lab
              </button>
            </div>

            {categoria === 'teorica' ? (
              <div className="space-y-4 bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5">
                <CampoListaFlutuante
                  label="Disciplina"
                  valor={localDisciplinas.find(d => d.id === disciplinaId)?.nome || ''}
                  onChange={handleDisciplinaChange}
                  opcoes={disciplinaOpcoesFormatadas}
                  onCadastrar={cadastrarDisciplina}
                  onExcluir={excluirDisciplina}
                  obrigatorio
                  placeholder="Selecione ou digite para cadastrar..."
                  aberto={abertoDisciplina}
                  onAbrirChange={(a) => { setAbertoDisciplina(a); if (a) setAbertoTema(false); }}
                />
              </div>
            ) : (
              <div className="space-y-4">
                {/* Aula Pratica Regular Card */}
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
                    <div className="font-bold text-sm text-white">Aula Prática Regular</div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--color-primary)]/20 text-[var(--color-primary)] font-semibold">
                      1ª & 2ª Aula
                    </span>
                  </div>
                  <div className="text-xs text-[#8CA0BD] mt-1">Dissecação e estudo de peças anatômicas em bancadas</div>
                </div>

                {/* Atividades Práticas 2-col Grid */}
                <div>
                  <div className="text-xs font-medium text-[#8CA0BD] mb-2">Ou selecione uma Atividade Prática Avaliativa:</div>
                  {turmaAtividades.length === 0 ? (
                    <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 p-3 rounded-xl text-xs">
                      Nenhuma atividade cadastrada para esta turma.
                      <button
                        type="button"
                        onClick={criarAtividadesPadrao}
                        disabled={criandoAtividades}
                        className="mt-2 w-full py-2 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 font-bold disabled:opacity-50"
                      >
                        {criandoAtividades ? 'Criando...' : 'Criar Anato/Histo 1 a 5 para esta turma'}
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5 max-h-48 overflow-y-auto pr-1">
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
                            <div className="text-xs truncate">{a.nome}</div>
                            <div className={`text-[10px] ${isSel ? 'text-[var(--color-bg-app)]/80' : 'text-[#8CA0BD]'}`}>{a.subtitulo}</div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5">
                  <CampoListaFlutuante
                    label="Disciplina da Prática"
                    valor={localDisciplinas.find(d => d.id === disciplinaId)?.nome || ''}
                    onChange={handleDisciplinaChange}
                    opcoes={disciplinaOpcoesFormatadas}
                    onCadastrar={cadastrarDisciplina}
                    onExcluir={excluirDisciplina}
                    obrigatorio
                    placeholder="Selecione ou digite para cadastrar..."
                    aberto={abertoDisciplina}
                    onAbrirChange={(a) => { setAbertoDisciplina(a); if (a) setAbertoTema(false); }}
                  />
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
                    laboratorio === 'anatomia' ? 'bg-amber-500/20 border-amber-500 text-white ring-1 ring-amber-500' : 'bg-[var(--color-bg-header)] border-white/5 text-[#8CA0BD]'
                  }`}
                >
                  <Heart className="w-5 h-5 mx-auto mb-1 text-amber-400" />
                  <div className="text-xs font-bold">Lab. Anatomia</div>
                  <div className="text-[10px] opacity-75">Bancadas & peças</div>
                </div>
                <div
                  onClick={() => setLaboratorio('histologia')}
                  className={`p-3 rounded-2xl cursor-pointer border text-center transition-all ${
                    laboratorio === 'histologia' ? 'bg-amber-500/20 border-amber-500 text-white ring-1 ring-amber-500' : 'bg-[var(--color-bg-header)] border-white/5 text-[#8CA0BD]'
                  }`}
                >
                  <Microscope className="w-5 h-5 mx-auto mb-1 text-amber-400" />
                  <div className="text-xs font-bold">Lab. Histologia</div>
                  <div className="text-[10px] opacity-75">Microscópios & lâminas</div>
                </div>
                <div
                  onClick={() => setLaboratorio('integrado')}
                  className={`p-3 rounded-2xl cursor-pointer border text-center transition-all ${
                    laboratorio === 'integrado' ? 'bg-amber-500/20 border-amber-500 text-white ring-1 ring-amber-500' : 'bg-[var(--color-bg-header)] border-white/5 text-[#8CA0BD]'
                  }`}
                >
                  <Layers className="w-5 h-5 mx-auto mb-1 text-amber-400" />
                  <div className="text-xs font-bold">Anato / Histo</div>
                  <div className="text-[10px] opacity-75">Integrado nos 2 labs</div>
                </div>
              </div>
            </div>
          )}

          {/* Data e horário */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-2">
                <CalendarDays className="w-3.5 h-3.5" /> Data da Aula
              </label>
              <input type="date" value={dataAula} onChange={(e) => setDataAula(e.target.value)} required
                className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-3 text-sm text-white focus:outline-none focus:border-[var(--color-primary)]" />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-2">
                <Clock className="w-3.5 h-3.5" /> Início
              </label>
              <input type="time" value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)}
                className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-3 text-sm text-white focus:outline-none focus:border-[var(--color-primary)]" />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-2">
                <Clock className="w-3.5 h-3.5" /> Término
              </label>
              <input type="time" value={horaFim} onChange={(e) => setHoraFim(e.target.value)}
                className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-3 text-sm text-white focus:outline-none focus:border-[var(--color-primary)]" />
            </div>
          </div>

          {/* Tema / Roteiro */}
          <div>
            <CampoListaFlutuante
              label={`Tema / Roteiro da Aula ${categoria === 'teorica' ? '*' : '(opcional)'}`}
              valor={temaAtual}
              onChange={handleTemaChange}
              opcoes={temasFormatados}
              onCadastrar={salvarTema}
              onExcluir={excluirTema}
              onLimparTodos={limparTemas}
              permitirTextoLivre
              placeholder="Ex: Anatomia Topográfica & Dissecação"
              aberto={abertoTema}
              onAbrirChange={(a) => { setAbertoTema(a); if (a) setAbertoDisciplina(false); }}
            />
          </div>

          {/* Observações */}
          <div>
            <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-2">
              Observações / Biossegurança (opcional)
            </label>
            <textarea
              rows={2}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Orientações de biossegurança, materiais ou avisos para a aula"
              className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          {/* QR Interval */}
          <div>
            <CampoListaFlutuante
              label="Intervalo de Rotação do QR Code Dinâmico"
              valor={`${intervalo} segundos`}
              onChange={(texto) => {
                const val = parseInt(texto.split(' ')[0]);
                if (!isNaN(val)) setIntervalo(val);
              }}
              opcoes={[
                { id: '12', texto: '12 segundos' },
                { id: '15', texto: '15 segundos' },
                { id: '30', texto: '30 segundos' },
                { id: '60', texto: '60 segundos' },
                { id: '120', texto: '120 segundos' },
                { id: '300', texto: '300 segundos' },
                { id: '600', texto: '600 segundos' },
              ]}
              aberto={abertoIntervalo}
              onAbrirChange={(a) => { setAbertoIntervalo(a); if(a) { setAbertoDisciplina(false); setAbertoTema(false); setAbertoProfessor(false); setAbertoTurma(false); }}}
              placeholder="Selecione o intervalo..."
            />
          </div>
        </form>

        {/* Footer fixed */}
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
            {loading ? 'Abrindo...' : 'Iniciar Chamada e Abrir Telão'}
          </button>
        </div>
      </div>
    </div>
  );
};

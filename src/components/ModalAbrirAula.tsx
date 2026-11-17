import React, { useState, useEffect, useMemo } from 'react';
import { Turma, Disciplina, Professor, Atividade, Vinculo, TemaAula, Chamada } from '../types/db';
import { dbOps } from '../data/repository';
import { Tv, X, Heart, Microscope, Layers, Plus, Trash2, CalendarDays, Clock, AlertCircle, CheckCircle, Mail } from 'lucide-react';
import { CampoListaFlutuante } from './CampoListaFlutuante';
import { EmailShareModal } from './EmailShareModal';
import { playDeleteSound, playDenialSound, playPositiveSound } from '../lib/sound';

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
  }) => Promise<Chamada | void>;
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
  const [formato, setFormato] = useState<'1a_2a' | 'integral'>('1a_2a');
  const [tipoAula, setTipoAula] = useState<'teorica' | 'pratica' | 'atividade'>('teorica');
  const [laboratorio, setLaboratorio] = useState<'anatomia' | 'histologia' | null>(null);
  const [atividadeId, setAtividadeId] = useState<string>('');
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

  const [chamadaRecemAberta, setChamadaRecemAberta] = useState<Chamada | null>(null);
  const [showEmailModal, setShowEmailModal] = useState(false);

  const [abertoDisciplina, setAbertoDisciplina] = useState(false);
  const [abertoTema, setAbertoTema] = useState(false);
  const [abertoProfessor, setAbertoProfessor] = useState(false);
  const [abertoTurma, setAbertoTurma] = useState(false);
  const [abertoIntervalo, setAbertoIntervalo] = useState(false);
  const [abertoAtividade, setAbertoAtividade] = useState(false);
  const [localDisciplinas, setLocalDisciplinas] = useState<Disciplina[]>(disciplinas);
  const [localTemas, setLocalTemas] = useState<TemaAula[]>(temasAula);

  useEffect(() => { setLocalDisciplinas(disciplinas); }, [disciplinas]);
  useEffect(() => { setLocalTemas(temasAula); }, [temasAula]);

  useEffect(() => {
    if (isOpen) {
      setTurmaId(selectedTurmaId);
      setProfessorId(currentProfessor?.id ?? '');
      setDisciplinaId(disciplinas[0]?.id ?? '');
      setFormato('1a_2a');
      setTipoAula('teorica');
      setLaboratorio(null);
      setTituloTeorica('');
      setTema('');
      setDataAula(dataHoje());
      setHoraInicio(horaAgora());
      setHoraFim('');
      setIntervalo(60);
      setError(null);
      setChamadaRecemAberta(null);
    }
  }, [isOpen, selectedTurmaId, currentProfessor, disciplinas]);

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

  const turmaAtividades = atividades
    .filter(a => a.turma_id === turmaId)
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));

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
        setLocalDisciplinas(prev => [...prev, nova]);
        setDisciplinaId(nova.id);
        playPositiveSound();
        onRecarregar();
      }
    } catch (err: any) {
      playDenialSound();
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
      playDeleteSound();
      onRecarregar();
    } catch (err: any) {
      playDenialSound();
      setError(err.message || 'Erro ao excluir disciplina.');
      throw err;
    }
  };

  const salvarTema = async (titulo: string) => {
    try {
      const novo = await dbOps.criarTema(titulo, currentProfessor?.id);
      if (novo?.id) {
        setLocalTemas(prev => [...prev, novo]);
        playPositiveSound();
        onRecarregar();
      }
    } catch (err: any) {
      playDenialSound();
      setError(err.message);
      throw err;
    }
  };

  const excluirTema = async (id: string) => {
    try {
      await dbOps.excluirTema(id);
      setLocalTemas(prev => prev.filter(t => t.id !== id));
      playDeleteSound();
      onRecarregar();
    } catch (err: any) {
      playDenialSound();
      setError(err.message);
      throw err;
    }
  };

  const limparTemas = async () => {
    try {
      await dbOps.limparTemas();
      setLocalTemas([]);
      playDeleteSound();
      onRecarregar();
    } catch (err: any) {
      playDenialSound();
      setError(err.message);
      throw err;
    }
  };

  const temaAtual = (tipoAula === 'atividade' || tipoAula === 'pratica' ? tema : tituloTeorica).trim();
  const handleDisciplinaChange = (nome: string) => {
    if (!nome) {
      setDisciplinaId('');
      return;
    }
    const disc = localDisciplinas.find(d => d.nome === nome);
    if (disc) setDisciplinaId(disc.id);
  };
  
  const handleTemaChange = (texto: string) => {
    if (tipoAula === 'teorica') {
      setTituloTeorica(texto);
    } else {
      setTema(texto);
    }
  };

  const criarAtividadesPadrao = async () => {
    if (!turmaId || !disciplinaId) {
      playDenialSound();
      return setError('Escolha a turma e a disciplina antes.');
    }
    try {
      setCriandoAtividades(true);
      setError(null);
      await dbOps.criarAtividadesPadrao(turmaId, disciplinaId, turmaAtividades.map(a => a.nome));
      playPositiveSound();
    } catch (err: any) {
      playDenialSound();
      setError(err.message || 'Erro ao criar as atividades.');
    } finally {
      setCriandoAtividades(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turmaId || !professorId || !disciplinaId) {
      playDenialSound();
      setError(disciplinaOpcoes.length === 0 ? 'Cadastre uma disciplina em Docentes > Turmas antes de abrir a chamada.' : 'Preencha todos os campos obrigatórios (*).');
      return;
    }
    if (!dataAula) {
      playDenialSound();
      setError('Informe a data da aula.');
      return;
    }
    if ((tipoAula === 'teorica' || tipoAula === 'pratica') && !temaAtual) {
      playDenialSound();
      setError('O título ou tema da aula é obrigatório.');
      return;
    }
    if (tipoAula === 'atividade' && !atividadeId) {
      playDenialSound();
      setError('Selecione uma atividade ou cadastre em Ajustes.');
      return;
    }
    if (chamadaAbertaNestaTurma) {
      playDenialSound();
      setError(`Esta turma já possui a chamada "${chamadaAbertaNestaTurma.titulo || 'Aula'}" aberta no momento. Encerre-a antes de iniciar uma nova aula.`);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const payload = {
        turma_id: turmaId,
        disciplina_id: disciplinaId,
        professor_id: professorId,
        categoria: tipoAula === 'teorica' ? 'teorica' : 'pratica',
        // @ts-ignore
        tipo_aula: tipoAula,
        // @ts-ignore
        formato: formato,
        // @ts-ignore
        laboratorio: laboratorio,
        atividade_id: tipoAula === 'atividade' ? atividadeId : undefined,
        titulo: temaAtual || 'Aula',
        data_aula: dataAula,
        hora_inicio: horaInicio || horaAgora(),
        hora_fim: horaFim || null,
        observacoes: observacoes.trim() || null,
        qr_intervalo_seg: intervalo,
      };
      const res = await onAbrirAula(payload as any);
      if (res && (res as Chamada).id) {
        setChamadaRecemAberta(res as Chamada);
      } else {
        onClose();
      }
    } catch (err: any) {
      console.error('Erro ao abrir aula:', err);
      playDenialSound();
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

        {chamadaRecemAberta ? (
          <div className="p-8 text-center space-y-6 my-auto">
            <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-bold text-white">Chamada aberta com sucesso!</h3>
              <p className="text-sm text-[#8CA0BD]">Chamada aberta. Enviar o link por e-mail?</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <button
                onClick={() => setShowEmailModal(true)}
                className="py-3 px-6 rounded-xl bg-[#00BFA6] text-[#02081a] font-bold text-sm flex items-center justify-center gap-2 shadow-lg hover:opacity-95"
              >
                <Mail className="w-4 h-4" />
                <span>Enviar por E-mail</span>
              </button>
              <button
                onClick={onClose}
                className="py-3 px-6 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm"
              >
                Ir para o Telão
              </button>
            </div>

            {showEmailModal && chamadaRecemAberta && (
              <EmailShareModal
                isOpen={showEmailModal}
                onClose={() => {
                  setShowEmailModal(false);
                  onClose();
                }}
                chamada={chamadaRecemAberta}
                turmaNome={turmas.find(t => t.id === chamadaRecemAberta.turma_id)?.nome}
                disciplinaNome={disciplinas.find(d => d.id === chamadaRecemAberta.disciplina_id)?.nome}
                periodo="1a"
                currentEmail={currentProfessor?.email}
              />
            )}
          </div>
        ) : (
          <>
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

              {/* 3. Tipo de Aula */}
              <div>
                <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-2">
                  3. Tipo de Aula *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
                  <button type="button" onClick={() => { setTipoAula('teorica'); setFormato('1a_2a'); }} className={`py-2 px-3 rounded-lg text-xs font-bold ${tipoAula === 'teorica' ? 'bg-[var(--color-primary)] text-white' : 'bg-[var(--color-bg-header)] text-[#8CA0BD]'}`}>Aula Teórica</button>
                  <button type="button" onClick={() => { setTipoAula('pratica'); setFormato('1a_2a'); }} className={`py-2 px-3 rounded-lg text-xs font-bold ${tipoAula === 'pratica' ? 'bg-[var(--color-primary)] text-white' : 'bg-[var(--color-bg-header)] text-[#8CA0BD]'}`}>Aula Prática</button>
                  <button type="button" onClick={() => { setTipoAula('atividade'); setFormato('integral'); }} className={`py-2 px-3 rounded-lg text-xs font-bold ${tipoAula === 'atividade' ? 'bg-[var(--color-primary)] text-white' : 'bg-[var(--color-bg-header)] text-[#8CA0BD]'}`}>Atividade</button>
                </div>

                {(tipoAula === 'teorica' || tipoAula === 'pratica') && (
                  <div className="space-y-4 bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5">
                    <label className="text-xs font-semibold text-[#8CA0BD]">Formato</label>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setFormato('1a_2a')} className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold ${formato === '1a_2a' ? 'bg-emerald-600 text-white' : 'bg-white/5 text-[#8CA0BD]'}`}>1ª e 2ª Aula</button>
                      <button type="button" onClick={() => setFormato('integral')} className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold ${formato === 'integral' ? 'bg-emerald-600 text-white' : 'bg-white/5 text-[#8CA0BD]'}`}>Integral</button>
                    </div>
                    
                    <label className="text-xs font-semibold text-[#8CA0BD]">Laboratório (Opcional)</label>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setLaboratorio('anatomia')} className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold ${laboratorio === 'anatomia' ? 'bg-amber-600 text-white' : 'bg-white/5 text-[#8CA0BD]'}`}>Anatomia</button>
                      <button type="button" onClick={() => setLaboratorio('histologia')} className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold ${laboratorio === 'histologia' ? 'bg-amber-600 text-white' : 'bg-white/5 text-[#8CA0BD]'}`}>Histologia</button>
                      <button type="button" onClick={() => setLaboratorio(null)} className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold ${laboratorio === null ? 'bg-gray-600 text-white' : 'bg-white/5 text-[#8CA0BD]'}`}>Nenhum</button>
                    </div>

                    <CampoListaFlutuante
                      label="Disciplina"
                      valor={localDisciplinas.find(d => d.id === disciplinaId)?.nome || ''}
                      onChange={handleDisciplinaChange}
                      opcoes={disciplinaOpcoesFormatadas}
                      onCadastrar={cadastrarDisciplina}
                      onExcluir={excluirDisciplina}
                      obrigatorio
                      placeholder="Selecione..."
                      aberto={abertoDisciplina}
                      onAbrirChange={(a) => { setAbertoDisciplina(a); if (a) setAbertoTema(false); }}
                    />
                  </div>
                )}
                {tipoAula === 'atividade' && (
                  <div className="space-y-4 bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5">
                    <CampoListaFlutuante
                      label="Disciplina"
                      valor={localDisciplinas.find(d => d.id === disciplinaId)?.nome || ''}
                      onChange={handleDisciplinaChange}
                      opcoes={disciplinaOpcoesFormatadas}
                      onCadastrar={cadastrarDisciplina}
                      onExcluir={excluirDisciplina}
                      obrigatorio
                      placeholder="Selecione..."
                      aberto={abertoDisciplina}
                      onAbrirChange={(a) => { setAbertoDisciplina(a); if (a) setAbertoTema(false); }}
                    />
                      {turmaAtividades.length === 0 ? (
                        <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 p-3 rounded-xl text-xs">
                          Nenhuma atividade cadastrada.
                          <button type="button" onClick={criarAtividadesPadrao} className="mt-2 w-full py-2 rounded-lg bg-amber-500/20 text-amber-200 text-xs font-bold">Criar Padrão</button>
                        </div>
                      ) : (
                        <CampoListaFlutuante
                          label="Atividade"
                          valor={turmaAtividades.find(a => a.id === atividadeId)?.nome || ''}
                          onChange={(nome) => {
                            const a = turmaAtividades.find(at => at.nome === nome);
                            if (a) setAtividadeId(a.id);
                          }}
                          opcoes={turmaAtividades.map(a => ({ id: a.id, texto: a.nome }))}
                          placeholder="Selecione a atividade..."
                          aberto={abertoAtividade}
                          onAbrirChange={(a) => { setAbertoAtividade(a); if (a) { setAbertoDisciplina(false); setAbertoTema(false); setAbertoProfessor(false); setAbertoTurma(false); setAbertoIntervalo(false); }}}
                        />
                      )}
                  </div>
                )}
              </div>

              {/* 4. Laboratorio (Only if aula) */}
              {(tipoAula === 'teorica' || tipoAula === 'pratica') && (
                <div>
                  <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-2">
                    4. Local do Laboratório (Opcional)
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
                    </div>
                    <div
                      onClick={() => setLaboratorio('histologia')}
                      className={`p-3 rounded-2xl cursor-pointer border text-center transition-all ${
                        laboratorio === 'histologia' ? 'bg-amber-500/20 border-amber-500 text-white ring-1 ring-amber-500' : 'bg-[var(--color-bg-header)] border-white/5 text-[#8CA0BD]'
                      }`}
                    >
                      <Microscope className="w-5 h-5 mx-auto mb-1 text-amber-400" />
                      <div className="text-xs font-bold">Lab. Histologia</div>
                    </div>
                    <div
                      onClick={() => setLaboratorio(null)}
                      className={`p-3 rounded-2xl cursor-pointer border text-center transition-all ${
                        laboratorio === null ? 'bg-gray-600/20 border-gray-500 text-white ring-1 ring-gray-500' : 'bg-[var(--color-bg-header)] border-white/5 text-[#8CA0BD]'
                      }`}
                    >
                      <Layers className="w-5 h-5 mx-auto mb-1 text-gray-400" />
                      <div className="text-xs font-bold">Nenhum</div>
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
                  <div className="flex items-center justify-between mb-2">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                      <Clock className="w-3.5 h-3.5 text-[var(--color-primary)]" /> Início
                    </label>
                    <button
                      type="button"
                      onClick={() => setHoraInicio(horaAgora())}
                      className="text-[10px] text-[var(--color-primary)] hover:underline font-bold"
                      title="Atualizar para o horário atual"
                    >
                      ↻ Agora
                    </button>
                  </div>
                  <input type="time" value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)}
                    className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-3 text-sm text-white focus:outline-none focus:border-[var(--color-primary)] font-mono" />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-2">
                    <Clock className="w-3.5 h-3.5" /> Término
                  </label>
                  <input type="time" value={horaFim} onChange={(e) => setHoraFim(e.target.value)}
                    className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3 py-3 text-sm text-white focus:outline-none focus:border-[var(--color-primary)] font-mono" />
                </div>
              </div>

              {/* Tema / Roteiro */}
              <div>
                <CampoListaFlutuante
                  label={`Tema / Roteiro da Aula ${tipoAula !== 'atividade' ? '*' : '(opcional)'}`}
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
                  label="Intervalo de Rotação do QR Code Dinâmico (Recomendado: 60s ou 120s)"
                  valor={`${intervalo} segundos`}
                  onChange={(texto) => {
                    const val = parseInt(texto.split(' ')[0]);
                    if (!isNaN(val)) setIntervalo(val);
                  }}
                  opcoes={[
                    { id: '60', texto: '60 segundos (Padrão recomendado)' },
                    { id: '90', texto: '90 segundos (Estável para leitura)' },
                    { id: '120', texto: '120 segundos (Ideal para salas grandes / TV)' },
                    { id: '180', texto: '180 segundos (3 minutos)' },
                    { id: '300', texto: '300 segundos (5 minutos)' },
                    { id: '30', texto: '30 segundos (Rápido)' },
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
          </>
        )}
      </div>
    </div>
  );
};

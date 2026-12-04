import React, { useState, useEffect, useRef } from 'react';
import { Turma, Disciplina, Professor, Chamada, Aluno, Presenca, Atividade, Atestado } from '../types/db';
import { dbOps } from '../data/repository';
import { CheckSquare, Lock, Tv, QrCode, Camera, Check, X, AlertCircle, RefreshCw, Play, Search, Mail, ShieldAlert, Edit3, CheckCheck, RotateCcw } from 'lucide-react';
import { QrDinamicoPanel } from '../components/QrDinamicoPanel';
import { LerRaPanel } from '../components/LerRaPanel';
import { AlertasPresenca } from '../components/AlertasPresenca';
import { ControleChamada } from '../components/ControleChamada';
import { useConfirm } from '../components/ConfirmProvider';
import { useToast } from '../components/ToastProvider';
import { EmailShareModal } from '../components/EmailShareModal';
import { ObservacoesBiossegurancaField } from '../components/ObservacoesBiossegurancaField';
import { formatarLaboratorioLabel, isBiossegurancaRequerida } from '../lib/biosseguranca';
import { playCloseCallSound, playDeleteSound, playDenialSound, playOpenCallSound, playPositiveSound } from '../lib/sound';

interface ChamadaPageProps {
  turmas: Turma[];
  selectedTurmaId: string;
  disciplinas: Disciplina[];
  professores: Professor[];
  atividades: Atividade[];
  alunos: Aluno[];
  turmaAlunos: { turma_id: string; aluno_id: string }[];
  presencas: Presenca[];
  atestados: Atestado[];
  chamadas: Chamada[];
  currentProfessor: Professor | null;
  onOpenModalNovaAula: () => void;
  onNavigateToTelao: (chamadaId: string) => void;
  soundEnabled: boolean;
  onPresencasChange?: () => void | Promise<void>;
}

export const ChamadaPage: React.FC<ChamadaPageProps> = ({
  turmas,
  selectedTurmaId,
  disciplinas,
  professores,
  alunos,
  turmaAlunos,
  presencas,
  atestados,
  chamadas,
  currentProfessor,
  onOpenModalNovaAula,
  onNavigateToTelao,
  soundEnabled,
  onPresencasChange,
}) => {
  const { confirmar } = useConfirm();
  const { toast } = useToast();
  const [periodo, setPeriodo] = useState<'1a' | '2a' | 'integral'>('1a');
  const [searchQuery, setSearchQuery] = useState('');
  const [showRaScanner, setShowRaScanner] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [permitirCorrecao, setPermitirCorrecao] = useState(false);
  const [salvandoTodos, setSalvandoTodos] = useState(false);
  const [offlinePendingCount, setOfflinePendingCount] = useState(0);
  const [showObsModal, setShowObsModal] = useState(false);
  const [obsDraft, setObsDraft] = useState('');
  const [salvandoObs, setSalvandoObs] = useState(false);
  const [localObsOverride, setLocalObsOverride] = useState<{ chamadaId: string; value: string | null } | null>(null);

  useEffect(() => {
    const updateQueueCount = () => {
      try {
        const queue = JSON.parse(localStorage.getItem('bmf4_offline_queue') || '[]');
        setOfflinePendingCount(queue.flat().length);
      } catch (e) {
        setOfflinePendingCount(0);
      }
    };
    updateQueueCount();

    const syncOfflineQueue = async () => {
      if (!navigator.onLine) return;
      try {
        const queue = JSON.parse(localStorage.getItem('bmf4_offline_queue') || '[]');
        if (queue.length === 0) return;

        const allItems = queue.flat();
        if (allItems.length > 0) {
          await dbOps.upsertPresencasBatch(allItems);
          localStorage.removeItem('bmf4_offline_queue');
          setOfflinePendingCount(0);
          playPositiveSound();
          setActionError(null);
          await onPresencasChange?.();
        }
      } catch (err) {
        console.warn('Erro ao sincronizar fila offline:', err);
      }
    };

    window.addEventListener('online', syncOfflineQueue);
    const interval = setInterval(syncOfflineQueue, 10000);
    return () => {
      window.removeEventListener('online', syncOfflineQueue);
      clearInterval(interval);
    };
  }, [onPresencasChange]);

  const queueOfflineBatch = (items: any[]) => {
    try {
      const queue = JSON.parse(localStorage.getItem('bmf4_offline_queue') || '[]');
      queue.push(items);
      localStorage.setItem('bmf4_offline_queue', JSON.stringify(queue));
      setOfflinePendingCount(queue.flat().length);
    } catch (e) {
      console.error('Erro ao salvar na fila offline:', e);
    }
  };

  // Chamada em foco: a aberta mais recente da turma; sem aberta, a mais recente encerrada
  const turmaChamadas = chamadas
    .filter(c => c.turma_id === selectedTurmaId)
    .sort((x, y) => (y.created_at || '').localeCompare(x.created_at || ''));
  const chamadaAberta = turmaChamadas.find(c => c.status === 'aberta') || turmaChamadas[0];

  const activeChamada = chamadaAberta;
  const isAberta = activeChamada?.status === 'aberta';

  useEffect(() => {
    setPermitirCorrecao(false);
    if (localObsOverride && activeChamada && localObsOverride.chamadaId !== activeChamada.id) {
      setLocalObsOverride(null);
    }
    if (activeChamada) {
      if (activeChamada.formato === 'integral' || activeChamada.tipo_aula === 'atividade') {
        setPeriodo('integral');
      } else if (activeChamada.etapa === 'p2_aberta') {
        setPeriodo('2a');
      } else if (activeChamada.etapa === 'p1_aberta') {
        setPeriodo('1a');
      }
    }
  }, [activeChamada?.id, activeChamada?.formato, activeChamada?.tipo_aula, activeChamada?.etapa]);

  const activeObservacoes =
    localObsOverride && activeChamada && localObsOverride.chamadaId === activeChamada.id
      ? localObsOverride.value
      : (activeChamada?.observacoes || null);

  // Turma alunos mapping
  const alunoIdsInTurma = new Set(turmaAlunos.filter(ta => ta.turma_id === selectedTurmaId).map(ta => ta.aluno_id));
  const turmaAlunosList = alunos
    .filter(a => alunoIdsInTurma.has(a.id))
    .sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));

  const filteredAlunos = turmaAlunosList.filter(a =>
    (a.nome || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (a.ra || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const disciplinaObj = disciplinas.find(d => d.id === activeChamada?.disciplina_id);
  const docenteObj = professores.find(p => p.id === activeChamada?.professor_id);

  const turmaChamadasEncerradas = chamadas
    .filter(c => c.turma_id === selectedTurmaId && c.status === 'encerrada')
    .sort((a, b) => (b.data_aula || '').localeCompare(a.data_aula || ''));
  const ultimaAula = turmaChamadasEncerradas[0];

  let ultimaAulaTexto: string | null = null;
  if (ultimaAula) {
    const parts = (ultimaAula.data_aula || '').split('-');
    const [ano, mes, dia] = parts;
    const dataFmt = dia && mes ? `${dia}/${mes}` : '';
    const presencasUltima = presencas.filter(p => p.chamada_id === ultimaAula.id);
    const presentesCount = new Set(
      presencasUltima.filter(p => p.status === 'presente' || p.status === 'justificada').map(p => p.aluno_id)
    ).size;
    const totalAlunosTurma = turmaAlunosList.length;
    if (dataFmt) {
      ultimaAulaTexto = `Última aula: ${dataFmt} · ${presentesCount} de ${totalAlunosTurma} presentes`;
    }
  }

  // Sound chime helper
  const playChime = () => {
    if (!soundEnabled) return;
    playPositiveSound();
  };

  const periodosAtuais = (): ('1a' | '2a')[] => (periodo === 'integral' ? ['1a', '2a'] : [periodo]);

  const handleSetPresenca = async (alunoId: string, status: 'presente' | 'falta' | 'justificada') => {
    if (!activeChamada) return;
    if (!isAberta && !permitirCorrecao) return;

    // Bloquear se estiver no intervalo
    if (isAberta && activeChamada.etapa === 'intervalo') {
      playDenialSound();
      setActionError('Não é possível registrar presença durante o intervalo.');
      return;
    }

    try {
      setActionError(null);
      let periodosRegistrar: ('1a' | '2a')[];
      if (!isAberta && permitirCorrecao) {
        periodosRegistrar = periodosAtuais();
      } else {
        // Se for formato integral ou aba 'integral', salva em ambos os períodos ('1a' e '2a')
        const isIntegralChamada = activeChamada.formato === 'integral' || activeChamada.tipo_aula === 'atividade' || periodo === 'integral';
        const periodosValidos: ('1a' | '2a')[] = activeChamada.etapa === 'p2_aberta' ? ['2a'] : ['1a'];
        periodosRegistrar = isIntegralChamada ? ['1a', '2a'] : periodosValidos;
      }

      const payload = periodosRegistrar.map(p => ({
        chamada_id: activeChamada.id,
        aluno_id: alunoId,
        periodo: p,
        status,
        origem: 'manual',
        registrado_por: currentProfessor?.id,
      }));

      if (!navigator.onLine) {
        queueOfflineBatch(payload);
        setActionError('Modo Offline — Alteração salva localmente. Sincronizará assim que houver conexão.');
        playPositiveSound();
        return;
      }

      try {
        await dbOps.upsertPresencasBatch(payload);
        await onPresencasChange?.();
        if (status === 'presente' || status === 'justificada') playPositiveSound();
        else playDeleteSound();
      } catch (netErr) {
        queueOfflineBatch(payload);
        setActionError('Falha de rede — Alteração salva na fila offline. Sincronizará automaticamente.');
        playPositiveSound();
      }
    } catch (err: any) {
      console.error('Erro ao registrar presença:', err);
      playDenialSound();
      setActionError(err.message || 'Erro ao registrar presença');
    }
  };

  const handleMarcarTodos = async () => {
    if (!activeChamada) return;
    if (!isAberta && !permitirCorrecao) return;
    if (turmaAlunosList.length === 0) {
      toast('info', 'Turma vazia', 'Esta turma não possui alunos cadastrados.');
      return;
    }

    if (isAberta && activeChamada.etapa === 'intervalo') {
      playDenialSound();
      setActionError('Não é possível registrar presença durante o intervalo.');
      toast('warning', 'Intervalo', 'Não é possível registrar presença durante o intervalo.');
      return;
    }

    const periodoLabel = periodo === 'integral' ? 'Integral (1ª e 2ª Aula)' : periodo === '1a' ? '1ª Aula' : '2ª Aula';
    const ok = await confirmar({
      titulo: 'Inserir Presença para Todos?',
      mensagem: `Deseja registrar presença para todos os ${turmaAlunosList.length} alunos da turma no período ${periodoLabel}?`,
      confirmarTexto: 'Sim, Marcar Todos',
      tom: 'aviso',
    });
    if (!ok) return;

    try {
      setSalvandoTodos(true);
      setActionError(null);
      const linhas = turmaAlunosList.flatMap(aluno =>
        periodosAtuais().map(p => ({
          chamada_id: activeChamada.id,
          aluno_id: aluno.id,
          periodo: p,
          status: 'presente' as const,
          origem: 'manual' as const,
          registrado_por: currentProfessor?.id,
        }))
      );

      if (!navigator.onLine) {
        queueOfflineBatch(linhas);
        setActionError('Modo Offline — Alterações salvas localmente. Sincronizarão assim que houver conexão.');
        playPositiveSound();
        toast('info', 'Modo Offline', 'Presenças salvas na fila offline local.');
        return;
      }

      try {
        await dbOps.upsertPresencasBatch(linhas);
        await onPresencasChange?.();
        playPositiveSound();
        toast('success', 'Presença Registrada', `Presença confirmada para todos os ${turmaAlunosList.length} alunos (${periodoLabel}).`);
      } catch (netErr) {
        queueOfflineBatch(linhas);
        setActionError('Falha de rede — Alterações salvas na fila offline. Sincronizarão automaticamente.');
        playPositiveSound();
        toast('info', 'Fila Offline', 'Presenças salvas na fila offline por instabilidade de rede.');
      }
    } catch (err: any) {
      console.error('Erro ao marcar todos:', err);
      playDenialSound();
      setActionError(err.message || 'Erro ao marcar todos');
      toast('error', 'Erro', err.message || 'Erro ao marcar presenças.');
    } finally {
      setSalvandoTodos(false);
    }
  };

  const handleZerar = async () => {
    if (!activeChamada) return;
    if (!isAberta && !permitirCorrecao) return;
    const qual = periodo === 'integral' ? 'das duas aulas' : periodo === '1a' ? 'da 1ª aula' : 'da 2ª aula';
    const ok = await confirmar({
      titulo: 'Zerar Registros?',
      mensagem: `Apagar todos os registros ${qual} desta chamada? Isso volta todos os alunos para "pendente".`,
      confirmarTexto: 'Zerar Registros',
      tom: 'aviso',
    });
    if (!ok) return;
    try {
      setActionError(null);
      await dbOps.apagarPresencasPeriodo(activeChamada.id, periodo);
      await onPresencasChange?.();
      playDeleteSound();
      toast('info', 'Registros Zerados', `Presenças ${qual} apagadas.`);
    } catch (err: any) {
      console.error('Erro ao zerar chamada:', err);
      playDenialSound();
      setActionError(err.message || 'Erro ao zerar chamada');
      toast('error', 'Erro', err.message || 'Erro ao zerar registros.');
    }
  };

  const handleEncerrarPrimeira = async () => {
    const ok = await confirmar({
      titulo: 'Encerrar 1ª Aula',
      mensagem: 'Tem certeza que deseja encerrar a 1ª chamada?',
      confirmarTexto: 'Sim, encerrar',
      tom: 'aviso',
    });
    if (!ok) return;

    try {
      setActionError(null);
      await dbOps.encerrarPrimeiraAula(activeChamada.id, 'depois');
      playCloseCallSound();
    } catch (err: any) {
      playDenialSound();
      setActionError(err.message);
    }
  };

  const handleAbrirSegundaChamada = async () => {
    try {
      setActionError(null);
      await dbOps.abrirSegundaChamada(activeChamada.id);
      playOpenCallSound();
    } catch (err: any) {
      playDenialSound();
      setActionError(err.message);
    }
  };

  const handleEncerrarDefinitivo = async () => {
    const ok = await confirmar({
      titulo: 'Encerrar Aula',
      mensagem: 'Deseja encerrar a aula definitivamente?',
      confirmarTexto: 'Encerrar',
      tom: 'perigo',
    });
    if (!ok) return;
    try {
      setActionError(null);
      await dbOps.encerrarAula(activeChamada.id);
      playCloseCallSound();
    } catch (err: any) {
      playDenialSound();
      setActionError(err.message);
    }
  };


  // Camera QR scanner
  const scanCtx = useRef({ activeChamadaId: '', periodos: ['1a'] as ('1a' | '2a')[], alunos: turmaAlunosList, professorId: currentProfessor?.id, playChime });
  scanCtx.current = {
    activeChamadaId: activeChamada?.id || '',
    periodos: periodosAtuais(),
    alunos: turmaAlunosList,
    professorId: currentProfessor?.id,
    playChime,
  };
  const ultimoScan = useRef<{ texto: string; em: number }>({ texto: '', em: 0 });
  const activeChamadaId = activeChamada?.id;
  const chamadaAbertaAgora = isAberta;

  useEffect(() => {
    // Usamos LerRaPanel moderno para leitura de RA / Câmera
    if (!showRaScanner || !activeChamadaId || !chamadaAbertaAgora) return;
  }, [showRaScanner, activeChamadaId, chamadaAbertaAgora]);

  return (
    <div className="space-y-6 pb-24">
      {showRaScanner && activeChamada && (
        <LerRaPanel
            chamada={activeChamada}
            periodo={periodo}
            professorLogado={currentProfessor || ({} as Professor)}
            soundEnabled={soundEnabled}
            onClose={() => setShowRaScanner(false)}
            onRefresh={() => {}}
        />
      )}


      {activeChamada && <AlertasPresenca chamadaId={activeChamada.id} />}
      {offlinePendingCount > 0 && (
        <div className="bg-amber-500/15 border border-amber-500/30 text-amber-300 p-3.5 rounded-2xl text-xs flex items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 animate-pulse text-amber-400" />
            <span>Modo Offline — <b>{offlinePendingCount}</b> alteração(ões) pendente(s) de sincronização local.</span>
          </div>
          <button
            type="button"
            onClick={async () => {
              if (navigator.onLine) {
                try {
                  const queue = JSON.parse(localStorage.getItem('bmf4_offline_queue') || '[]');
                  if (queue.length > 0) {
                    await dbOps.upsertPresencasBatch(queue.flat());
                    localStorage.removeItem('bmf4_offline_queue');
                    setOfflinePendingCount(0);
                    playPositiveSound();
                    setActionError(null);
                    await onPresencasChange?.();
                  }
                } catch (e: any) {
                  setActionError(e.message || 'Erro ao sincronizar');
                }
              }
            }}
            className="px-3 py-1 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 font-bold text-xs whitespace-nowrap text-amber-200"
          >
            Sincronizar Agora
          </button>
        </div>
      )}
      {actionError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-2xl text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Desktop 2-Column Grid (lg:grid-cols-12) with balanced heights (h-full) and refined spacing (p-6, gap-6) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* Left Column (lg:col-span-5): Class Configuration & Controls Panel */}
        <div className="lg:col-span-5 flex flex-col">
          <div className={`bg-[#0F1B33] border border-white/10 rounded-2xl p-6 shadow-xl flex flex-col space-y-6 ${!activeChamada ? 'lg:flex-initial' : 'flex-1 justify-between'}`}>
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="text-[10px] font-semibold text-[#8CA0BD] uppercase tracking-wider">PAINEL DA AULA</div>
                <div className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                  activeChamada?.etapa !== 'encerrada' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-red-500/20 text-red-400 border border-red-500/30'
                }`}>
                  {activeChamada?.etapa !== 'encerrada' ? <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> : <Lock className="w-3 h-3" />}
                  <span>{activeChamada?.etapa === 'p1_aberta' ? '1ª Aula' : activeChamada?.etapa === 'p2_aberta' ? '2ª Aula' : activeChamada?.etapa === 'intervalo' ? 'Intervalo' : 'Encerrada'}</span>
                </div>
              </div>

              {!activeChamada ? (
                <div className="bg-[#0B1730] border border-white/10 rounded-xl p-4 sm:p-5 text-center space-y-3">
                  <button
                    onClick={onOpenModalNovaAula}
                    className="w-full h-[52px] min-h-[52px] py-3 px-4 rounded-xl bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#0b1329] font-bold text-sm shadow-lg hover:opacity-95 transition-all flex items-center justify-center gap-2"
                  >
                    <Play className="w-5 h-5" />
                    <span>Configurar & Abrir Nova Aula</span>
                  </button>
                  <p className="text-xs text-[#8CA0BD]">
                    Nenhuma aula ativa para esta turma no momento.
                  </p>
                  {ultimaAulaTexto && (
                    <div className="text-[11px] text-[#00BFA6] font-medium pt-2 border-t border-white/5">
                      {ultimaAulaTexto}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <div className="text-[10px] font-semibold text-[#8CA0BD] uppercase tracking-wider mb-1">TÍTULO DA AULA</div>
                    <input
                      key={`${activeChamada?.id || 'nenhuma'}-${activeChamada?.titulo || ''}`}
                      type="text"
                      defaultValue={activeChamada?.titulo || disciplinaObj?.nome || 'Aula sem título'}
                      onBlur={async (e) => {
                        const novo = e.target.value.trim();
                        if (activeChamada && novo && novo !== (activeChamada.titulo || '')) {
                          try {
                            await dbOps.atualizarChamada(activeChamada.id, { titulo: novo });
                            playPositiveSound();
                          } catch (err: any) {
                            playDenialSound();
                            setActionError(err.message || 'Erro ao salvar o título da aula.');
                          }
                        }
                      }}
                      className="text-base sm:text-lg font-bold bg-transparent text-white border-b border-transparent hover:border-white/20 focus:border-[#00BFA6] focus:outline-none w-full pb-1"
                    />
                    <div className="flex items-center gap-2 mt-2 text-xs text-[#8CA0BD] flex-wrap">
                      <span>Docente: <b className="text-white">{docenteObj?.nome || currentProfessor?.nome || 'N/A'}</b></span>
                      <span>•</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#00BFA6]/10 text-[#00BFA6] border border-[#00BFA6]/20 font-medium">
                        {disciplinaObj?.nome || 'Disciplina'}
                      </span>
                      {activeChamada.laboratorio && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/25 font-medium">
                          {formatarLaboratorioLabel(activeChamada.laboratorio)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5">
                    <button
                      onClick={onOpenModalNovaAula}
                      className="py-2 px-3.5 rounded-xl bg-white/5 border border-white/10 text-white font-medium text-xs hover:bg-white/10 transition-colors flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 text-[#00BFA6]" />
                      <span>Nova Aula</span>
                    </button>
                    <button
                      onClick={() => setShowRaScanner(!showRaScanner)}
                      className="py-2 px-3.5 rounded-xl bg-white/5 border border-white/10 text-white font-medium text-xs hover:bg-white/10 transition-colors flex items-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#00BFA6]" />
                      <span>{showRaScanner ? 'Fechar Câmera' : 'Ler RA'}</span>
                    </button>
                    {isAberta && (
                      <button
                        onClick={() => setShowQr(v => !v)}
                        className={`py-2 px-3.5 rounded-xl border text-xs font-medium transition-colors flex items-center gap-1.5 ${
                          showQr ? 'bg-[#00BFA6]/15 border-[#00BFA6]/50 text-[#00BFA6]' : 'bg-white/5 border-white/10 text-white hover:bg-white/10'
                        }`}
                      >
                        <QrCode className="w-3.5 h-3.5 text-[#00BFA6]" />
                        <span>{showQr ? 'Ocultar QR' : 'QR Code'}</span>
                      </button>
                    )}
                    <button
                      onClick={() => onNavigateToTelao(activeChamada.id)}
                      className="py-2 px-3.5 rounded-xl bg-[#0F1B33] border border-[#00BFA6]/40 text-[#00BFA6] font-medium text-xs hover:bg-[#00BFA6]/10 transition-colors flex items-center gap-1.5"
                    >
                      <Tv className="w-3.5 h-3.5" />
                      <span>Telão</span>
                    </button>
                    <button
                      onClick={() => setShowEmailModal(true)}
                      className="py-2 px-3.5 rounded-xl bg-white/5 border border-white/10 text-white font-medium text-xs hover:bg-white/10 transition-colors flex items-center gap-1.5"
                      title="Enviar link por e-mail"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#00BFA6]" />
                      <span>Enviar por E-mail</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setObsDraft(activeObservacoes || '');
                        setShowObsModal(true);
                      }}
                      className="py-2 px-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 font-medium text-xs hover:bg-amber-500/20 transition-colors flex items-center gap-1.5"
                      title="Editar observações e normas de biossegurança"
                    >
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                      <span>Biossegurança / Obs.</span>
                    </button>
                  </div>

                  {/* Resumo de Biossegurança e Observações da Aula */}
                  <div className="bg-[#0B1730] border border-amber-500/25 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Biossegurança & Observações</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setObsDraft(activeObservacoes || '');
                          setShowObsModal(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00BFA6] hover:underline"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Editar</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-[#8CA0BD] leading-relaxed">
                      {!isBiossegurancaRequerida(activeChamada.tipo_aula, activeChamada.laboratorio, activeObservacoes)
                        ? 'Aula Teórica em sala normal: aviso de biossegurança de laboratório dispensado no comprovante do aluno.'
                        : 'Normas gerais de laboratório ativas no comprovante do aluno e nos relatórios PDF.'}
                    </p>
                    {activeObservacoes ? (
                      <div className="pt-1.5 border-t border-white/10 text-xs text-[#E6EDF7] whitespace-pre-line leading-relaxed">
                        {activeObservacoes}
                      </div>
                    ) : (
                      <div className="pt-1.5 border-t border-white/10 text-[11px] text-[#8CA0BD]/80 italic">
                        Nenhuma observação adicional selecionada para esta aula.
                      </div>
                    )}
                  </div>


                  {/* QR dinâmico embutido */}
                  {showQr && activeChamada && isAberta && (
                    <div className="bg-[#0B1730] p-4 rounded-xl border border-[#00BFA6]/30 space-y-2">
                      <div className="text-center text-xs text-[#8CA0BD]">
                        QR do período <span className="text-[#00BFA6] font-bold uppercase">{periodo === 'integral' ? 'Integral' : periodo}</span>
                      </div>
                      <QrDinamicoPanel chamada={activeChamada} periodo={periodo} tamanho={200} />
                    </div>
                  )}

                  {/* Period Selector & Quick Actions */}
                  <div className="pt-3 border-t border-white/5 space-y-3">
                    <div className="flex items-center gap-1.5 bg-[#0B1730] p-1.5 rounded-xl border border-white/5">
                      <button
                        onClick={() => setPeriodo('1a')}
                        className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                          periodo === '1a' ? 'bg-[#00BFA6] text-[#0b1329] shadow' : 'text-[#8CA0BD] hover:text-white'
                        }`}
                      >
                        1ª Aula
                      </button>
                      <button
                        onClick={() => setPeriodo('2a')}
                        className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                          periodo === '2a' ? 'bg-[#38BDF8] text-[#0b1329] shadow' : 'text-[#8CA0BD] hover:text-white'
                        }`}
                      >
                        2ª Aula
                      </button>
                      <button
                        onClick={() => setPeriodo('integral')}
                        className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                          periodo === 'integral' ? 'bg-[#F97316] text-[#0b1329] shadow' : 'text-[#8CA0BD] hover:text-white'
                        }`}
                      >
                        Integral
                      </button>
                    </div>

                    {(isAberta || permitirCorrecao) && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={salvandoTodos || turmaAlunosList.length === 0}
                          onClick={handleMarcarTodos}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500/20 to-teal-500/20 border border-emerald-500/40 hover:border-emerald-400 text-emerald-300 hover:text-emerald-200 font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-50"
                          title="Registrar presença para todos os alunos no período selecionado"
                        >
                          <CheckCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>{salvandoTodos ? 'Salvando...' : 'Presença para Todos'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={salvandoTodos}
                          onClick={handleZerar}
                          className="py-2.5 px-3 rounded-xl bg-white/5 border border-white/10 text-[#8CA0BD] hover:text-red-300 hover:bg-red-500/10 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                          title="Zerar registros deste período"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Zerar</span>
                        </button>
                      </div>
                    )}

                    <ControleChamada
                      chamada={activeChamada}
                      professor={currentProfessor || ({} as Professor)}
                      presencas={presencas}
                      alunos={turmaAlunosList}
                      atestados={atestados}
                      turmaAlunos={turmaAlunos.filter(ta => ta.turma_id === selectedTurmaId)}
                      onRefresh={() => {}}
                      onEncerrarPrimeira={handleEncerrarPrimeira}
                      onEncerrarDefinitivo={handleEncerrarDefinitivo}
                      onAbrirSegunda={handleAbrirSegundaChamada}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column (lg:col-span-7): Student Search & Attendance Table with Faded Preview when Closed */}
        <div className={`lg:col-span-7 flex flex-col ${!activeChamada ? 'hidden md:flex' : ''}`}>
          <div className="bg-[#0F1B33] border border-white/10 rounded-2xl p-6 shadow-xl flex-1 flex flex-col space-y-5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <span>Alunos da Turma</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--color-primary)]/15 text-[var(--color-primary)] font-mono text-xs font-bold">
                  {filteredAlunos.length} / {turmaAlunosList.length}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {activeChamada && (isAberta || permitirCorrecao) && (
                  <button
                    type="button"
                    disabled={salvandoTodos || turmaAlunosList.length === 0}
                    onClick={handleMarcarTodos}
                    className="py-1.5 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 hover:bg-emerald-500/25 text-emerald-300 font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50"
                    title={`Inserir presença para todos os ${turmaAlunosList.length} alunos no período ${periodo}`}
                  >
                    <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{salvandoTodos ? 'Salvando...' : 'Presença para Todos'}</span>
                  </button>
                )}
                {activeChamada && (isAberta || permitirCorrecao) && (
                  <button
                    type="button"
                    disabled={salvandoTodos}
                    onClick={handleZerar}
                    className="py-1.5 px-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-red-500/15 hover:border-red-500/30 text-[#8CA0BD] hover:text-red-300 font-medium text-xs flex items-center gap-1 transition-all disabled:opacity-50"
                    title="Zerar registros deste período (volta para pendente)"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Zerar</span>
                  </button>
                )}
                {activeChamada && !isAberta && (
                  <button
                    type="button"
                    onClick={() => setPermitirCorrecao(v => !v)}
                    className={`py-1.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                      permitirCorrecao
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-white/5 border-white/10 text-[#8CA0BD] hover:text-white'
                    }`}
                  >
                    {permitirCorrecao ? 'Concluir Correção' : 'Corrigir Presenças'}
                  </button>
                )}
                <div className="text-xs text-[#8CA0BD]">
                  Período: <span className="text-[#00BFA6] font-bold uppercase">{periodo}</span>
                </div>
              </div>
            </div>

            {/* Real-Time Student Search Bar */}
            <div className="relative w-full">
              <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-[#8CA0BD]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nome ou RA..."
                className="w-full bg-[#0B1730] border border-white/10 rounded-xl pl-10 pr-10 py-2.5 text-xs sm:text-sm text-white placeholder-[#8CA0BD]/60 focus:outline-none focus:border-[#00BFA6]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-3 text-[#8CA0BD] hover:text-white"
                  title="Limpar busca"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {!activeChamada ? (
              <div className="space-y-4 flex-1 flex flex-col justify-center">
                <div className="bg-[#0B1730]/80 border border-white/10 rounded-xl p-5 text-center space-y-2">
                  <div className="text-xs font-semibold text-white/90">
                    Inicie uma aula para registrar presenças.
                  </div>
                </div>

                {/* Faded Preview of Table Rows with higher contrast */}
                <div className="relative opacity-75 select-none pointer-events-none overflow-hidden rounded-xl border border-white/10">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/15 text-[11px] font-semibold text-white/80 uppercase tracking-wider bg-[#0B1730]">
                        <th className="py-3 px-3">RA</th>
                        <th className="py-3 px-3">Nome do Aluno</th>
                        <th className="py-3 px-3 text-center">1ª Aula</th>
                        <th className="py-3 px-3 text-center">2ª Aula</th>
                        <th className="py-3 px-3 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10 bg-[#0B1730]/50">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <tr key={i}>
                          <td className="py-3.5 px-3 font-mono text-xs text-white/80">1292{i}456</td>
                          <td className="py-3.5 px-3 font-medium text-white/90 text-xs">Exemplo de Estudante de Medicina {i}</td>
                          <td className="py-3.5 px-3 text-center">
                            <span className="inline-block px-2 py-0.5 rounded bg-white/10 text-white/80 text-[10px] font-bold">PEND</span>
                          </td>
                          <td className="py-3.5 px-3 text-center">
                            <span className="inline-block px-2 py-0.5 rounded bg-white/10 text-white/80 text-[10px] font-bold">PEND</span>
                          </td>
                          <td className="py-3.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <span className="inline-block w-9 h-9 rounded-lg bg-white/10 text-white/70 text-xs font-bold flex items-center justify-center">P</span>
                              <span className="inline-block w-9 h-9 rounded-lg bg-white/10 text-white/70 text-xs font-bold flex items-center justify-center">F</span>
                              <span className="inline-block w-9 h-9 rounded-lg bg-white/10 text-white/70 text-xs font-bold flex items-center justify-center">J</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[520px] overflow-y-auto pr-1 flex-1">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-[#0F1B33] z-10">
                    <tr className="border-b border-white/10 text-[11px] font-semibold text-[#8CA0BD] uppercase tracking-wider">
                      <th className="py-3 px-3">RA</th>
                      <th className="py-3 px-3">Nome</th>
                      <th className="py-3 px-3 text-center">1ª Aula</th>
                      <th className="py-3 px-3 text-center">2ª Aula</th>
                      <th className="py-3 px-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredAlunos.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-[#8CA0BD]">
                          Nenhum aluno encontrado.
                        </td>
                      </tr>
                    ) : (
                      filteredAlunos.map((aluno) => {
                        const pres1 = presencas.find(p => p.chamada_id === activeChamada.id && p.aluno_id === aluno.id && p.periodo === '1a');
                        const pres2 = presencas.find(p => p.chamada_id === activeChamada.id && p.aluno_id === aluno.id && p.periodo === '2a');

                        return (
                          <tr key={aluno.id} className="hover:bg-white/[0.02] transition-colors">
                            <td className="py-3.5 px-3 font-mono text-xs text-[#8CA0BD]">{aluno.ra}</td>
                            <td className="py-3.5 px-3 font-medium text-white text-xs truncate max-w-[160px]">{aluno.nome}</td>
                            <td className="py-3.5 px-3 text-center">
                              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                pres1?.status === 'presente' ? 'bg-emerald-500/20 text-emerald-400' :
                                pres1?.status === 'justificada' ? 'bg-amber-500/20 text-amber-400' :
                                'bg-red-500/20 text-red-400'
                              }`}>
                                {pres1?.status ? pres1.status.toUpperCase() : 'PEND'}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-center">
                              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                pres2?.status === 'presente' ? 'bg-emerald-500/20 text-emerald-400' :
                                pres2?.status === 'justificada' ? 'bg-amber-500/20 text-amber-400' :
                                'bg-red-500/20 text-red-400'
                              }`}>
                                {pres2?.status ? pres2.status.toUpperCase() : 'PEND'}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  disabled={!isAberta && !permitirCorrecao}
                                  onClick={() => handleSetPresenca(aluno.id, 'presente')}
                                  className="min-w-[36px] min-h-[36px] w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25 text-xs font-bold flex items-center justify-center disabled:opacity-40 shadow-sm transition-colors"
                                  title="Presente"
                                >
                                  P
                                </button>
                                <button
                                  disabled={!isAberta && !permitirCorrecao}
                                  onClick={() => handleSetPresenca(aluno.id, 'falta')}
                                  className="min-w-[36px] min-h-[36px] w-9 h-9 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 hover:bg-red-500/25 text-xs font-bold flex items-center justify-center disabled:opacity-40 shadow-sm transition-colors"
                                  title="Falta"
                                >
                                  F
                                </button>
                                <button
                                  disabled={!isAberta && !permitirCorrecao}
                                  onClick={() => handleSetPresenca(aluno.id, 'justificada')}
                                  className="min-w-[36px] min-h-[36px] w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 hover:bg-amber-500/25 text-xs font-bold flex items-center justify-center disabled:opacity-40 shadow-sm transition-colors"
                                  title="Justificada"
                                >
                                  J
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

      </div>

      {activeChamada && (
        <EmailShareModal
          isOpen={showEmailModal}
          onClose={() => setShowEmailModal(false)}
          chamada={activeChamada}
          turmaNome={turmas.find(t => t.id === activeChamada.turma_id)?.nome}
          disciplinaNome={disciplinas.find(d => d.id === activeChamada.disciplina_id)?.nome}
          periodo={periodo}
          currentEmail={currentProfessor?.email}
        />
      )}

      {showObsModal && activeChamada && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0F1B33] border border-white/15 rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-white/10">
              <div>
                <h3 className="text-base font-bold text-white">Observações e Normas de Biossegurança</h3>
                <p className="text-xs text-[#8CA0BD]">
                  {activeChamada.titulo || disciplinaObj?.nome || 'Aula'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowObsModal(false)}
                className="p-2 rounded-xl bg-white/5 border border-white/10 text-[#8CA0BD] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              <ObservacoesBiossegurancaField
                value={obsDraft}
                onChange={setObsDraft}
                laboratorioSugestao={activeChamada.laboratorio}
                tipoAula={activeChamada.tipo_aula}
              />
            </div>

            <div className="p-4 border-t border-white/10 flex items-center justify-end gap-3 bg-[#0B1730]/60 rounded-b-3xl">
              <button
                type="button"
                onClick={() => setShowObsModal(false)}
                disabled={salvandoObs}
                className="py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-semibold hover:bg-white/10 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={salvandoObs}
                onClick={async () => {
                  try {
                    setSalvandoObs(true);
                    setActionError(null);
                    const novoValor = obsDraft.trim() || null;
                    await dbOps.atualizarChamada(activeChamada.id, { observacoes: novoValor });
                    setLocalObsOverride({ chamadaId: activeChamada.id, value: novoValor });
                    playPositiveSound();
                    setShowObsModal(false);
                  } catch (err: any) {
                    playDenialSound();
                    setActionError(err.message || 'Erro ao salvar observações da aula.');
                  } finally {
                    setSalvandoObs(false);
                  }
                }}
                className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#0b1329] text-xs font-bold shadow-lg hover:opacity-95 transition-all disabled:opacity-50"
              >
                {salvandoObs ? 'Salvando...' : 'Salvar Observações'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

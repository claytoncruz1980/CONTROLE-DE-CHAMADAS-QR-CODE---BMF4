import React, { useState, useEffect } from 'react';
import { Chamada, Turma, Disciplina, Presenca, Aluno, TurmaAluno, Atestado, Professor } from '../types/db';
import { supabase } from '../lib/supabase';
import { dbOps } from '../data/repository';
import { Tv, Copy, Mail, Lock, Maximize, Volume2, VolumeX, CheckCircle, CheckCheck } from 'lucide-react';
import { QrDinamicoPanel } from '../components/QrDinamicoPanel';
import { LerRaPanel } from '../components/LerRaPanel';
import { AlertasPresenca } from '../components/AlertasPresenca';
import { ControleChamada } from '../components/ControleChamada';
import { useConfirm } from '../components/ConfirmProvider';
import { useToast } from '../components/ToastProvider';
import { EmailShareModal } from '../components/EmailShareModal';
import { playCloseCallSound, playOpenCallSound, playPositiveSound } from '../lib/sound';

interface TelaoPageProps {
  chamadaId?: string;
  turmas: Turma[];
  disciplinas: Disciplina[];
  alunos: Aluno[];
  turmaAlunos: { turma_id: string; aluno_id: string }[];
  presencas: Presenca[];
  chamadas: Chamada[];
  atestados: Atestado[];
  currentProfessor: Professor;
  onExit: () => void;
  onOpenModalNovaAula: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSelectChamadaId?: (id: string) => void;
  onPresencasChange?: () => void | Promise<void>;
}

export const TelaoPage: React.FC<TelaoPageProps> = ({
  chamadaId,
  turmas,
  disciplinas,
  alunos,
  turmaAlunos,
  presencas,
  chamadas,
  atestados,
  currentProfessor,
  onExit,
  onOpenModalNovaAula,
  soundEnabled,
  onToggleSound,
  onSelectChamadaId,
  onPresencasChange,
}) => {
  const [periodo, setPeriodo] = useState<'1a' | '2a' | 'integral'>('1a');
  const [showRaScanner, setShowRaScanner] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isConnected, setIsConnected] = useState(true);
  const [salvandoTodos, setSalvandoTodos] = useState(false);

  useEffect(() => {
    const channel = supabase.channel('telao-connection-status');
    channel.subscribe((status: string) => {
      if (status === 'SUBSCRIBED') {
        setIsConnected(true);
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        setIsConnected(false);
      }
    });

    const handleOnline = () => setIsConnected(true);
    const handleOffline = () => setIsConnected(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const turmaChamadas = chamadas.filter(c => c.status === 'aberta');
  const activeChamada = chamadas.find(c => c.id === chamadaId) || turmaChamadas[0];

  // Sincroniza automaticamente o período com a etapa ou formato da chamada ativa
  useEffect(() => {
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

  const turmaObj = turmas.find(t => t.id === activeChamada?.turma_id);
  const discObj = disciplinas.find(d => d.id === activeChamada?.disciplina_id);

  const totalAlunos = turmaAlunos.filter(ta => ta.turma_id === activeChamada?.turma_id).length;

  // Compute presences for active chamada & period (counting only 'presente' for main counter per A4)
  const chamadaPresencas = presencas.filter(p => p.chamada_id === activeChamada?.id);
  let totalPresentes = 0;
  let totalJustificadas = 0;

  if (activeChamada) {
    if (periodo === 'integral') {
      const alunos1a = new Set(chamadaPresencas.filter(p => p.periodo === '1a' && p.status === 'presente').map(p => p.aluno_id));
      const alunos2a = new Set(chamadaPresencas.filter(p => p.periodo === '2a' && p.status === 'presente').map(p => p.aluno_id));
      totalPresentes = Array.from(alunos1a).filter(id => alunos2a.has(id)).length;
    } else {
      totalPresentes = new Set(chamadaPresencas.filter(p => p.periodo === periodo && p.status === 'presente').map(p => p.aluno_id)).size;
      totalJustificadas = new Set(chamadaPresencas.filter(p => p.periodo === periodo && p.status === 'justificada').map(p => p.aluno_id)).size;
    }
  }

  const percPresentes = totalAlunos > 0 ? Math.round((totalPresentes / totalAlunos) * 100) : 0;

  const publicLink = activeChamada ? `${window.location.origin}/telao/${activeChamada.id}?k=${activeChamada.telao_key}` : '';

  const handleCopyLink = () => {
    if (!publicLink) return;
    navigator.clipboard.writeText(publicLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Email share modal state handled via showEmailModal

  const { confirmar } = useConfirm();
  const { toast } = useToast();

  const handleEncerrarPrimeira = async () => {
    const ok = await confirmar({
      titulo: 'Encerrar 1ª Aula',
      mensagem: 'Tem certeza que deseja encerrar a 1ª chamada?',
      confirmarTexto: 'Sim, encerrar',
      tom: 'aviso',
    });
    if (!ok) return;

    try {
      await dbOps.encerrarPrimeiraAula(activeChamada.id, 'depois');
      playCloseCallSound();
      toast('success', 'Sucesso', '1ª aula encerrada.', { silent: true });
    } catch (err: any) {
      toast('error', 'Erro', err.message);
    }
  };

  const handleAbrirSegundaChamada = async () => {
    try {
      await dbOps.abrirSegundaChamada(activeChamada.id);
      playOpenCallSound();
      toast('success', 'Sucesso', '2ª chamada aberta!', { silent: true });
    } catch (err: any) {
      toast('error', 'Erro', err.message);
    }
  };

  const handleEncerrarDefinitivo = async () => {
    const ok = await confirmar({
      titulo: 'Encerrar Aula',
      mensagem: 'Deseja encerrar a aula definitivamente?',
      tom: 'perigo',
      confirmarTexto: 'Encerrar'
    });
    if (!ok) return;
    try {
      await dbOps.encerrarAula(activeChamada.id);
      playCloseCallSound();
      onExit();
    } catch (err: any) {
      toast('error', 'Erro', err.message);
    }
  };

  const handleMarcarTodosTelao = async () => {
    if (!activeChamada || activeChamada.status !== 'aberta') return;

    const alunoIdsTurma = new Set(
      turmaAlunos.filter(ta => ta.turma_id === activeChamada.turma_id).map(ta => ta.aluno_id)
    );
    const alunosDaTurma = alunos.filter(a => alunoIdsTurma.has(a.id));
    if (alunosDaTurma.length === 0) {
      toast('info', 'Turma vazia', 'Esta turma não possui alunos vinculados.');
      return;
    }

    if (activeChamada.etapa === 'intervalo') {
      toast('warning', 'Intervalo', 'Não é possível registrar presença durante o intervalo.');
      return;
    }

    const periodoLabel = periodo === 'integral' ? 'Integral (1ª e 2ª Aula)' : periodo === '1a' ? '1ª Aula' : '2ª Aula';
    const ok = await confirmar({
      titulo: 'Inserir Presença para Todos?',
      mensagem: `Deseja registrar presença para todos os ${alunosDaTurma.length} alunos da turma no período ${periodoLabel}?`,
      confirmarTexto: 'Sim, Marcar Todos',
      tom: 'aviso',
    });
    if (!ok) return;

    try {
      setSalvandoTodos(true);
      const periodosRegistrar: ('1a' | '2a')[] = periodo === 'integral' ? ['1a', '2a'] : [periodo];
      const linhas = alunosDaTurma.flatMap(aluno =>
        periodosRegistrar.map(p => ({
          chamada_id: activeChamada.id,
          aluno_id: aluno.id,
          periodo: p,
          status: 'presente' as const,
          origem: 'manual' as const,
          registrado_por: currentProfessor?.id,
        }))
      );

      await dbOps.upsertPresencasBatch(linhas);
      await onPresencasChange?.();
      playPositiveSound();
      toast('success', 'Presença Registrada', `Presença confirmada para todos os ${alunosDaTurma.length} alunos (${periodoLabel}).`);
    } catch (err: any) {
      console.error('Erro ao marcar todos no telão:', err);
      toast('error', 'Erro', err.message || 'Erro ao registrar presenças.');
    } finally {
      setSalvandoTodos(false);
    }
  };



  const handleFullscreen = () => {
    const elem = document.documentElement;
    if (!document.fullscreenElement) {
      if (elem.requestFullscreen) {
        elem.requestFullscreen().catch(err => console.error(`Erro ao tentar entrar em tela cheia: ${err.message}`));
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(err => console.error(`Erro ao tentar sair de tela cheia: ${err.message}`));
      }
    }
  };

  // Efeito para estilizar o container quando em tela cheia
  useEffect(() => {
    const handleFullscreenChange = () => {
      const telaoContainer = document.getElementById('telao-container');
      if (telaoContainer) {
        if (document.fullscreenElement) {
          telaoContainer.classList.add('fullscreen-mode');
        } else {
          telaoContainer.classList.remove('fullscreen-mode');
        }
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  if (!activeChamada || activeChamada.status !== 'aberta') {
    return (
      <div className="space-y-6 pb-20 max-w-2xl mx-auto">
        <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-8 text-center space-y-4 shadow-xl">
          <div className="w-16 h-16 rounded-full bg-white/5 text-[#8CA0BD] flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold">Nenhuma Chamada Selecionada ou Aberta</h2>
          <p className="text-sm text-[#8CA0BD]">Selecione uma aula aberta abaixo para projetar o Telão QR:</p>

          <div className="space-y-2 pt-2">
            {turmaChamadas.map(c => {
              const turma = turmas.find(t => t.id === c.turma_id);
              const disc = disciplinas.find(d => d.id === c.disciplina_id);
              return (
                <div
                  key={c.id}
                  onClick={() => onSelectChamadaId && onSelectChamadaId(c.id)}
                  className="bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/10 flex items-center justify-between cursor-pointer hover:border-[var(--color-primary)] transition-all"
                >
                  <div className="text-left">
                    <div className="font-bold text-white text-sm">{c.titulo || disc?.nome || 'Aula'}</div>
                    <div className="text-xs text-[#8CA0BD]">{turma?.nome} • {c.data_aula}</div>
                  </div>
                  <span className="px-3 py-1 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs">
                    Projetar Telão
                  </span>
                </div>
              );
            })}
            {turmaChamadas.length === 0 && (
              <div className="text-xs text-[#8CA0BD]">Nenhuma chamada com status aberta no momento.</div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const listPresencasPeriodo = chamadaPresencas.filter(p =>
    (p.status === 'presente' || p.status === 'justificada') &&
    (periodo === 'integral' ? (p.periodo === '1a' || p.periodo === '2a') : p.periodo === periodo)
  );

  return (
    <div id="telao-container" className="space-y-6 pb-20 max-w-4xl mx-auto transition-all duration-300">
      {activeChamada && <AlertasPresenca chamadaId={activeChamada.id} />}
      {/* Top action bar - oculta automaticamente no CSS com a classe .fullscreen-mode .top-action-bar { display: none; } */}
      <div className="top-action-bar bg-[var(--color-surface)] border border-white/10 rounded-3xl p-4 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onExit}
            className="py-2 px-4 rounded-xl bg-white/5 text-white text-xs font-semibold hover:bg-white/10 transition-colors"
          >
            ← Voltar para Chamadas
          </button>
          <div className="text-xs font-bold text-white">
            {turmaObj?.nome} • {discObj?.nome}
          </div>
          <div className={`hidden md:flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold border ${
            isConnected
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-400 animate-pulse'
          }`}>
            <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            <span>{isConnected ? 'Conectado ao vivo' : 'A reconectar...'}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">

          <button
            onClick={onToggleSound}
            className={`p-2 rounded-xl border ${soundEnabled ? 'bg-[var(--color-primary)]/10 border-[var(--color-primary)]/30 text-[var(--color-primary)]' : 'bg-[var(--color-bg-header)] border-white/5 text-[#8CA0BD]'}`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setShowEmailModal(true)}
            className="py-2 px-3.5 rounded-xl bg-white/5 border border-white/10 text-white font-medium text-xs hover:bg-white/10 transition-colors flex items-center gap-1.5"
            title="Enviar link por e-mail"
          >
            <Mail className="w-3.5 h-3.5 text-[var(--color-primary)]" />
            <span>Enviar por E-mail</span>
          </button>
          <button
            onClick={handleFullscreen}
            className="p-2 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] border border-[var(--color-primary)] hover:opacity-90"
            title="Modo Tela Cheia"
          >
            <Maximize className="w-4 h-4" />
          </button>
          {activeChamada && (
            <ControleChamada
              chamada={activeChamada}
              professor={currentProfessor}
              presencas={presencas}
              alunos={alunos}
              atestados={atestados}
              turmaAlunos={turmaAlunos.filter(ta => ta.turma_id === activeChamada.turma_id)}
              onRefresh={() => {}}
              onEncerrarPrimeira={handleEncerrarPrimeira}
              onEncerrarDefinitivo={handleEncerrarDefinitivo}
              onAbrirSegunda={handleAbrirSegundaChamada}
            />
          )}
        </div>
      </div>

      {/* Period Tabs */}
      <div className="flex items-center justify-center gap-3 bg-[var(--color-surface)] p-2 rounded-2xl border border-white/10 max-w-md mx-auto">
        <button
          onClick={() => setPeriodo('1a')}
          className={`flex-1 py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
            periodo === '1a' ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] shadow-md' : 'text-[#8CA0BD] hover:text-white'
          }`}
        >
          1ª Aula
        </button>
        <button
          onClick={() => setPeriodo('2a')}
          className={`flex-1 py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
            periodo === '2a' ? 'bg-[var(--color-blue)] text-[var(--color-bg-app)] shadow-md' : 'text-[#8CA0BD] hover:text-white'
          }`}
        >
          2ª Aula
        </button>
        <button
          onClick={() => setPeriodo('integral')}
          className={`flex-1 py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
            periodo === 'integral' ? 'bg-[var(--color-orange)] text-[var(--color-bg-app)] shadow-md' : 'text-[#8CA0BD] hover:text-white'
          }`}
        >
          Chamada Integral
        </button>
      </div>

      {/* QR Display Card */}
      <div className="bg-[var(--color-surface)] border-2 border-[var(--color-primary)] rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-6 max-w-xl mx-auto flex flex-col items-center">
        <div className="inline-block px-4 py-1.5 rounded-full bg-[var(--color-primary)]/20 text-[var(--color-primary)] font-bold text-xs uppercase tracking-wider">
          {activeChamada.tipo_aula === 'atividade' ? 'ATIVIDADE' :
           periodo === 'integral' ? 'CHAMADA INTEGRAL' : `${periodo.toUpperCase()} AULA`}
        </div>
        <div className="text-base sm:text-lg font-bold text-white tracking-wide">
          {turmaObj?.nome} • {activeChamada.titulo || discObj?.nome}
        </div>

        <QrDinamicoPanel chamada={activeChamada} periodo={periodo} tamanho={360} />

        <div className="text-xs text-[#8CA0BD]">
          Aponte a Câmera do Celular • {periodo === 'integral' ? 'Chamada Integral' : `${periodo.toUpperCase()} Aula`}
        </div>
      </div>
      
      <button
        onClick={() => setShowRaScanner(!showRaScanner)}
        className="w-full py-4 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-sm"
      >
        {showRaScanner ? 'Fechar Câmera' : 'Ler RA'}
      </button>

      {showRaScanner && activeChamada && (
        <LerRaPanel
            chamada={activeChamada}
            periodo={periodo}
            professorLogado={currentProfessor}
            soundEnabled={soundEnabled}
            onClose={() => setShowRaScanner(false)}
            onRefresh={() => {}}
        />
      )}

      {/* Confirmed Presences Panel */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="font-bold text-sm flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>PRESENÇAS CONFIRMADAS</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-xs font-mono text-[var(--color-primary)] font-bold">
              {totalPresentes} / {totalAlunos} ({percPresentes}%)
              {totalJustificadas > 0 && <span className="text-amber-400 ml-2">({totalJustificadas} justificadas)</span>}
            </div>
            {activeChamada?.status === 'aberta' && (
              <button
                type="button"
                disabled={salvandoTodos || totalAlunos === 0}
                onClick={handleMarcarTodosTelao}
                className="py-1 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 hover:bg-emerald-500/25 text-emerald-300 font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50"
                title={`Inserir presença para todos os ${totalAlunos} alunos no período ${periodo}`}
              >
                <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>{salvandoTodos ? 'Salvando...' : 'Presença para Todos'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
          {listPresencasPeriodo.length === 0 ? (
            <div className="text-center py-8 text-xs text-[#8CA0BD]">
              Aguardando confirmações...
            </div>
          ) : (
            Array.from(new Set(listPresencasPeriodo.map(p => p.aluno_id))).map(alunoId => {
              const aluno = alunos.find(a => a.id === alunoId);
              const pRecord = listPresencasPeriodo.find(p => p.aluno_id === alunoId);
              return (
                <div key={alunoId} className="flex items-center justify-between bg-[var(--color-bg-header)] p-3 rounded-xl border border-white/5 text-xs">
                  <div className="font-medium text-white">{aluno?.nome || 'Aluno'} <span className="text-[#8CA0BD] font-mono">({aluno?.ra})</span></div>
                  <div className={`font-bold capitalize ${pRecord?.status === 'presente' ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {pRecord?.status} ({pRecord?.origem} {pRecord?.created_at && `- ${new Date(pRecord.created_at).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'})}`})
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {activeChamada && (
        <EmailShareModal
          isOpen={showEmailModal}
          onClose={() => setShowEmailModal(false)}
          chamada={activeChamada}
          turmaNome={turmaObj?.nome}
          disciplinaNome={discObj?.nome}
          periodo={periodo}
          currentEmail={currentProfessor?.email}
        />
      )}
    </div>
  );
};

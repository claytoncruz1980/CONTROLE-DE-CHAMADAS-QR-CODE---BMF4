import React, { useState, useEffect, useCallback, useRef } from 'react';
import { isSupabaseConfigured, missingSupabaseVars, supabase } from './lib/supabase';
import { ErrorScreen } from './components/ErrorScreen';
import { InitialSetup } from './components/InitialSetup';
import { LoginScreen } from './components/LoginScreen';
import { Header } from './components/Header';
import { BottomNav, TabType } from './components/BottomNav';
import { ModalAbrirAula } from './components/ModalAbrirAula';
import { ModalAjuda } from './components/ModalAjuda';
import { ModalMeuPerfil } from './components/ModalMeuPerfil';
import { ToastProvider, useToast } from './components/ToastProvider';
import { ConfirmProvider } from './components/ConfirmProvider';

import { VisaoGeralPage } from './pages/VisaoGeralPage';
import { ChamadaPage } from './pages/ChamadaPage';
import { NotasPage } from './pages/NotasPage';
import { RelatoriosPage } from './pages/RelatoriosPage';
import { TelaoPage } from './pages/TelaoPage';
import { DocentesPage } from './pages/DocentesPage';
import { AjustesPage } from './pages/AjustesPage';
import { PublicTelaoPage } from './pages/PublicTelaoPage';
import { StudentCheckinPage } from './pages/StudentCheckinPage';
import { PageErrorBoundary } from './components/PageErrorBoundary';
import { GlobalSearchModal } from './components/GlobalSearchModal';

import {
  useProfessores, useTurmas, useDisciplinas, useAlunos,
  useTurmaAlunos, useVinculos, useAtividades, useChamadas,
  usePresencas, useNotas, useAtestados, useTemasAula
} from './data/repository';
import { dbOps } from './data/repository';
import { Professor } from './types/db';
import { AlertTriangle, RefreshCw } from 'lucide-react';

import { SplashScreen } from './components/SplashScreen';
import { NeuralBackground } from './components/NeuralBackground';

export default function App() {
  if (!isSupabaseConfigured) {
    return <ErrorScreen missingVars={missingSupabaseVars} />;
  }

  // Handle URL paths for public telao or student checkin FIRST (before any hooks)
  const path = window.location.pathname;
  const searchParams = new URLSearchParams(window.location.search);
  const checkinToken = searchParams.get('t');
  const telaoKeyParam = searchParams.get('k');

  return (
    <ToastProvider>
      <ConfirmProvider>
        <MainContainerContent
          path={path}
          checkinToken={checkinToken}
          telaoKeyParam={telaoKeyParam}
        />
      </ConfirmProvider>
    </ToastProvider>
  );
}

function MainContainerContent({
  path,
  checkinToken,
  telaoKeyParam,
}: {
  path: string;
  checkinToken: string | null;
  telaoKeyParam: string | null;
}) {
  if (path.startsWith('/telao/')) {
    const parts = path.split('/');
    const cId = parts[2];
    const searchParams = new URLSearchParams(window.location.search);
    const key = telaoKeyParam || searchParams.get('k');
    return (
      <div className="bg-[#02081a] min-h-screen">
        {cId && key ? (
          <PublicTelaoPage chamadaId={cId} telaoKey={key} />
        ) : (
          <div className="flex items-center justify-center min-h-screen text-white">
            URL de projeção inválida ou incompleta.
          </div>
        )}
      </div>
    );
  }

  if (checkinToken || path === '/presenca' || path === '/presenca/') {
    return (
      <div className="bg-[#02081a] min-h-screen">
        <StudentCheckinPage token={checkinToken || undefined} />
      </div>
    );
  }

  return <MainContainer />;
}


function MainContainer() {
  const [showSplash, setShowSplash] = useState(true);
  return (
    <>
      {showSplash ? (
        <SplashScreen onComplete={() => setShowSplash(false)} />
      ) : (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[radial-gradient(ellipse_at_top,#0a1a3a_0%,#02081a_55%,#01040d_100%)]">
            <NeuralBackground opacity={0.22} animado={false} />
          </div>
          <div className="relative z-10">
            <PainelDocente />
          </div>
        </>
      )}
    </>
  );
}

function PainelDocente() {
  const [session, setSession] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sistemaInit, setSistemaInit] = useState<boolean | null>(null);
  const [initLoading, setInitLoading] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  const [currentProfessor, setCurrentProfessor] = useState<Professor | null>(null);
  const [profLoading, setProfLoading] = useState(false);
  const [profError, setProfError] = useState<string | null>(null);
  const [avisoLogin, setAvisoLogin] = useState<string | null>(null);

  // Verifica se o sistema já tem administrador (RPC, funciona sem login)
  const checkSistemaInit = useCallback(async () => {
    try {
      setInitLoading(true);
      setInitError(null);
      const { data, error } = await supabase.rpc('sistema_inicializado');
      if (error) throw error;
      setSistemaInit(Boolean(data));
    } catch (err: any) {
      console.error('Erro ao verificar inicialização:', err);
      setInitError(err.message || 'Erro ao conectar ao Supabase.');
    } finally {
      setInitLoading(false);
    }
  }, []);

  useEffect(() => {
    checkSistemaInit();
  }, [checkSistemaInit]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }: { data: { session: any } }) => {
      setSession(data?.session ?? null);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: any, newSession: any) => {
      setSession(newSession);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const userId: string | undefined = session?.user?.id;

  // Busca o registro do professor logado (única fonte do usuário atual)
  const carregarProfessor = useCallback(async (id: string) => {
    try {
      setProfLoading(true);
      setProfError(null);
      const { data, error } = await supabase
        .from('professores')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      if (!data || !data.ativo) {
        setAvisoLogin(
          !data
            ? 'Esta conta não está cadastrada como docente. Peça ao administrador para cadastrar você.'
            : 'Seu acesso foi desativado pelo administrador.'
        );
        setCurrentProfessor(null);
        await supabase.auth.signOut();
        return;
      }
      setAvisoLogin(null);
      setCurrentProfessor(data as Professor);
    } catch (err: any) {
      console.error('Erro ao carregar professor:', err);
      setProfError(err.message || 'Erro ao carregar seu cadastro.');
    } finally {
      setProfLoading(false);
    }
  }, []);

  useEffect(() => {
    if (userId) {
      carregarProfessor(userId);
    } else {
      setCurrentProfessor(null);
    }
  }, [userId, carregarProfessor]);

  const handleLogout = useCallback(async () => {
    await supabase.auth.signOut();
    setCurrentProfessor(null);
  }, []);

  const spinner = (
    <div className="min-h-screen bg-[var(--color-bg-app)] text-white flex items-center justify-center">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-[var(--color-primary)]"></div>
    </div>
  );

  if (initLoading || authLoading) return spinner;

  const erroTela = (titulo: string, msg: string, onRetry: () => void) => (
    <div className="min-h-screen bg-[var(--color-bg-app)] text-[#E6EDF7] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[var(--color-surface)] border border-red-500/30 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
        <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-full flex items-center justify-center mx-auto">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold">{titulo}</h1>
        <p className="text-xs text-[#8CA0BD]">{msg}</p>
        <div className="flex gap-2 justify-center">
          <button
            onClick={onRetry}
            className="py-2.5 px-6 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Tentar de novo</span>
          </button>
          {session && (
            <button
              onClick={handleLogout}
              className="py-2.5 px-6 rounded-xl bg-white/5 border border-white/10 text-white font-bold text-xs"
            >
              Sair
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (initError) return erroTela('Erro de Conexão com o Supabase', initError, checkSistemaInit);

  // Só o RPC decide se o sistema está vazio (a lista de professores some para quem não está logado)
  if (sistemaInit === false) {
    return (
      <InitialSetup
        onSetupComplete={() => {
          setSistemaInit(true);
        }}
      />
    );
  }

  if (!session) {
    return (
      <>
        {avisoLogin && (
          <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs rounded-xl px-4 py-3 text-center shadow-xl">
            {avisoLogin}
          </div>
        )}
        <LoginScreen onLoginSuccess={() => setAvisoLogin(null)} />
      </>
    );
  }

  if (profError) return erroTela('Não foi possível carregar seu cadastro', profError, () => userId && carregarProfessor(userId));

  if (profLoading || !currentProfessor) return spinner;

  // Os hooks de dados só existem depois do login: a chave (id) recria tudo a cada troca de usuário
  return <Painel key={currentProfessor.id} currentProfessor={currentProfessor} onLogout={handleLogout} />;
}

interface PainelProps {
  currentProfessor: Professor;
  onLogout: () => void;
}

function Painel({ currentProfessor: professorLogado, onLogout }: PainelProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<TabType>('visao_geral');
  const [soundEnabled, setSoundEnabled] = useState(() => {
    const saved = localStorage.getItem('bmf4_sound_enabled');
    return saved !== null ? JSON.parse(saved) : true;
  });

  useEffect(() => {
    localStorage.setItem('bmf4_sound_enabled', JSON.stringify(soundEnabled));
  }, [soundEnabled]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, ctx.currentTime);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      } catch (e) {}
    }
  };
  const [modalAbrirAulaOpen, setModalAbrirAulaOpen] = useState(false);
  const [modalAjudaOpen, setModalAjudaOpen] = useState(false);
  const [modalPerfilOpen, setModalPerfilOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [telaoChamadaId, setTelaoChamadaId] = useState<string | undefined>(undefined);
  const [connectionStatus, setConnectionStatus] = useState<'synced' | 'reconnecting' | 'disconnected'>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'disconnected' : 'synced'
  );

  const [defaultAulaParams, setDefaultAulaParams] = useState<{categoria?: 'teorica' | 'pratica', subtipo?: 'regular' | 'atividade_pratica'} | undefined>(undefined);
  const openModalAbrirAula = (params?: {categoria?: 'teorica' | 'pratica', subtipo?: 'regular' | 'atividade_pratica'}) => {
    setDefaultAulaParams(params);
    setModalAbrirAulaOpen(true);
  };

  const { data: professores, loading: professoresLoading } = useProfessores();
  const { data: turmas } = useTurmas();
  const { data: disciplinas, refetch: refetchDisciplinas } = useDisciplinas();
  const { data: alunos } = useAlunos();
  const { data: turmaAlunos } = useTurmaAlunos();
  const { data: vinculos } = useVinculos();
  const { data: atividades } = useAtividades();
  const { data: chamadas } = useChamadas();
  const { data: presencas, refetch: refetchPresencas } = usePresencas();
  const { data: notas } = useNotas();
  const { data: atestados } = useAtestados();
  const { data: temasAula, refetch: refetchTemas } = useTemasAula();

  // Professor atual vem da lista em tempo real (reflete edições feitas por outro aparelho)
  const currentProfessor: Professor =
    professores.find(p => p.id === professorLogado.id) || professorLogado;

  // Acesso desativado enquanto o app está aberto (apenas se a lista já carregou e o registro do usuário estiver explicitamente inativo)
  useEffect(() => {
    if (professoresLoading || professores.length === 0) return;
    const me = professores.find(p => p.id === professorLogado.id);
    if (me && !me.ativo) {
      onLogout();
    }
  }, [professores, professoresLoading, professorLogado.id, onLogout]);

  // Indicador de conexão real
  useEffect(() => {
    const handleOnline = () => setConnectionStatus('synced');
    const handleOffline = () => setConnectionStatus('disconnected');
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const channel = supabase.channel('system_status').subscribe((status: string) => {
      if (status === 'SUBSCRIBED') setConnectionStatus('synced');
      else if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR') setConnectionStatus('reconnecting');
      else if (status === 'CLOSED') setConnectionStatus('disconnected');
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      supabase.removeChannel(channel);
    };
  }, []);

  // Turma selecionada com persistência
  const [selectedTurmaId, setSelectedTurmaId] = useState<string>(() => {
    return localStorage.getItem('bmf4_selected_turma_id') || '';
  });
  const initialTurmaResolved = useRef(false);

  const handleSelectTurma = useCallback((turmaId: string) => {
    setSelectedTurmaId(turmaId);
    if (turmaId) {
      localStorage.setItem('bmf4_selected_turma_id', turmaId);
    }
  }, []);

  // Determina a melhor turma:
  // 1. Chamada atualmente aberta (preferência do docente logado, depois qualquer aberta)
  // 2. Chamada aberta pela última vez (mais recente no histórico)
  // 3. Salva no localStorage
  // 4. Primeira turma disponível
  const obterTurmaPrioritaria = useCallback((): string => {
    if (!turmas || turmas.length === 0) return '';

    // 1. Chamada aberta no momento
    const abertaMinha = chamadas.find(c => c.status === 'aberta' && c.professor_id === currentProfessor.id);
    if (abertaMinha && turmas.some(t => t.id === abertaMinha.turma_id)) {
      return abertaMinha.turma_id;
    }

    const abertaGeral = chamadas.find(c => c.status === 'aberta');
    if (abertaGeral && turmas.some(t => t.id === abertaGeral.turma_id)) {
      return abertaGeral.turma_id;
    }

    // 2. Chamada aberta pela última vez (mais recente no histórico)
    if (chamadas.length > 0) {
      const maisRecente = [...chamadas].sort((a, b) =>
        (b.created_at || b.data_aula || '').localeCompare(a.created_at || a.data_aula || '')
      )[0];
      if (maisRecente && turmas.some(t => t.id === maisRecente.turma_id)) {
        return maisRecente.turma_id;
      }
    }

    // 3. Persistência local prévia
    const saved = localStorage.getItem('bmf4_selected_turma_id');
    if (saved && turmas.some(t => t.id === saved)) {
      return saved;
    }

    // 4. Primeira turma da lista
    return turmas[0].id;
  }, [turmas, chamadas, currentProfessor.id]);

  // Ao abrir o app / carregar dados: selecionar turma prioritária
  useEffect(() => {
    if (turmas.length === 0) {
      if (selectedTurmaId) setSelectedTurmaId('');
      return;
    }

    if (!initialTurmaResolved.current && chamadas !== undefined) {
      const targetId = obterTurmaPrioritaria();
      if (targetId) {
        setSelectedTurmaId(targetId);
        localStorage.setItem('bmf4_selected_turma_id', targetId);
        initialTurmaResolved.current = true;
      }
    } else if (!selectedTurmaId || !turmas.some(t => t.id === selectedTurmaId)) {
      const targetId = obterTurmaPrioritaria();
      if (targetId) {
        setSelectedTurmaId(targetId);
      }
    }
  }, [turmas, chamadas, obterTurmaPrioritaria, selectedTurmaId]);

  // Ao retornar ao app (troca de aba, desbloqueio de celular, foco):
  // Se houver uma chamada aberta, atualiza imediatamente para a turma dela
  useEffect(() => {
    const handleRetornoApp = () => {
      if (document.visibilityState === 'visible' && turmas.length > 0) {
        const aberta = chamadas.find(c => c.status === 'aberta' && c.professor_id === currentProfessor.id) ||
                       chamadas.find(c => c.status === 'aberta');
        if (aberta && turmas.some(t => t.id === aberta.turma_id)) {
          setSelectedTurmaId(aberta.turma_id);
          localStorage.setItem('bmf4_selected_turma_id', aberta.turma_id);
        }
      }
    };

    document.addEventListener('visibilitychange', handleRetornoApp);
    window.addEventListener('focus', handleRetornoApp);

    return () => {
      document.removeEventListener('visibilitychange', handleRetornoApp);
      window.removeEventListener('focus', handleRetornoApp);
    };
  }, [turmas, chamadas, currentProfessor.id]);

  // Inatividade: 4 horas (o professor pode ficar projetando o telão sem mexer no painel)
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        onLogout();
      }, 4 * 60 * 60 * 1000);
    };

    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    events.forEach(e => window.addEventListener(e, resetTimer));
    resetTimer();

    return () => {
      clearTimeout(timeoutId);
      events.forEach(e => window.removeEventListener(e, resetTimer));
    };
  }, [onLogout]);

  const handleAbrirAula = async (payload: any) => {
    const novaChamada = await dbOps.criarChamada(payload);
    if (novaChamada?.id) {
      setTelaoChamadaId(novaChamada.id);
    }
    if (payload?.turma_id) {
      handleSelectTurma(payload.turma_id);
    }
    setActiveTab('telao');
    return novaChamada;
  };

  return (
    <div className="min-h-dvh bg-transparent text-[#E6EDF7] font-sans antialiased flex flex-col relative z-10">
      {connectionStatus !== 'synced' && (
        <div className="bg-amber-500 text-slate-950 px-4 py-1.5 text-center text-xs font-bold sticky top-0 z-50 flex items-center justify-center gap-2 shadow-md">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span>{connectionStatus === 'disconnected' ? 'Sem conexão com a internet. Verifique sua rede.' : 'A reconectar com o servidor...'}</span>
        </div>
      )}
      <Header
        currentProfessor={currentProfessor}
        turmas={turmas}
        selectedTurmaId={selectedTurmaId}
        onSelectTurma={handleSelectTurma}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onOpenSettings={() => setActiveTab('ajustes')}
        onOpenHelp={() => setModalAjudaOpen(true)}
        onLogout={onLogout}
        connectionStatus={connectionStatus}
        onSearchClick={() => setIsSearchModalOpen(true)}
        onOpenPerfil={() => setModalPerfilOpen(true)}
        onAbrirAula={() => openModalAbrirAula()}
        aulaAberta={chamadas.some(c => c.turma_id === selectedTurmaId && c.status === 'aberta')}
        onIrParaChamada={() => setActiveTab('chamada')}
      />

      <GlobalSearchModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        alunos={alunos}
        turmas={turmas}
        professores={professores}
        turmaAlunos={turmaAlunos}
        onSelectTurma={handleSelectTurma}
        onSelectTab={setActiveTab}
      />

      {modalPerfilOpen && (
        <ModalMeuPerfil
          currentProfessor={currentProfessor}
          onClose={() => setModalPerfilOpen(false)}
          onSuccess={() => {
            toast('success', 'Perfil Atualizado', 'Por favor, faça login novamente para aplicar as alterações.');
            onLogout();
          }}
          notify={() => {}}
        />
      )}

      <div className="flex-1 flex max-w-7xl mx-auto w-full pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0 px-3 sm:px-4 lg:px-8">
        <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />

        <main className="flex-1 p-2 sm:p-4 lg:p-6 overflow-y-auto w-full">
          {activeTab === 'visao_geral' && (
            <PageErrorBoundary pageName="Visão Geral">
              <VisaoGeralPage
                turmas={turmas}
                selectedTurmaId={selectedTurmaId}
                alunos={alunos}
                turmaAlunos={turmaAlunos}
                chamadas={chamadas}
                presencas={presencas}
                notas={notas}
                atividades={atividades}
                onSelectTab={setActiveTab}
                onOpenModalNovaAula={() => openModalAbrirAula()}
              />
            </PageErrorBoundary>
          )}

          {activeTab === 'chamada' && (
            <PageErrorBoundary pageName="Chamada">
              <ChamadaPage
                turmas={turmas}
                selectedTurmaId={selectedTurmaId}
                disciplinas={disciplinas}
                professores={professores}
                atividades={atividades}
                alunos={alunos}
                turmaAlunos={turmaAlunos}
                presencas={presencas}
                atestados={atestados}
                chamadas={chamadas}
                currentProfessor={currentProfessor}
                onOpenModalNovaAula={() => openModalAbrirAula({categoria: 'pratica', subtipo: 'regular'})}
                onNavigateToTelao={(cId) => {
                  setTelaoChamadaId(cId);
                  setActiveTab('telao');
                }}
                soundEnabled={soundEnabled}
                onPresencasChange={refetchPresencas}
              />
            </PageErrorBoundary>
          )}

          {activeTab === 'notas' && (
            <PageErrorBoundary pageName="Notas">
              <NotasPage
                turmas={turmas}
                selectedTurmaId={selectedTurmaId}
                disciplinas={disciplinas}
                atividades={atividades}
                alunos={alunos}
                turmaAlunos={turmaAlunos}
                notas={notas}
              />
            </PageErrorBoundary>
          )}

          {activeTab === 'relatorios' && (
            <PageErrorBoundary pageName="Relatórios">
              <RelatoriosPage
                turmas={turmas}
                selectedTurmaId={selectedTurmaId}
                disciplinas={disciplinas}
                alunos={alunos}
                turmaAlunos={turmaAlunos}
                presencas={presencas}
                chamadas={chamadas}
                notas={notas}
                atividades={atividades}
                professores={professores}
                currentProfessor={currentProfessor}
                onPresencasChange={refetchPresencas}
              />
            </PageErrorBoundary>
          )}

          {activeTab === 'telao' && (
            <PageErrorBoundary pageName="Telão QR">
              <TelaoPage
                chamadaId={telaoChamadaId}
                turmas={turmas}
                disciplinas={disciplinas}
                alunos={alunos}
                turmaAlunos={turmaAlunos}
                presencas={presencas}
                atestados={atestados}
                chamadas={chamadas}
                currentProfessor={currentProfessor}
                onExit={() => setActiveTab('chamada')}
                onOpenModalNovaAula={() => openModalAbrirAula({categoria: 'pratica', subtipo: 'regular'})}
                soundEnabled={soundEnabled}
                onToggleSound={handleToggleSound}
                onSelectChamadaId={(cId) => setTelaoChamadaId(cId)}
              />
            </PageErrorBoundary>
          )}

          {activeTab === 'docentes' && (
            <PageErrorBoundary pageName="Docentes">
              <DocentesPage
                professores={professores}
                alunos={alunos}
                turmas={turmas}
                disciplinas={disciplinas}
                vinculos={vinculos}
                turmaAlunos={turmaAlunos}
                atestados={atestados}
                presencas={presencas}
                chamadas={chamadas}
                currentProfessor={currentProfessor}
                selectedTurmaId={selectedTurmaId}
                onSelectTurma={handleSelectTurma}
              />
            </PageErrorBoundary>
          )}

          {activeTab === 'ajustes' && (
            <PageErrorBoundary pageName="Ajustes">
              <AjustesPage
                turmas={turmas}
                selectedTurmaId={selectedTurmaId}
                disciplinas={disciplinas}
                professores={professores}
                atividades={atividades}
                soundEnabled={soundEnabled}
                onToggleSound={() => setSoundEnabled(!soundEnabled)}
                currentProfessor={currentProfessor}
              />
            </PageErrorBoundary>
          )}
        </main>
      </div>

      <ModalAbrirAula
        isOpen={modalAbrirAulaOpen}
        onClose={() => {
          setModalAbrirAulaOpen(false);
          setDefaultAulaParams(undefined);
        }}
        turmas={turmas}
        disciplinas={disciplinas}
        professores={professores}
        atividades={atividades}
        vinculos={vinculos}
        temasAula={temasAula}
        currentProfessor={currentProfessor}
        selectedTurmaId={selectedTurmaId}
        chamadas={chamadas}
        defaultCategoria={defaultAulaParams?.categoria}
        defaultSubtipo={defaultAulaParams?.subtipo}
        onContinuarChamada={(id) => {
          setTelaoChamadaId(id);
          setActiveTab('telao');
          setModalAbrirAulaOpen(false);
          setDefaultAulaParams(undefined);
        }}
        onRecarregar={() => {
          refetchDisciplinas();
          refetchTemas();
        }}
        onAbrirAula={handleAbrirAula}
      />

      <ModalAjuda
        isOpen={modalAjudaOpen}
        onClose={() => setModalAjudaOpen(false)}
      />
    </div>
  );
}

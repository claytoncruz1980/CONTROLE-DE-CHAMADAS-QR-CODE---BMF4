import React, { useState, useEffect, useCallback } from 'react';
import { isSupabaseConfigured, missingSupabaseVars, supabase } from './lib/supabase';
import { ErrorScreen } from './components/ErrorScreen';
import { InitialSetup } from './components/InitialSetup';
import { LoginScreen } from './components/LoginScreen';
import { Header } from './components/Header';
import { BottomNav, TabType } from './components/BottomNav';
import { ModalAbrirAula } from './components/ModalAbrirAula';
import { ModalAjuda } from './components/ModalAjuda';

import { ChamadaPage } from './pages/ChamadaPage';
import { NotasPage } from './pages/NotasPage';
import { RelatoriosPage } from './pages/RelatoriosPage';
import { TelaoPage } from './pages/TelaoPage';
import { DocentesPage } from './pages/DocentesPage';
import { AjustesPage } from './pages/AjustesPage';
import { PublicTelaoPage } from './pages/PublicTelaoPage';
import { StudentCheckinPage } from './pages/StudentCheckinPage';

import {
  useProfessores, useTurmas, useDisciplinas, useAlunos,
  useTurmaAlunos, useVinculos, useAtividades, useChamadas,
  usePresencas, useNotas, useAtestados
} from './data/repository';
import { dbOps } from './data/repository';
import { Professor } from './types/db';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function App() {
  if (!isSupabaseConfigured) {
    return <ErrorScreen missingVars={missingSupabaseVars} />;
  }

  // Handle URL paths for public telao or student checkin FIRST (before any hooks)
  const path = window.location.pathname;
  const searchParams = new URLSearchParams(window.location.search);
  const checkinToken = searchParams.get('t');
  const telaoKeyParam = searchParams.get('k');

  if (path.startsWith('/telao/') && telaoKeyParam) {
    const parts = path.split('/');
    const cId = parts[2];
    return <PublicTelaoPage chamadaId={cId} telaoKey={telaoKeyParam} />;
  }

  if (checkinToken) {
    return <StudentCheckinPage token={checkinToken} />;
  }

  return <PainelDocente />;
}

function PainelDocente() {
  const [session, setSession] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sistemaInit, setSistemaInit] = useState<boolean | null>(null);
  const [initLoading, setInitLoading] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  const [currentProfessor, setCurrentProfessor] = useState<Professor | null>(null);
  const [profLoading, setProfLoading] = useState(false);

  // Check if system is initialized (sistema_inicializado RPC)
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
      setSession(data?.session);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: any, newSession: any) => {
      setSession(newSession);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Fetch logged in professor record directly from DB by auth.uid()
  const fetchCurrentProfessor = useCallback(async (userId: string) => {
    try {
      setProfLoading(true);
      const { data, error } = await supabase
        .from('professores')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) throw error;

      if (!data || !data.ativo) {
        await supabase.auth.signOut();
        setCurrentProfessor(null);
        alert('Seu acesso foi removido ou desativado.');
      } else {
        setCurrentProfessor(data);
      }
    } catch (err: any) {
      console.error('Erro ao buscar professor logado:', err);
      setCurrentProfessor(null);
    } finally {
      setProfLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session?.user?.id) {
      fetchCurrentProfessor(session.user.id);
    } else {
      setCurrentProfessor(null);
    }
  }, [session, fetchCurrentProfessor]);

  if (initLoading || authLoading || profLoading) {
    return (
      <div className="min-h-screen bg-[var(--color-bg-app)] text-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-[var(--color-primary)]"></div>
      </div>
    );
  }

  if (initError) {
    return (
      <div className="min-h-screen bg-[var(--color-bg-app)] text-[#E6EDF7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[var(--color-surface)] border border-red-500/30 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-full flex items-center justify-center mx-auto">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-bold">Erro de Conexão com o Supabase</h1>
          <p className="text-xs text-[#8CA0BD]">{initError}</p>
          <button
            onClick={checkSistemaInit}
            className="py-2.5 px-6 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Tentar de novo</span>
          </button>
        </div>
      </div>
    );
  }

  // If system is not initialized, show InitialSetup (rule 1.2: only sistemaInit === false)
  if (sistemaInit === false) {
    return (
      <InitialSetup
        onSetupComplete={() => {
          setSistemaInit(true);
        }}
      />
    );
  }

  // If not logged in, show Login Screen
  if (!session || !currentProfessor) {
    return (
      <LoginScreen
        onLoginSuccess={() => {
          supabase.auth.getSession().then(({ data }: { data: { session: any } }) => {
            setSession(data?.session);
            if (data?.session?.user?.id) {
              fetchCurrentProfessor(data.session.user.id);
            }
          });
        }}
      />
    );
  }

  // Render Painel with key={currentProfessor.id} so everything reloads fresh on login
  return <Painel key={currentProfessor.id} professor={currentProfessor} />;
}

interface PainelProps {
  professor: Professor;
}

function Painel({ professor }: PainelProps) {
  const [activeTab, setActiveTab] = useState<TabType>('chamada');
  const [selectedTurmaId, setSelectedTurmaId] = useState<string>('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [modalAbrirAulaOpen, setModalAbrirAulaOpen] = useState(false);
  const [modalAjudaOpen, setModalAjudaOpen] = useState(false);
  const [telaoChamadaId, setTelaoChamadaId] = useState<string | undefined>(undefined);
  const [connectionStatus, setConnectionStatus] = useState<'synced' | 'reconnecting' | 'disconnected'>('synced');

  // Data hooks
  const { data: professores, refetch: refetchProfs } = useProfessores();
  const { data: turmas } = useTurmas();
  const { data: disciplinas } = useDisciplinas();
  const { data: alunos } = useAlunos();
  const { data: turmaAlunos } = useTurmaAlunos();
  const { data: vinculos } = useVinculos();
  const { data: atividades } = useAtividades();
  const { data: chamadas } = useChamadas();
  const { data: presencas } = usePresencas();
  const { data: notas } = useNotas();
  const { data: atestados } = useAtestados();

  // Check if current professor was deactivated or deleted in real time
  useEffect(() => {
    const profRecord = professores.find(p => p.id === professor.id);
    if (profRecord && !profRecord.ativo) {
      supabase.auth.signOut();
      alert('Seu acesso foi desativado por um administrador.');
    }
  }, [professores, professor.id]);

  // Connection monitoring
  useEffect(() => {
    let timeoutId: any;
    const handleOnline = () => {
      setConnectionStatus('synced');
    };
    const handleOffline = () => {
      setConnectionStatus('disconnected');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const channel = supabase.channel('system_status').subscribe((status: string) => {
      if (status === 'SUBSCRIBED') {
        if (navigator.onLine) setConnectionStatus('synced');
      } else if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR') {
        setConnectionStatus('reconnecting');
      } else if (status === 'CLOSED') {
        setConnectionStatus('disconnected');
      }
    });

    // Fallback timer if offline for 10s
    const checkInterval = setInterval(() => {
      if (!navigator.onLine) {
        setConnectionStatus('disconnected');
      }
    }, 5000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(checkInterval);
      supabase.removeChannel(channel);
    };
  }, []);

  // Set default selected turma when turmas load
  useEffect(() => {
    if (turmas.length > 0 && (!selectedTurmaId || !turmas.some(t => t.id === selectedTurmaId))) {
      setSelectedTurmaId(turmas[0].id);
    }
  }, [turmas, selectedTurmaId]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const handleAbrirAula = async (payload: any) => {
    const novaChamada = await dbOps.criarChamada(payload);
    if (novaChamada?.id) {
      setTelaoChamadaId(novaChamada.id);
    }
    setActiveTab('telao');
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg-app)] text-[#E6EDF7] font-sans antialiased flex flex-col">
      <Header
        currentProfessor={professor}
        turmas={turmas}
        selectedTurmaId={selectedTurmaId}
        onSelectTurma={setSelectedTurmaId}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled(!soundEnabled)}
        onOpenSettings={() => setActiveTab('ajustes')}
        onOpenHelp={() => setModalAjudaOpen(true)}
        onLogout={handleLogout}
        connectionStatus={connectionStatus}
        onSearchClick={() => setActiveTab('docentes')}
      />

      <div className="flex-1 flex max-w-7xl mx-auto w-full pb-20 lg:pb-0">
        <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          {activeTab === 'chamada' && (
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
              currentProfessor={professor}
              onOpenModalNovaAula={() => setModalAbrirAulaOpen(true)}
              onNavigateToTelao={(cId) => {
                setTelaoChamadaId(cId);
                setActiveTab('telao');
              }}
              soundEnabled={soundEnabled}
            />
          )}

          {activeTab === 'notas' && (
            <NotasPage
              turmas={turmas}
              selectedTurmaId={selectedTurmaId}
              disciplinas={disciplinas}
              atividades={atividades}
              alunos={alunos}
              turmaAlunos={turmaAlunos}
              notas={notas}
            />
          )}

          {activeTab === 'relatorios' && (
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
            />
          )}

          {activeTab === 'telao' && (
            <TelaoPage
              chamadaId={telaoChamadaId}
              turmas={turmas}
              selectedTurmaId={selectedTurmaId}
              disciplinas={disciplinas}
              alunos={alunos}
              turmaAlunos={turmaAlunos}
              presencas={presencas}
              chamadas={chamadas}
              onExit={() => setActiveTab('chamada')}
              soundEnabled={soundEnabled}
              onToggleSound={() => setSoundEnabled(!soundEnabled)}
              onSelectChamadaId={(cId) => setTelaoChamadaId(cId)}
            />
          )}

          {activeTab === 'docentes' && (
            <DocentesPage
              professores={professores}
              alunos={alunos}
              turmas={turmas}
              turmaAlunos={turmaAlunos}
              atestados={atestados}
              presencas={presencas}
              chamadas={chamadas}
              currentProfessor={professor}
              selectedTurmaId={selectedTurmaId}
            />
          )}

          {activeTab === 'ajustes' && (
            <AjustesPage
              turmas={turmas}
              selectedTurmaId={selectedTurmaId}
              disciplinas={disciplinas}
              professores={professores}
              atividades={atividades}
              alunos={alunos}
              chamadas={chamadas}
              presencas={presencas}
              notas={notas}
              atestados={atestados}
              soundEnabled={soundEnabled}
              onToggleSound={() => setSoundEnabled(!soundEnabled)}
              currentProfessor={professor}
            />
          )}
        </main>
      </div>

      <ModalAbrirAula
        isOpen={modalAbrirAulaOpen}
        onClose={() => setModalAbrirAulaOpen(false)}
        turmas={turmas}
        disciplinas={disciplinas}
        professores={professores}
        atividades={atividades}
        currentProfessor={professor}
        selectedTurmaId={selectedTurmaId}
        onAbrirAula={handleAbrirAula}
      />

      <ModalAjuda
        isOpen={modalAjudaOpen}
        onClose={() => setModalAjudaOpen(false)}
      />
    </div>
  );
}

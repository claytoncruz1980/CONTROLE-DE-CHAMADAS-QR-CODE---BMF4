import React, { useState, useEffect } from 'react';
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

export default function App() {
  if (!isSupabaseConfigured) {
    return <ErrorScreen missingVars={missingSupabaseVars} />;
  }

  const [session, setSession] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentProfessor, setCurrentProfessor] = useState<Professor | null>(null);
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

  // Handle URL paths for public telao or student checkin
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

  useEffect(() => {
    supabase.auth.getSession().then(({ data }: { data: any }) => {
      setSession(data?.session);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: any, newSession: any) => {
      setSession(newSession);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Update currentProfessor when session or professores list changes
  useEffect(() => {
    if (session?.user) {
      const prof = professores.find(p => p.id === session.user.id);
      if (prof) {
        setCurrentProfessor(prof);
      } else {
        // Fallback metadata
        setCurrentProfessor({
          id: session.user.id,
          nome: session.user.user_metadata?.nome || 'Professor',
          email: session.user.email || '',
          papel: session.user.user_metadata?.papel || 'professor',
          ativo: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }
    } else {
      setCurrentProfessor(null);
    }
  }, [session, professores]);

  // Set default selected turma when turmas load
  useEffect(() => {
    if (turmas.length > 0 && !selectedTurmaId) {
      setSelectedTurmaId(turmas[0].id);
    }
  }, [turmas, selectedTurmaId]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#050B1E] text-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-[#00BFA6]"></div>
      </div>
    );
  }

  // If no professors in database, show Initial Setup
  if (professores.length === 0) {
    return <InitialSetup onSetupComplete={() => refetchProfs()} />;
  }

  // If not logged in, show Login Screen
  if (!session) {
    return <LoginScreen onLoginSuccess={() => refetchProfs()} />;
  }

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setCurrentProfessor(null);
  };

  const handleAbrirAula = async (payload: any) => {
    await dbOps.criarChamada(payload);
    setActiveTab('telao');
  };

  return (
    <div className="min-h-screen bg-[#050B1E] text-[#E6EDF7] font-sans antialiased flex flex-col">
      <Header
        currentProfessor={currentProfessor}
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

      <div className="flex-1 flex max-w-7xl mx-auto w-full">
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
              currentProfessor={currentProfessor}
              onOpenModalNovaAula={() => setModalAbrirAulaOpen(true)}
              onNavigateToTelao={() => setActiveTab('telao')}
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
              disciplinas={disciplinas}
              alunos={alunos}
              turmaAlunos={turmaAlunos}
              presencas={presencas}
              chamadas={chamadas}
              onExit={() => setActiveTab('chamada')}
              soundEnabled={soundEnabled}
              onToggleSound={() => setSoundEnabled(!soundEnabled)}
            />
          )}

          {activeTab === 'docentes' && (
            <DocentesPage
              professores={professores}
              alunos={alunos}
              turmas={turmas}
              turmaAlunos={turmaAlunos}
              atestados={atestados}
              currentProfessor={currentProfessor}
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
              soundEnabled={soundEnabled}
              onToggleSound={() => setSoundEnabled(!soundEnabled)}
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
        currentProfessor={currentProfessor}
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

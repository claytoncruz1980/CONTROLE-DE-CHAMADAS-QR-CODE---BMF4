import React, { useState, useEffect } from 'react';
import { Turma, Professor } from '../types/db';
import { BotaoInstalarCabecalho } from './InstalarApp';
import { Clock, Volume2, VolumeX, LogOut, Settings, HelpCircle, Search, ChevronDown, User } from 'lucide-react';

interface HeaderProps {
  currentProfessor: Professor | null;
  turmas: Turma[];
  selectedTurmaId: string;
  onSelectTurma: (id: string) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onLogout: () => void;
  connectionStatus: 'synced' | 'reconnecting' | 'disconnected';
  onSearchClick: () => void;
  onOpenPerfil?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentProfessor,
  turmas,
  selectedTurmaId,
  onSelectTurma,
  soundEnabled,
  onToggleSound,
  onOpenSettings,
  onOpenHelp,
  onLogout,
  connectionStatus,
  onSearchClick,
  onOpenPerfil,
}) => {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const initials = currentProfessor?.nome
    ? currentProfessor.nome.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()
    : 'DOC';

  const statusColor =
    connectionStatus === 'synced'
      ? 'bg-emerald-500'
      : connectionStatus === 'reconnecting'
      ? 'bg-amber-500 animate-pulse'
      : 'bg-red-500';

  const statusText =
    connectionStatus === 'synced'
      ? 'Sincronizado'
      : connectionStatus === 'reconnecting'
      ? 'Reconectando'
      : 'Sem conexão';

  return (
    <header className="bg-[var(--color-bg-header)] border-b border-white/10 text-[#E6EDF7] sticky top-0 z-40 w-full overflow-hidden pt-[env(safe-area-inset-top)]">
      <div className="max-w-7xl mx-auto px-2 sm:px-4 py-2 space-y-2">
        {/* Row 1: Title, Datador */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-black text-lg text-[var(--color-primary)] whitespace-nowrap">CHAMADA MEDICINA - BMF4</span>
          </div>

          <div className="flex items-center shrink-0">
            {/* Clock/Date/Status */}
            <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--color-surface)] border border-white/5 text-[10px] font-mono">
              <Clock className="w-3 h-3 text-[var(--color-primary)]" />
              <span className="whitespace-nowrap">{time.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} • {time.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          </div>
        </div>

        {/* Row 2: Professor, Turma, Sound, Logout, Settings, Help */}
        <div className="flex items-center justify-between gap-2">
          <button onClick={onOpenPerfil} className="flex items-center gap-2 bg-[var(--color-surface)] border border-white/5 rounded-xl px-2 py-1 hover:bg-white/5 transition-colors">
            <div className="w-5 h-5 rounded bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-[10px] flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="text-[10px] text-left">
              <div className="font-bold text-white truncate">{currentProfessor?.nome || 'Docente'}</div>
            </div>
          </button>

          <div className="flex items-center gap-1">
            <div className="relative">
              <select
                value={selectedTurmaId}
                onChange={(e) => onSelectTurma(e.target.value)}
                className="appearance-none bg-[var(--color-surface)] border border-white/10 text-white text-[10px] font-medium rounded-lg pl-2 pr-6 py-1 focus:outline-none cursor-pointer"
              >
                {turmas.length === 0 && <option value="">Nenhuma</option>}
                {turmas.slice().sort((a, b) => a.nome.localeCompare(b.nome)).map(t => (
                  <option key={t.id} value={t.id}>{t.nome}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-1 top-1.5 w-3 h-3 text-[#8CA0BD] pointer-events-none" />
            </div>

            <BotaoInstalarCabecalho />

            <button onClick={onSearchClick} className="p-2 rounded-lg bg-[var(--color-surface)] border border-white/5 text-[#8CA0BD] hover:text-white" title="Busca Global / Alunos">
              <Search className="w-4 h-4" />
            </button>

            <button onClick={onToggleSound} className={`p-1.5 rounded-lg border transition-colors ${soundEnabled ? 'bg-[var(--color-primary)]/10 border-[var(--color-primary)]/30 text-[var(--color-primary)]' : 'bg-[var(--color-surface)] border-white/5 text-[#8CA0BD]'}`}>
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            <button onClick={onOpenSettings} className="p-1.5 rounded-lg bg-[var(--color-surface)] border border-white/5 text-[#8CA0BD] hover:text-white" title="Ajustes">
              <Settings className="w-3.5 h-3.5" />
            </button>
            <button onClick={onOpenHelp} className="p-1.5 rounded-lg bg-[var(--color-surface)] border border-white/5 text-[#8CA0BD] hover:text-white" title="Ajuda">
              <HelpCircle className="w-3.5 h-3.5" />
            </button>

            <button onClick={onLogout} className="p-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400" title="Sair">
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

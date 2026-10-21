import React, { useState, useEffect } from 'react';
import { Turma, Professor } from '../types/db';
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
    <header className="bg-[var(--color-bg-header)] border-b border-white/10 text-[#E6EDF7] sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 py-3 space-y-3">
        {/* Row 1 */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[var(--color-primary)] to-[var(--color-primary-2)] flex items-center justify-center shadow-md">
              <img src="/logo.png" alt="BMF4 Logo" className="w-5 h-5 object-contain" onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }} />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold tracking-tight text-base sm:text-lg">MEDICINA</span>
              <span className="text-[var(--color-primary)] font-extrabold tracking-tight text-base sm:text-lg">• BMF4</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            {/* Clock */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--color-surface)] border border-white/5 text-xs font-mono">
              <Clock className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>{time.toLocaleTimeString('pt-BR')}</span>
            </div>

            {/* Connection Status */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--color-surface)] border border-white/5 text-xs">
              <span className={`w-2 h-2 rounded-full ${statusColor}`} />
              <span className="hidden sm:inline text-[#8CA0BD] text-[11px]">{statusText}</span>
            </div>

            {/* Search */}
            <button
              onClick={onSearchClick}
              className="p-2 rounded-xl bg-[var(--color-surface)] border border-white/5 text-[#8CA0BD] hover:text-white hover:bg-white/5 transition-colors"
              title="Busca Global / Alunos"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Meu Perfil */}
            {onOpenPerfil && (
              <button
                onClick={onOpenPerfil}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--color-surface)] border border-white/5 text-xs text-[var(--color-primary)] hover:bg-white/5 transition-colors font-medium"
                title="Meu Perfil"
              >
                <User className="w-4 h-4" />
                <span className="hidden sm:inline">Meu Perfil</span>
              </button>
            )}

            {/* Settings */}
            <button
              onClick={onOpenSettings}
              className="p-2 rounded-xl bg-[var(--color-surface)] border border-white/5 text-[#8CA0BD] hover:text-white hover:bg-white/5 transition-colors"
              title="Ajustes"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Help */}
            <button
              onClick={onOpenHelp}
              className="p-2 rounded-xl bg-[var(--color-surface)] border border-white/5 text-[#8CA0BD] hover:text-white hover:bg-white/5 transition-colors"
              title="Guia Rápido"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Row 2 */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 bg-[var(--color-surface)] border border-white/5 rounded-2xl px-3 py-1.5">
            <div className="w-7 h-7 rounded-lg bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs flex items-center justify-center">
              {initials}
            </div>
            <div className="text-xs">
              <div className="text-[10px] text-[#8CA0BD] uppercase tracking-wider font-semibold">PROFESSOR</div>
              <div className="font-bold text-white truncate max-w-[140px] sm:max-w-[200px]">
                {currentProfessor?.nome || 'Docente'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Turma Selector */}
            <div className="relative">
              <select
                value={selectedTurmaId}
                onChange={(e) => onSelectTurma(e.target.value)}
                className="appearance-none bg-[var(--color-surface)] border border-white/10 text-white text-xs font-medium rounded-xl pl-3 pr-8 py-2 focus:outline-none focus:border-[var(--color-primary)] cursor-pointer"
              >
                {turmas.length === 0 && <option value="">Nenhuma turma cadastrada</option>}
                {turmas.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.nome} ({t.semestre})
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-[#8CA0BD] pointer-events-none" />
            </div>

            {/* Sound Toggle */}
            <button
              onClick={onToggleSound}
              className={`p-2 rounded-xl border transition-colors ${
                soundEnabled
                  ? 'bg-[var(--color-primary)]/10 border-[var(--color-primary)]/30 text-[var(--color-primary)]'
                  : 'bg-[var(--color-surface)] border-white/5 text-[#8CA0BD]'
              }`}
              title={soundEnabled ? 'Som ligado' : 'Som desligado'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* Logout */}
            <button
              onClick={onLogout}
              className="p-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 transition-colors"
              title="Sair do Sistema"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

import React, { useState, useEffect } from 'react';
import { Turma, Professor } from '../types/db';
import { BotaoInstalarCabecalho } from './InstalarApp';
import { Clock, Calendar, Volume2, VolumeX, LogOut, Settings, HelpCircle, Search, ChevronDown, User, ShieldCheck } from 'lucide-react';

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

  const selectedTurma = turmas.find(t => t.id === selectedTurmaId);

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
    <header className="bg-[var(--color-bg-header)] border-b border-white/15 text-[#E6EDF7] sticky top-0 z-40 w-full overflow-hidden pt-[env(safe-area-inset-top)] shadow-lg">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 space-y-3">
        {/* Row 1: Title & Prominent Date/Clock */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <span className="font-black text-lg sm:text-xl text-[var(--color-primary)] tracking-wide whitespace-nowrap">
              CHAMADA MEDICINA - BMF4
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Prominent Date & Clock */}
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-[var(--color-surface)] border border-white/10 text-xs sm:text-sm font-mono font-bold text-[var(--color-primary)] shadow-md">
              <Calendar className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
              <span>{time.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}</span>
              <span className="text-white/30">•</span>
              <Clock className="w-4 h-4 text-[var(--color-primary)] shrink-0 ml-1" />
              <span>{time.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
            </div>
          </div>
        </div>

        {/* Row 2: Rich Summary Info (Turma, Semester, Docente, Status) & Actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-white/10">
          
          {/* Rich Summary Badges */}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <button
              onClick={onOpenPerfil}
              className="flex items-center gap-2 bg-[var(--color-surface)] border border-white/10 rounded-xl px-3 py-1.5 hover:bg-white/5 transition-colors shadow-sm"
              title="Meu Perfil"
            >
              <div className="w-5 h-5 rounded-md bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-[10px] flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="text-left">
                <div className="font-bold text-white text-[11px] truncate max-w-[140px]">{currentProfessor?.nome || 'Docente'}</div>
              </div>
            </button>

            {/* Turma Badge */}
            <div className="flex items-center gap-1.5 bg-[var(--color-surface)] border border-white/10 rounded-xl px-3 py-1.5 text-white font-medium shadow-sm">
              <span className="text-[#8CA0BD] text-[10px] uppercase font-semibold">Turma:</span>
              <div className="relative">
                <select
                  value={selectedTurmaId}
                  onChange={(e) => onSelectTurma(e.target.value)}
                  className="appearance-none bg-transparent text-white text-xs font-bold pl-1 pr-5 py-0 focus:outline-none cursor-pointer"
                >
                  {turmas.length === 0 && <option value="">Nenhuma</option>}
                  {turmas.slice().sort((a, b) => a.nome.localeCompare(b.nome)).map(t => (
                    <option key={t.id} value={t.id} className="bg-[#0F1B33] text-white">
                      {t.nome} ({t.semestre})
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-0 top-1 w-3.5 h-3.5 text-[var(--color-primary)] pointer-events-none" />
              </div>
            </div>

            {/* Connection Status Badge */}
            <div className="hidden sm:flex items-center gap-1.5 bg-[var(--color-surface)] border border-white/10 rounded-xl px-3 py-1.5 text-[11px] text-[#8CA0BD]">
              <span className={`w-2 h-2 rounded-full ${statusColor}`} />
              <span className="font-medium text-white">{statusText}</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <BotaoInstalarCabecalho />

            <button
              onClick={onSearchClick}
              className="p-2 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[#8CA0BD] hover:text-white hover:bg-white/5 transition-colors shadow-sm"
              title="Busca Global / Alunos"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              onClick={onToggleSound}
              className={`p-2 rounded-xl border transition-colors shadow-sm ${
                soundEnabled
                  ? 'bg-[var(--color-primary)]/15 border-[var(--color-primary)]/40 text-[var(--color-primary)]'
                  : 'bg-[var(--color-surface)] border-white/10 text-[#8CA0BD]'
              }`}
              title={soundEnabled ? 'Som ligado' : 'Som desligado'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              onClick={onOpenSettings}
              className="p-2 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[#8CA0BD] hover:text-white hover:bg-white/5 transition-colors shadow-sm"
              title="Ajustes"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              onClick={onOpenHelp}
              className="p-2 rounded-xl bg-[var(--color-surface)] border border-white/5 text-[#8CA0BD] hover:text-white hover:bg-white/5 transition-colors shadow-sm"
              title="Guia Rápido"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <button
              onClick={onLogout}
              className="p-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 transition-colors shadow-sm"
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

import React, { useState, useEffect } from 'react';
import { Turma, Professor } from '../types/db';
import { BotaoInstalarCabecalho } from './InstalarApp';
import { Clock, Calendar, Volume2, VolumeX, LogOut, Settings, HelpCircle, Search, ChevronDown } from 'lucide-react';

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

  return (
    <header className="bg-[var(--color-bg-header)] border-b border-white/15 text-[#E6EDF7] sticky top-0 z-40 w-full overflow-hidden pt-[env(safe-area-inset-top)] shadow-lg">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 space-y-2">
        
        {/* Row 1: Title & Date/Clock */}
        <div className="flex items-center justify-between gap-2">
          <span className="font-black text-base sm:text-xl text-[var(--color-primary)] tracking-wide whitespace-nowrap">
            CHAMADA MEDICINA - BMF4
          </span>
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[10px] sm:text-sm font-mono font-bold text-white shadow-sm">
            <Calendar className="w-3 h-3 text-[var(--color-primary)]" />
            <span>{time.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span>
            <span className="text-white/30">•</span>
            <Clock className="w-3 h-3 text-[var(--color-primary)]" />
            <span>{time.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        </div>

        {/* Row 2: Professor, Turma (Fixed Height h-9) */}
        <div className="flex items-center gap-2 h-9">
          <button
            onClick={onOpenPerfil}
            className="flex items-center gap-2 bg-[var(--color-surface)] border border-white/10 rounded-xl px-3 h-full hover:bg-white/5 transition-colors shadow-sm flex-1"
            title="Meu Perfil"
          >
            <div className="w-5 h-5 rounded-md bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-[10px] flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="text-left font-bold text-white text-[11px] truncate">
              {currentProfessor?.nome || 'Docente'}
            </div>
          </button>

          <div className="flex items-center gap-1.5 bg-[var(--color-surface)] border border-white/10 rounded-xl px-3 h-full text-white font-medium shadow-sm flex-1">
            <span className="text-[#8CA0BD] text-[10px] uppercase font-semibold whitespace-nowrap">Turma:</span>
            <div className="relative w-full">
              <select
                value={selectedTurmaId}
                onChange={(e) => onSelectTurma(e.target.value)}
                className="appearance-none bg-transparent text-white text-[11px] font-bold pl-1 pr-5 py-0 focus:outline-none cursor-pointer w-full"
              >
                {turmas.length === 0 && <option value="">Nenhuma</option>}
                {turmas.slice().sort((a, b) => a.nome.localeCompare(b.nome)).map(t => (
                  <option key={t.id} value={t.id} className="bg-[#0F1B33] text-white">
                    {t.nome}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-0 top-1 w-3.5 h-3.5 text-[var(--color-primary)] pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Row 3: Actions (Hidden on mobile, md:flex) */}
        <div className="flex items-center justify-between pt-1 border-t border-white/10 md:hidden">
          <BotaoInstalarCabecalho />
        </div>
        <div className="hidden md:flex items-center gap-1.5 justify-between pt-1 border-t border-white/10">
          <BotaoInstalarCabecalho />
          <div className="flex items-center gap-1.5">
            <button onClick={onSearchClick} className="p-2 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[#8CA0BD] hover:text-white transition-colors shadow-sm" title="Busca">
              <Search className="w-4 h-4" />
            </button>
            <button onClick={onToggleSound} className={`p-2 rounded-xl border transition-colors shadow-sm ${soundEnabled ? 'bg-[var(--color-primary)]/15 border-[var(--color-primary)]/40 text-[var(--color-primary)]' : 'bg-[var(--color-surface)] border-white/10 text-[#8CA0BD]'}`} title="Som">
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button onClick={onOpenSettings} className="p-2 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[#8CA0BD] hover:text-white transition-colors shadow-sm" title="Ajustes">
              <Settings className="w-4 h-4" />
            </button>
            <button onClick={onOpenHelp} className="p-2 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[#8CA0BD] hover:text-white transition-colors shadow-sm" title="Ajuda">
              <HelpCircle className="w-4 h-4" />
            </button>
            <button onClick={onLogout} className="p-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 transition-colors shadow-sm" title="Sair">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

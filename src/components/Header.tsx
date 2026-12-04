import React, { useState, useEffect } from 'react';
import { Turma, Professor } from '../types/db';
import { BotaoInstalarCabecalho } from './InstalarApp';
import { Clock, Calendar, Volume2, VolumeX, LogOut, HelpCircle, Search, ChevronDown, MoreVertical, Settings, Play } from 'lucide-react';
import { isChromebook } from '../lib/pwa';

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
  onAbrirAula?: () => void;
  aulaAberta?: boolean;
  onIrParaChamada?: () => void;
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
  onAbrirAula,
  aulaAberta,
  onIrParaChamada,
}) => {
  const [time, setTime] = useState(new Date());
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    const updateTime = () => setTime(new Date());
    const timer = setInterval(updateTime, 1000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        updateTime();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const initials = currentProfessor?.nome
    ? currentProfessor.nome.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()
    : 'DOC';

  const handleLogout = () => {
    onLogout();
  };

  const chromeBook = isChromebook();

  return (
    <header className="bg-[var(--color-bg-header)] border-b border-white/15 text-[#E6EDF7] sticky top-0 z-40 w-full pt-[env(safe-area-inset-top)] shadow-lg">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 space-y-2 max-lg:space-y-1.5 max-lg:py-1.5">
        
        {/* MOBILE HEADER (< 768px): Exactly 2 clear lines using grid */}
        {!chromeBook && (
          <div className="md:hidden space-y-2">
            {/* Line 1: Title + Date/Clock */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img src="/icons/icon-192.png" alt="BMF4 Neuro" className="w-6 h-6 rounded-md object-contain shrink-0 shadow-sm" />
                <span className="font-black text-sm text-[var(--color-primary)] tracking-wide truncate">
                  BMF4 NEURO
                </span>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[10px] font-mono font-bold text-white shadow-sm shrink-0">
                <Calendar className="w-3 h-3 text-[var(--color-primary)]" />
                <span>{time.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span>
                <span className="text-white/30">•</span>
                <Clock className="w-3 h-3 text-[var(--color-primary)]" />
                <span>{time.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            </div>

            {/* Line 2: Professor + Turma + Actions in a grid */}
            <div className="grid grid-cols-12 gap-1.5 items-center">
              {/* Professor / Perfil */}
              <button
                onClick={onOpenPerfil}
                className="col-span-6 flex items-center gap-1.5 bg-[var(--color-surface)] border border-white/10 rounded-xl px-2.5 h-11 hover:bg-white/5 transition-colors shadow-sm min-w-0"
                title="Meu Perfil"
              >
                <div className="w-5 h-5 rounded-md bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-[10px] flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="text-left font-semibold text-white text-xs truncate w-full">
                  {currentProfessor?.nome || 'Docente'}
                </div>
              </button>

              {/* Turma Selector */}
              <div className="col-span-6 flex items-center gap-1 bg-[var(--color-surface)] border border-white/10 rounded-xl px-2.5 h-11 text-white font-semibold shadow-sm min-w-0">
                <span className="text-[#8CA0BD] text-[10px] uppercase font-semibold shrink-0">Turma:</span>
                <div className="relative w-full min-w-0">
                  <select
                    value={selectedTurmaId}
                    onChange={(e) => onSelectTurma(e.target.value)}
                    className="appearance-none bg-transparent text-white text-xs font-bold pl-0.5 pr-5 py-0 focus:outline-none cursor-pointer w-full truncate"
                  >
                    {turmas.length === 0 && <option value="">Nenhuma</option>}
                    {turmas.slice().sort((a, b) => (a.nome || '').localeCompare(b.nome || '')).map(t => (
                      <option key={t.id} value={t.id} className="bg-[#0F1B33] text-white">
                        {t.nome}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-0 top-1.5 w-3.5 h-3.5 text-[var(--color-primary)] pointer-events-none" />
                </div>
              </div>

              {/* Row 3 buttons: Search, Logout, Menu, Abrir Aula */}
              <div className="col-span-12 flex items-center gap-1.5 pt-0.5">
                <button
                  onClick={onSearchClick}
                  className="min-w-[44px] min-h-[44px] p-2.5 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[#8CA0BD] hover:text-white flex items-center justify-center shrink-0 shadow-sm"
                  title="Busca"
                >
                  <Search className="w-4 h-4" />
                </button>

                <button
                  onClick={handleLogout}
                  className="min-w-[44px] min-h-[44px] p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center shrink-0 shadow-sm"
                  title="Sair"
                >
                  <LogOut className="w-4 h-4" />
                </button>

                {/* Three dots menu */}
                <div className="relative shrink-0">
                  <button
                    onClick={() => setIsMenuOpen(!isMenuOpen)}
                    className="min-w-[44px] min-h-[44px] p-2.5 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[#8CA0BD] hover:text-white flex items-center justify-center shadow-sm"
                    title="Mais Opções"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                  {isMenuOpen && (
                    <div className="absolute left-0 mt-2 w-48 bg-[var(--color-surface)] border border-white/10 rounded-xl shadow-2xl z-50 p-1.5 space-y-1">
                      <button
                        onClick={() => { onToggleSound(); setIsMenuOpen(false); }}
                        className="w-full text-left px-3 py-2.5 text-xs text-white hover:bg-white/5 rounded-lg flex items-center gap-2.5"
                      >
                        {soundEnabled ? <Volume2 className="w-4 h-4 text-[var(--color-primary)]" /> : <VolumeX className="w-4 h-4 text-gray-400" />}
                        <span>Som: {soundEnabled ? 'Ligado' : 'Desligado'}</span>
                      </button>
                      <button
                        onClick={() => { onOpenSettings(); setIsMenuOpen(false); }}
                        className="w-full text-left px-3 py-2.5 text-xs text-white hover:bg-white/5 rounded-lg flex items-center gap-2.5"
                      >
                        <Settings className="w-4 h-4 text-[var(--color-primary)]" />
                        <span>Ajustes</span>
                      </button>
                      <button
                        onClick={() => { onOpenHelp(); setIsMenuOpen(false); }}
                        className="w-full text-left px-3 py-2.5 text-xs text-white hover:bg-white/5 rounded-lg flex items-center gap-2.5"
                      >
                        <HelpCircle className="w-4 h-4 text-[var(--color-primary)]" />
                        <span>Ajuda</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Abrir aula button */}
                <button
                  disabled={!selectedTurmaId || turmas.length === 0}
                  onClick={aulaAberta ? onIrParaChamada : onAbrirAula}
                  className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold shadow-sm hover:opacity-95 transition-all min-h-[44px] shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${
                    aulaAberta
                      ? 'bg-transparent border border-emerald-500/50 text-emerald-400'
                      : 'bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#0b1329]'
                  }`}
                >
                  {aulaAberta ? (
                    <>
                      <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                      <span>Aula aberta</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>Abrir aula</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* DESKTOP HEADER (768px+ or Chromebook): Single line */}
        <div className={`items-center justify-between gap-4 py-1 ${chromeBook ? 'flex' : 'hidden md:flex'}`}>
          {/* Left: Title */}
          <div className="flex items-center gap-2.5">
            <img src="/icons/icon-192.png" alt="BMF4 Neuro" className="w-7 h-7 rounded-lg object-contain shrink-0 shadow-md shadow-emerald-500/20" />
            <span className="font-black text-lg text-[var(--color-primary)] tracking-wide whitespace-nowrap">
              BMF4 NEURO
            </span>
          </div>

          {/* Center: Professor & Turma Selector side by side */}
          <div className="flex items-center gap-3 h-9">
            <button
              onClick={onOpenPerfil}
              className="flex items-center gap-2 bg-[var(--color-surface)] border border-white/10 rounded-xl px-3 h-full hover:bg-white/5 transition-colors shadow-sm"
              title="Meu Perfil"
            >
              <div className="w-5 h-5 rounded-md bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-[10px] flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="text-left font-bold text-white text-xs truncate">
                {currentProfessor?.nome || 'Docente'}
              </div>
            </button>

            <div className="flex items-center gap-1.5 bg-[var(--color-surface)] border border-white/10 rounded-xl px-3 h-full text-white font-medium shadow-sm lg:min-w-[9rem]">
              <span className="text-[#8CA0BD] text-[10px] uppercase font-semibold whitespace-nowrap">Turma:</span>
              <div className="relative w-full">
                <select
                  value={selectedTurmaId}
                  onChange={(e) => onSelectTurma(e.target.value)}
                  className="appearance-none bg-transparent text-white text-[11px] font-semibold pl-1 pr-5 py-0 focus:outline-none cursor-pointer w-full lg:text-sm lg:font-semibold"
                >
                  {turmas.length === 0 && <option value="">Nenhuma</option>}
                  {turmas.slice().sort((a, b) => (a.nome || '').localeCompare(b.nome || '')).map(t => (
                    <option key={t.id} value={t.id} className="bg-[#0F1B33] text-white">
                      {t.nome} ({t.semestre})
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-0 top-1 w-3 h-3 text-[var(--color-primary)] pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Right: Date/Time & Icons (Search, Sound, Help, Logout - No Ajustes) */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-surface)] border border-white/10 text-xs font-mono font-bold text-white shadow-sm">
              <Calendar className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>{time.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span>
              <span className="text-white/30">•</span>
              <Clock className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>{time.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>

            <BotaoInstalarCabecalho />
            <button onClick={onSearchClick} className="p-2 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[#8CA0BD] hover:text-white transition-colors shadow-sm" title="Busca">
              <Search className="w-4 h-4" />
            </button>
            <button onClick={onToggleSound} className={`p-2 rounded-xl border transition-colors shadow-sm ${soundEnabled ? 'bg-[var(--color-primary)]/15 border-[var(--color-primary)]/40 text-[var(--color-primary)]' : 'bg-[var(--color-surface)] border-white/10 text-[#8CA0BD]'}`} title="Som">
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              onClick={onOpenHelp}
              className="px-2.5 py-1.5 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[#8CA0BD] hover:text-white hover:border-[var(--color-primary)]/40 transition-colors shadow-sm flex items-center gap-1.5 text-xs font-semibold"
              title="Guia Rápido de Uso"
            >
              <HelpCircle className="w-4 h-4 text-[var(--color-primary)]" />
              <span className="hidden xl:inline">Guia Rápido</span>
            </button>
            <button onClick={handleLogout} className="p-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 transition-colors shadow-sm" title="Sair">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

      </div>
    </header>
  );
};

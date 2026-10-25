import React, { useState, useEffect } from 'react';

export const SplashScreen: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      onComplete();
    }, 2400);
    return () => clearTimeout(timer);
  }, [onComplete]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050a18] overflow-hidden select-none">
      {/* Background with user's neuro anatomy desktop backdrop */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-90 transition-opacity duration-1000"
        style={{ backgroundImage: `url('/fundos/fundo_desktop_hero.png')` }}
      />
      {/* Subtle bottom and vignette gradient overlay for depth */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#040814] via-[#040814]/30 to-[#040814]/50" />

      {/* Center content matching preview */}
      <div className="relative z-10 flex flex-col items-center animate-in fade-in zoom-in-95 duration-700">
        {/* Squircle App Icon with Teal Glow Halo */}
        <div className="relative mb-5">
          <div className="absolute -inset-3 bg-cyan-400/25 rounded-[36px] blur-xl opacity-80 animate-pulse" />
          <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-[28px] bg-[#070e1e] p-1.5 shadow-[0_0_35px_rgba(20,184,166,0.45)] border border-cyan-400/30 flex items-center justify-center overflow-hidden">
            <img 
              src="/icon.png" 
              alt="BMF4 Logo" 
              className="w-full h-full object-contain drop-shadow-[0_0_20px_rgba(34,211,238,0.7)]" 
            />
          </div>
        </div>

        {/* Brand Typography */}
        <h1 className="text-4xl sm:text-5xl font-black text-white tracking-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]">
          BMF4
        </h1>
        <p className="text-[#38bdf8] text-xs sm:text-sm font-bold tracking-[0.28em] uppercase mt-1.5 drop-shadow-[0_0_10px_rgba(56,189,248,0.5)]">
          SISTEMA NERVOSO
        </p>
        <p className="text-[#8ca0bd] text-xs font-medium tracking-wider mt-1.5">
          Medicina &bull; Uninove
        </p>

        {/* Subtle Loading Pulse */}
        <div className="mt-8 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  );
};


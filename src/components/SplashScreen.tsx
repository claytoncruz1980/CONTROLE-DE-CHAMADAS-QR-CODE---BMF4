import React, { useState, useEffect } from 'react';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [fadingOut, setFadingOut] = useState(false);
  const [removed, setRemoved] = useState(false);

  useEffect(() => {
    // Total duration ~1.5s: start fade out at 1200ms, complete removal at 1500ms
    const fadeTimer = setTimeout(() => {
      setFadingOut(true);
    }, 1200);

    const completeTimer = setTimeout(() => {
      setRemoved(true);
      onComplete();
    }, 1500);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(completeTimer);
    };
  }, [onComplete]);

  if (removed) return null;

  return (
    <div 
      className={`fixed inset-0 z-[99999] flex flex-col items-center justify-center bg-[#02081a] overflow-hidden select-none transition-opacity duration-300 ${
        fadingOut ? 'animate-splash-out opacity-0 pointer-events-none' : 'animate-splash-in opacity-100'
      }`}
    >
      {/* Background Brain Image (Cover, centered, with 1.00 to 1.05 zoom on bg only) */}
      <div 
        className="absolute inset-0 w-full h-full object-cover bg-cover bg-center bg-no-repeat animate-splash-bg"
        style={{ backgroundImage: `url('/brain-splash.png')` }}
      />
      
      {/* Dark overlay for readability (55% opacity #02081a) */}
      <div className="absolute inset-0 bg-[#02081a]/55" />

      {/* Center content in normal flow, no absolute positioning behind icon */}
      <div className="relative z-10 flex flex-col items-center text-center px-4">
        {/* App Icon: 112x112px, rounded-26px, overflow hidden, subtle teal shadow */}
        <div 
          className="w-[112px] h-[112px] rounded-[26px] overflow-hidden bg-[#061025] border border-[#14b8a6]/40 shadow-[0_0_24px_rgba(20,184,166,0.4)] flex items-center justify-center shrink-0"
        >
          <img 
            src="/icons/icon-192.png" 
            alt="BMF4 Neuro Logo" 
            className="w-full h-full object-cover" 
          />
        </div>

        {/* Title: BMF4 Neuro */}
        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight mt-5">
          BMF4 Neuro
        </h1>

        {/* Subtitle: MEDICINA · SISTEMA NERVOSO */}
        <p className="text-xs sm:text-sm font-bold tracking-[0.25em] uppercase text-[#14b8a6] mt-1.5">
          MEDICINA · SISTEMA NERVOSO
        </p>

        {/* Loading Dots */}
        <div className="mt-4 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#14b8a6] animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-1.5 h-1.5 rounded-full bg-[#14b8a6] animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-1.5 h-1.5 rounded-full bg-[#14b8a6] animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';

export const SplashScreen: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      onComplete();
    }, 2500);
    return () => clearTimeout(timer);
  }, [onComplete]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1329]/90 backdrop-blur-md">
      <div className="text-center animate-in fade-in zoom-in duration-700 p-8 rounded-3xl bg-[#0b1329]/80 border border-cyan-500/20 shadow-2xl shadow-cyan-950/50 max-w-sm mx-4">
        <img src="/icon.png" alt="BMF4" className="w-24 h-24 mx-auto mb-6 object-contain drop-shadow-[0_0_25px_rgba(56,189,248,0.5)]" />
        <h1 className="text-3xl font-extrabold text-white mb-2 tracking-tight">BMF4</h1>
        <p className="text-[#38bdf8] tracking-widest uppercase text-xs font-semibold">Sistema Nervoso &bull; Medicina Uninove</p>
      </div>
    </div>
  );
};

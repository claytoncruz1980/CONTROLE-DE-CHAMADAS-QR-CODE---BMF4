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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1329]">
      <div className="text-center animate-in fade-in zoom-in duration-1000">
        <img src="/logo.png" alt="BMF4" className="w-24 h-24 mx-auto mb-6 object-contain" />
        <h1 className="text-3xl font-bold text-white mb-2">BMF4</h1>
        <p className="text-[var(--color-primary)] tracking-widest uppercase text-sm">Sistema Nervoso</p>
      </div>
    </div>
  );
};

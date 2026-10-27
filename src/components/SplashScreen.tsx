import React, { useState, useEffect } from 'react';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [fading, setFading] = useState(false);
  const [removed, setRemoved] = useState(false);

  const finish = () => {
    if (fading || removed) return;
    setFading(true);
    setTimeout(() => {
      setRemoved(true);
      onComplete();
    }, 500); // 0.5s fade duration
  };

  useEffect(() => {
    // 2.6s display time before starting 0.5s fade
    const timer = setTimeout(() => {
      finish();
    }, 2600);

    const handleKeyDown = () => finish();
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (removed) return null;

  return (
    <div
      onClick={finish}
      className={`fixed inset-0 z-[99999] flex items-center justify-center bg-black transition-opacity duration-500 cursor-pointer overflow-hidden ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="Tela de Abertura"
    >
      <img
        src={`/abertura.jpg?t=${Date.now()}`}
        alt="Abertura"
        className="absolute inset-0 w-full h-full object-cover"
      />
      
      {/* Container para o texto centralizado */}
      <div className="absolute inset-0 flex flex-col items-center justify-center z-10 pointer-events-none text-center px-4">
        <h1 className="text-white text-5xl sm:text-6xl font-black tracking-wider uppercase mb-2">
          BMF4
        </h1>
        <p className="text-white text-2xl sm:text-3xl font-medium tracking-widest uppercase mb-1">
          SISTEMA NERVOSO
        </p>
        <p className="text-gray-300 text-lg sm:text-xl font-medium tracking-widest uppercase">
          Medicina - Uninove
        </p>
      </div>
    </div>
  );
};

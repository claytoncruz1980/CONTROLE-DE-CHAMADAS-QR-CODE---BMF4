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
    </div>
  );
};

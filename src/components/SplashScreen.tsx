import React, { useEffect, useRef, useState } from 'react';
import { ABERTURA_IMG } from '../assets/aberturaImagem';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [saindo, setSaindo] = useState(false);
  const finalizou = useRef(false);

  const encerrar = () => {
    if (finalizou.current) return;
    finalizou.current = true;
    setSaindo(true);
    window.setTimeout(onComplete, 500);
  };

  useEffect(() => {
    const t = window.setTimeout(encerrar, 2600);
    const tecla = () => encerrar();
    window.addEventListener('keydown', tecla);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', tecla);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      role="status"
      aria-label="Abertura"
      onClick={encerrar}
      className="fixed inset-0 z-[99999] cursor-pointer overflow-hidden bg-[#030a14] transition-opacity duration-500"
      style={{ opacity: saindo ? 0 : 1, pointerEvents: saindo ? 'none' : 'auto' }}
    >
      <img
        src={ABERTURA_IMG}
        alt=""
        draggable={false}
        className="h-full w-full object-contain"
        style={{ objectPosition: 'center' }}
      />
    </div>
  );
};

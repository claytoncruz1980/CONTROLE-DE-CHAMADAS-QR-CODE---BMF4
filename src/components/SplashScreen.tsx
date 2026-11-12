import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ABERTURA_CABECA_IMG } from '../assets/aberturaCabeca';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [saindo, setSaindo] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const finalizou = useRef(false);

  const encerrar = useCallback(() => {
    if (finalizou.current) return;
    finalizou.current = true;
    setSaindo(true);
    window.setTimeout(onComplete, 500);
  }, [onComplete]);

  useEffect(() => {
    let isCancelled = false;
    const img = new Image();
    img.src = ABERTURA_CABECA_IMG;

    const go = () => {
      if (!isCancelled) setLoaded(true);
    };

    if (img.decode) {
      img.decode().then(go).catch(go);
    } else {
      go();
    }
    const timer = window.setTimeout(go, 1200);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, []);

  const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = reducedMotion ? 800 : 3400;

  useEffect(() => {
    const t = window.setTimeout(encerrar, duration);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        encerrar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [duration, encerrar]);

  // Lock body scroll while splash is active
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  return (
    <>
      <style>{`
        :root {
          --bmf-bg:#060b18; 
          --bmf-bg2:#0b1630; 
          --bmf-paper:#e9dab6; 
          --bmf-ink:#f3ead2; 
          --bmf-muted:#8ca0bd;
          --bmf-em:#10b981; 
          --bmf-red:#c8323c; 
          --bmf-line:rgba(255,255,255,.08);
        }
        .bmf-splash-root {
          position: fixed;
          inset: 0;
          z-index: 99999;
          height: 100vh;
          height: 100dvh;
          display: grid;
          place-items: center;
          padding: 24px;
          padding-top: calc(24px + env(safe-area-inset-top, 0px));
          padding-bottom: calc(24px + env(safe-area-inset-bottom, 0px));
          background:
            radial-gradient(60% 45% at 50% 38%, rgba(16,185,129,.16), transparent 70%),
            radial-gradient(90% 60% at 50% 110%, #0d1d40 0%, transparent 70%),
            var(--bmf-bg);
          cursor: pointer;
          user-select: none;
          -webkit-user-select: none;
          transition: opacity 0.5s ease;
        }
        .bmf-splash-stack {
          display: flex;
          flex-direction: column;
          align-items: center;
          width: min(84vw, 380px, 46vh);
        }
        .bmf-splash-card {
          position: relative;
          width: 100%;
          aspect-ratio: 1;
          border-radius: 50%;
          overflow: hidden;
          outline: 1px solid rgba(16,185,129,.35);
          outline-offset: 10px;
          background: var(--bmf-paper);
          box-shadow: 0 0 0 1px rgba(233,218,182,.25), 0 30px 70px -20px rgba(0,0,0,.8), 0 0 90px -10px rgba(16,185,129,.35);
          opacity: 0;
          transform: scale(.94) translateY(10px);
        }
        .bmf-splash-card img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: 46% 30%;
          display: block;
          transform: scale(1.12);
        }
        .bmf-splash-card::after {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: inherit;
          box-shadow: inset 0 0 40px rgba(6,11,24,.35);
          pointer-events: none;
        }
        .bmf-splash-title {
          margin: 46px 0 0;
          font-family: Fraunces, Georgia, serif;
          font-weight: 600;
          font-size: clamp(30px, 8vw, 38px);
          letter-spacing: .01em;
          line-height: 1;
          color: var(--bmf-ink);
          opacity: 0;
          transform: translateY(8px);
          text-align: center;
        }
        .bmf-splash-title b {
          font-weight: 600;
          color: var(--bmf-em);
        }
        .bmf-splash-sub {
          margin: 10px 0 0;
          font-size: 14px;
          font-family: Inter, system-ui, sans-serif;
          color: var(--bmf-muted);
          opacity: 0;
          transform: translateY(6px);
          text-align: center;
        }
        .bmf-splash-bar {
          margin-top: 30px;
          width: 100%;
          max-width: 220px;
          height: 4px;
          border-radius: 99px;
          background: var(--bmf-line);
          overflow: hidden;
          opacity: 0;
        }
        .bmf-splash-bar i {
          display: block;
          height: 100%;
          width: 0;
          border-radius: inherit;
          background: linear-gradient(90deg,#0e9f72, var(--bmf-em));
        }
        .bmf-splash-skip {
          margin-top: 14px;
          font-size: 12px;
          font-family: Inter, system-ui, sans-serif;
          color: var(--bmf-muted);
          opacity: 0;
        }

        .bmf-splash-root.play .bmf-splash-card { animation: bmfCardIn .9s cubic-bezier(.2,.8,.2,1) .1s forwards; }
        .bmf-splash-root.play .bmf-splash-card img { animation: bmfZoom 2.6s cubic-bezier(.2,.7,.2,1) .1s forwards; }
        .bmf-splash-root.play .bmf-splash-title { animation: bmfRise .7s ease .75s forwards; }
        .bmf-splash-root.play .bmf-splash-sub { animation: bmfRise .7s ease .95s forwards; }
        .bmf-splash-root.play .bmf-splash-bar { animation: bmfFade .4s ease 1.1s forwards; }
        .bmf-splash-root.play .bmf-splash-bar i { animation: bmfFill 1.7s cubic-bezier(.4,.1,.2,1) 1.2s forwards; }
        .bmf-splash-root.play .bmf-splash-skip { animation: bmfFade .5s ease 1.6s forwards; }
        .bmf-splash-root.leave .bmf-splash-stack { animation: bmfOut .5s ease forwards; }

        @keyframes bmfCardIn { to { opacity: 1; transform: none; } }
        @keyframes bmfZoom { to { transform: scale(1); } }
        @keyframes bmfRise { to { opacity: 1; transform: none; } }
        @keyframes bmfFade { to { opacity: 1; } }
        @keyframes bmfFill { to { width: 100%; } }
        @keyframes bmfOut { to { opacity: 0; transform: scale(1.03); } }

        .bmf-splash-root:focus-visible {
          outline: 2px solid var(--bmf-em);
          outline-offset: 3px;
        }

        @media (prefers-reduced-motion: reduce) {
          .bmf-splash-root.play .bmf-splash-card,
          .bmf-splash-root.play .bmf-splash-card img,
          .bmf-splash-root.play .bmf-splash-title,
          .bmf-splash-root.play .bmf-splash-sub,
          .bmf-splash-root.play .bmf-splash-bar,
          .bmf-splash-root.play .bmf-splash-bar i,
          .bmf-splash-root.play .bmf-splash-skip {
            animation-duration: .01s;
            animation-delay: 0s;
          }
        }
      `}</style>
      <main
        role="button"
        tabIndex={0}
        aria-label="Abertura do BMF4 Neuro. Toque para entrar."
        onClick={encerrar}
        className={`bmf-splash-root ${loaded && !saindo ? 'play' : ''} ${saindo ? 'leave' : ''}`}
        style={{ opacity: saindo ? 0 : 1 }}
      >
        <div className="bmf-splash-stack">
          <div className="bmf-splash-card">
            <img
              src={ABERTURA_CABECA_IMG}
              alt="Ilustração anatômica de cabeça e cérebro com artérias em vermelho"
              draggable={false}
            />
          </div>
          <h1 className="bmf-splash-title">
            BMF4 <b>Neuro</b>
          </h1>
          <p className="bmf-splash-sub">Chamada por QR code para Medicina</p>
          <div className="bmf-splash-bar">
            <i />
          </div>
          <div className="bmf-splash-skip">Toque ou clique para entrar</div>
        </div>
      </main>
    </>
  );
};

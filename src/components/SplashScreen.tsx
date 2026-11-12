import React, { useEffect, useRef, useState } from 'react';
// Plano B: se a foto nova não carregar, usa a imagem antiga embutida (nunca fica círculo vazio)
import { ABERTURA_IMG } from '../assets/aberturaImagem';

interface SplashScreenProps {
  onComplete: () => void;
}

/** Foto do círculo: arquivo em public/assets/abertura-cabeca.webp */
const FOTO_ABERTURA = '/assets/abertura-cabeca.webp';

/**
 * 0  = a abertura espera o toque/clique/Enter para entrar (padrão).
 * >0 = entra sozinha após esse tempo em ms (ex.: 6000 = 6 segundos).
 */
const AUTO_ENTRAR_MS = 0;

const FONTES_URL =
  'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500&display=swap';

const CSS = `
.bmf-splash{
  --bg:#060b18; --paper:#e9dab6; --ink:#f3ead2; --muted:#8ca0bd; --em:#10b981; --line:rgba(255,255,255,.08);
  position:fixed; inset:0; z-index:99999; width:100%; height:100vh; height:100dvh;
  display:grid; place-items:center; padding:24px;
  padding-top:max(24px, env(safe-area-inset-top, 0px));
  padding-bottom:max(24px, env(safe-area-inset-bottom, 0px));
  box-sizing:border-box; overflow:hidden; cursor:pointer; user-select:none; -webkit-user-select:none;
  -webkit-tap-highlight-color:transparent;
  color:var(--ink); font-family:Inter,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;
  background:
    radial-gradient(60% 45% at 50% 38%, rgba(16,185,129,.16), transparent 70%),
    radial-gradient(90% 60% at 50% 110%, #0d1d40 0%, transparent 70%),
    var(--bg);
  transition:opacity .5s ease;
}
.bmf-splash:focus-visible{outline:2px solid var(--em); outline-offset:-6px}
.bmf-splash *{box-sizing:border-box}
.bmf-stack{display:flex; flex-direction:column; align-items:center; width:min(84vw,380px,46vh)}
.bmf-card{
  position:relative; width:100%; aspect-ratio:1; border-radius:50%; overflow:hidden;
  outline:1px solid rgba(16,185,129,.35); outline-offset:10px; background:var(--paper);
  box-shadow:0 0 0 1px rgba(233,218,182,.25), 0 30px 70px -20px rgba(0,0,0,.8), 0 0 90px -10px rgba(16,185,129,.35);
  opacity:0; transform:scale(.94) translateY(10px);
}
.bmf-card img{width:100%; height:100%; object-fit:cover; object-position:46% 30%; display:block; transform:scale(1.12); pointer-events:none}
.bmf-card::after{content:""; position:absolute; inset:0; border-radius:inherit; box-shadow:inset 0 0 40px rgba(6,11,24,.35); pointer-events:none}
.bmf-splash h1{
  margin:46px 0 0; font-family:Fraunces,Georgia,serif; font-weight:600; font-size:clamp(30px,8vw,38px);
  letter-spacing:.01em; line-height:1; color:var(--ink); opacity:0; transform:translateY(8px);
}
.bmf-splash h1 b{font-weight:600; color:var(--em)}
.bmf-sub{margin:10px 0 0; font-size:14px; color:var(--muted); opacity:0; transform:translateY(6px); text-align:center}
.bmf-bar{margin-top:30px; width:100%; max-width:220px; height:4px; border-radius:99px; background:var(--line); overflow:hidden; opacity:0}
.bmf-bar i{display:block; height:100%; width:0; border-radius:inherit; background:linear-gradient(90deg,#0e9f72,var(--em))}
.bmf-skip{margin-top:16px; font-size:13px; color:var(--muted); opacity:0; letter-spacing:.02em}

.bmf-play .bmf-card{animation:bmfCardIn .9s cubic-bezier(.2,.8,.2,1) .1s forwards}
.bmf-play .bmf-card img{animation:bmfZoom 2.6s cubic-bezier(.2,.7,.2,1) .1s forwards}
.bmf-play h1{animation:bmfRise .7s ease .75s forwards}
.bmf-play .bmf-sub{animation:bmfRise .7s ease .95s forwards}
.bmf-play .bmf-bar{animation:bmfFade .4s ease 1.1s forwards}
.bmf-play .bmf-bar i{animation:bmfFill 1.7s cubic-bezier(.4,.1,.2,1) 1.2s forwards}
.bmf-play .bmf-skip{animation:bmfFade .5s ease 1.6s forwards, bmfPulse 2s ease-in-out 2.2s infinite}
.bmf-leave .bmf-stack{animation:bmfOut .5s ease forwards}

@keyframes bmfCardIn{to{opacity:1; transform:none}}
@keyframes bmfZoom{to{transform:scale(1)}}
@keyframes bmfRise{to{opacity:1; transform:none}}
@keyframes bmfFade{to{opacity:1}}
@keyframes bmfFill{to{width:100%}}
@keyframes bmfPulse{0%,100%{opacity:1} 50%{opacity:.45}}
@keyframes bmfOut{to{opacity:0; transform:scale(1.03)}}

@media (prefers-reduced-motion: reduce){
  .bmf-play .bmf-card,.bmf-play .bmf-card img,.bmf-play h1,.bmf-play .bmf-sub,
  .bmf-play .bmf-bar,.bmf-play .bmf-bar i,.bmf-play .bmf-skip{animation-duration:.01s; animation-delay:0s; animation-iteration-count:1}
}
`;

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [pronto, setPronto] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const [fonte, setFonte] = useState<string>(FOTO_ABERTURA);
  const finalizou = useRef(false);
  const raiz = useRef<HTMLDivElement>(null);

  const encerrar = () => {
    if (finalizou.current) return;
    finalizou.current = true;
    setSaindo(true);
    window.setTimeout(onComplete, 500);
  };

  // Fontes (se já existirem no index.html, não duplica) + trava a rolagem enquanto a abertura está aberta
  useEffect(() => {
    try {
      if (!document.querySelector('link[data-bmf-fontes]')) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = FONTES_URL;
        link.setAttribute('data-bmf-fontes', '1');
        document.head.appendChild(link);
      }
    } catch {
      /* sem fontes: usa Georgia/system-ui */
    }
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    raiz.current?.focus();
    return () => {
      document.body.style.overflow = overflowAnterior;
    };
  }, []);

  // Só começa a animar depois que a foto carregou (ou após 1,5 s, para nunca travar)
  useEffect(() => {
    let vivo = true;
    const liberar = () => { if (vivo) setPronto(true); };
    const img = new Image();
    img.onload = liberar;
    img.onerror = () => {
      if (vivo) setFonte(ABERTURA_IMG);
      liberar();
    };
    img.src = FOTO_ABERTURA;
    const limite = window.setTimeout(liberar, 1500);
    return () => { vivo = false; window.clearTimeout(limite); };
  }, []);

  // Teclado (PC): Enter, Espaço ou Esc entram
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        encerrar();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Entrada automática opcional
  useEffect(() => {
    if (AUTO_ENTRAR_MS <= 0) return;
    const t = window.setTimeout(encerrar, AUTO_ENTRAR_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={raiz}
      role="button"
      tabIndex={0}
      aria-label="Abertura do BMF4 Neuro. Toque para entrar."
      onClick={encerrar}
      className={`bmf-splash ${pronto ? 'bmf-play' : ''} ${saindo ? 'bmf-leave' : ''}`}
      style={{ opacity: saindo ? 0 : 1, pointerEvents: saindo ? 'none' : 'auto' }}
    >
      <style>{CSS}</style>
      <div className="bmf-stack">
        <div className="bmf-card">
          <img
            src={fonte}
            alt="Ilustração anatômica de cabeça e cérebro com artérias em vermelho"
            draggable={false}
            onError={() => setFonte(ABERTURA_IMG)}
          />
        </div>
        <h1>BMF4 <b>Neuro</b></h1>
        <p className="bmf-sub">Chamada por QR code para Medicina</p>
        <div className="bmf-bar" aria-hidden="true"><i /></div>
        <div className="bmf-skip">Toque ou clique para entrar</div>
      </div>
    </div>
  );
};

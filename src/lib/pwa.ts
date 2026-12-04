import { useEffect, useState } from 'react';

// ---- Instalação (PWA) ----------------------------------------------------
// O evento "beforeinstallprompt" pode disparar antes do React montar: guardamos aqui.
let eventoInstalacao: any = null;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    eventoInstalacao = e;
    avisar();
  });
  window.addEventListener('appinstalled', () => {
    eventoInstalacao = null;
    avisar();
  });
}

export function estaInstalado(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as any).standalone === true
  );
}

export function isChromebook(): boolean {
  if (typeof window === 'undefined') return false;
  return /cros/i.test(navigator.userAgent || '');
}

function eIOS(): boolean {
  const ua = navigator.userAgent || '';
  return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function useInstalacao() {
  const [, forcar] = useState(0);
  useEffect(() => {
    const f = () => forcar((n) => n + 1);
    ouvintes.add(f);
    return () => { ouvintes.delete(f); };
  }, [],);

  const instalar = async (): Promise<boolean> => {
    if (!eventoInstalacao) return false;
    eventoInstalacao.prompt();
    const escolha = await eventoInstalacao.userChoice;
    eventoInstalacao = null;
    avisar();
    return escolha?.outcome === 'accepted';
  };

  return {
    instalado: estaInstalado(),
    podeInstalar: !!eventoInstalacao,   // Android / Chrome / Edge no PC
    ios: eIOS(),                        // iPhone / iPad: instalação manual pelo Safari
    instalar,
  };
}

// ---- Service worker ------------------------------------------------------
export function registrarServiceWorker() {
  if (typeof window === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;
  if (!import.meta.env.PROD) return;          // só no site publicado
  if (window.self !== window.top) return;     // não dentro de iframe (pré-visualização do AI Studio)
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              window.location.reload();
            }
          });
        }
      });
    }).catch((e) => console.warn('SW não registrado:', e));
  });
}

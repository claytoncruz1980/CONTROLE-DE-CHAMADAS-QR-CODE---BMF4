import React, { useState, useEffect, useRef, useCallback } from 'react';

export const FUNDOS_ROTATIVOS = [
  { id: 'hero', nome: 'Neuro Sistema Nervoso (Principal)', path: '/fundos/fundo_desktop_hero.png' },
  { id: 'fundo1', nome: 'Anatomia & Neuro 1', path: '/fundos/fundo1.jpg' },
  { id: 'fundo2', nome: 'Anatomia & Neuro 2', path: '/fundos/fundo2.jpg' },
  { id: 'fundo3', nome: 'Anatomia & Neuro 3', path: '/fundos/fundo3.jpg' },
  { id: 'fundo4', nome: 'Anatomia & Neuro 4', path: '/fundos/fundo4.jpg' },
  { id: 'fundo5', nome: 'Anatomia & Neuro 5', path: '/fundos/fundo5.jpg' },
  { id: 'fundo6', nome: 'Anatomia & Neuro 6', path: '/fundos/fundo6.jpg' },
];

const STORAGE_KEY_INDEX = 'bmf4_fundo_index';
const STORAGE_KEY_AUTO = 'bmf4_fundo_rotativo_ativo';
const STORAGE_KEY_INTERVAL = 'bmf4_fundo_intervalo_seg';

// Helper global para alternar o fundo de qualquer lugar do app
export const alternarProximoFundo = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('bmf4:proximo-fundo'));
  }
};

export const selecionarFundoPorIndex = (index: number) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('bmf4:set-fundo', { detail: index }));
  }
};

export const alternarRotacaoFundo = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('bmf4:toggle-rotacao'));
  }
};

export const FundoSorteado: React.FC = () => {
  // Inicialização inteligente: lê índice salvo ou sorteia
  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    try {
      const salvo = localStorage.getItem(STORAGE_KEY_INDEX);
      if (salvo !== null) {
        const parsed = parseInt(salvo, 10);
        if (!isNaN(parsed) && parsed >= 0 && parsed < FUNDOS_ROTATIVOS.length) {
          return parsed;
        }
      }
    } catch {}
    return Math.floor(Math.random() * FUNDOS_ROTATIVOS.length);
  });

  const [nextIndex, setNextIndex] = useState<number | null>(null);
  const [isCrossFading, setIsCrossFading] = useState<boolean>(false);
  const [rotacaoAtiva, setRotacaoAtiva] = useState<boolean>(() => {
    try {
      const salvo = localStorage.getItem(STORAGE_KEY_AUTO);
      return salvo !== null ? salvo === 'true' : true; // Padrão ligado
    } catch {
      return true;
    }
  });

  const [intervaloSegundos] = useState<number>(() => {
    try {
      const salvo = localStorage.getItem(STORAGE_KEY_INTERVAL);
      const parsed = salvo ? parseInt(salvo, 10) : 25;
      return !isNaN(parsed) && parsed >= 10 ? parsed : 25; // Troca a cada 25 segundos
    } catch {
      return 25;
    }
  });

  // Preload de todas as imagens para transição instantânea e suporte offline no Modo App
  useEffect(() => {
    FUNDOS_ROTATIVOS.forEach(f => {
      const img = new Image();
      img.src = f.path;
    });
  }, []);

  // Transição suave para um novo índice
  const mudarParaIndex = useCallback((novoIndex: number) => {
    if (novoIndex === currentIndex || isCrossFading) return;
    setNextIndex(novoIndex);
    setIsCrossFading(true);

    // Salva no storage
    try {
      localStorage.setItem(STORAGE_KEY_INDEX, String(novoIndex));
    } catch {}

    // Finaliza transição após 1.2 segundos (tempo da transição CSS)
    setTimeout(() => {
      setCurrentIndex(novoIndex);
      setNextIndex(null);
      setIsCrossFading(false);
    }, 1200);
  }, [currentIndex, isCrossFading]);

  // Avança para o próximo
  const proximo = useCallback(() => {
    const prox = (currentIndex + 1) % FUNDOS_ROTATIVOS.length;
    mudarParaIndex(prox);
  }, [currentIndex, mudarParaIndex]);

  // Timer de Rotação Automática
  useEffect(() => {
    if (!rotacaoAtiva) return;
    const timer = setInterval(() => {
      proximo();
    }, intervaloSegundos * 1000);

    return () => clearInterval(timer);
  }, [rotacaoAtiva, intervaloSegundos, proximo]);

  // Listeners de eventos globais
  useEffect(() => {
    const handleProximo = () => proximo();
    const handleSet = (e: any) => {
      if (typeof e.detail === 'number' && e.detail >= 0 && e.detail < FUNDOS_ROTATIVOS.length) {
        mudarParaIndex(e.detail);
      }
    };
    const handleToggle = () => {
      setRotacaoAtiva(prev => {
        const next = !prev;
        try {
          localStorage.setItem(STORAGE_KEY_AUTO, String(next));
        } catch {}
        return next;
      });
    };

    window.addEventListener('bmf4:proximo-fundo', handleProximo);
    window.addEventListener('bmf4:set-fundo', handleSet);
    window.addEventListener('bmf4:toggle-rotacao', handleToggle);

    return () => {
      window.removeEventListener('bmf4:proximo-fundo', handleProximo);
      window.removeEventListener('bmf4:set-fundo', handleSet);
      window.removeEventListener('bmf4:toggle-rotacao', handleToggle);
    };
  }, [proximo, mudarParaIndex]);

  const fundoAtual = FUNDOS_ROTATIVOS[currentIndex] || FUNDOS_ROTATIVOS[0];
  const fundoProximo = nextIndex !== null ? FUNDOS_ROTATIVOS[nextIndex] : null;

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Camada Atual */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-opacity duration-1000 ease-in-out transform scale-100"
        style={{
          backgroundImage: `url(${fundoAtual.path})`,
          opacity: isCrossFading ? 0 : 1,
        }}
      />

      {/* Camada Próxima (para Crossfade suave sem tela preta) */}
      {fundoProximo && (
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-opacity duration-1000 ease-in-out transform scale-100"
          style={{
            backgroundImage: `url(${fundoProximo.path})`,
            opacity: isCrossFading ? 1 : 0,
          }}
        />
      )}

      {/* Filtro Escuro Equilibrado para Legibilidade sem apagar a arte */}
      <div className="absolute inset-0 bg-[#02081a]/65 backdrop-blur-[2px]" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#02081a] via-transparent to-[#02081a]/50" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_20%,_#02081a_90%)]" />
    </div>
  );
};

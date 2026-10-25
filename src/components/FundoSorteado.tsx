import React, { useState, useEffect } from 'react';

const FUNDOS = [
  '/fundos/fundo1.jpg',
  '/fundos/fundo2.jpg',
  '/fundos/fundo3.jpg',
  '/fundos/fundo4.jpg',
  '/fundos/fundo5.jpg',
];

export const FundoSorteado: React.FC = () => {
  const [fundo, setFundo] = useState<{ path: string; ts: number }>({ path: '', ts: 0 });

  useEffect(() => {
    const sorteado = () => ({
      path: FUNDOS[Math.floor(Math.random() * FUNDOS.length)],
      ts: Date.now()
    });
    setFundo(sorteado());

    // Rotate every 30 seconds
    const interval = setInterval(() => {
      setFundo(sorteado());
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  if (!fundo.path) return null;

  return (
    <div
      className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url(${fundo.path}?t=${fundo.ts})` }}
    >
      <div className="absolute inset-0 bg-[#050B1E]/90" />
    </div>
  );
};

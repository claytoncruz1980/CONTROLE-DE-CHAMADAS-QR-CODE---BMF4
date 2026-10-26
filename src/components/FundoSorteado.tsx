import React, { useState, useEffect } from 'react';

const FUNDOS = [
  '/fundos/fundo1.jpg',
  '/fundos/fundo2.jpg',
  '/fundos/fundo3.jpg',
  '/fundos/fundo4.jpg',
  '/fundos/fundo5.jpg',
];

export const FundoSorteado: React.FC = () => {
  const [fundo, setFundo] = useState('');

  useEffect(() => {
    const sorteado = FUNDOS[Math.floor(Math.random() * FUNDOS.length)];
    setFundo(sorteado);
  }, []);

  if (!fundo) return null;

  return (
    <div
      className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url(${fundo})` }}
    >
      <div className="absolute inset-0 bg-[#050B1E]/90" />
    </div>
  );
};

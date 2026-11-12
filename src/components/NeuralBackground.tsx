import React from 'react';

export const NeuralBackground: React.FC<{ opacity?: number, animado?: boolean }> = ({ opacity = 0.35, animado = true }) => {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none" style={{ opacity }}>
      <div className={`absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--color-primary)_0%,_transparent_70%)] opacity-20 ${animado ? 'animate-pulse' : ''}`} />
      <div className="absolute inset-0 bg-[radial-gradient(rgba(16,185,129,0.18)_1px,transparent_1px)] [background-size:28px_28px] opacity-30" />
    </div>
  );
};

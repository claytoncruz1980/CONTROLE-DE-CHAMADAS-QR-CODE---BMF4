import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { playDenialSound } from '../../lib/sound';

export type Notify = (mensagem: string, tipo?: 'ok' | 'erro' | 'exclusao') => void;

export const inputCls =
  'w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-[#8CA0BD]/60 focus:outline-none focus:border-[var(--color-primary)]';
export const labelCls = 'block text-xs font-medium text-[#8CA0BD] mb-1.5';
export const btnPrimary =
  'py-2.5 px-4 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold text-xs shadow-lg hover:opacity-95 transition-opacity disabled:opacity-50 inline-flex items-center justify-center gap-2';
export const btnGhost =
  'py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 text-white font-medium text-xs hover:bg-white/10 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2';
export const btnDanger =
  'py-2.5 px-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 font-medium text-xs hover:bg-red-500/20 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2';
export const iconBtn =
  'p-2 rounded-lg bg-white/5 text-white hover:bg-white/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed';
export const iconBtnDanger =
  'p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

export const Modal: React.FC<{
  title: string;
  subtitle?: string;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ title, subtitle, onClose, wide, children, footer }) => (
  <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
    <div
      className={`bg-[var(--color-surface)] border border-white/10 rounded-3xl w-full ${wide ? 'max-w-2xl' : 'max-w-md'} max-h-[92vh] flex flex-col shadow-2xl text-[#E6EDF7]`}
    >
      <div className="flex items-start justify-between gap-3 p-6 pb-4 border-b border-white/10 shrink-0">
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          {subtitle && <p className="text-xs text-[#8CA0BD] mt-0.5">{subtitle}</p>}
        </div>
        <button onClick={onClose} className="p-1.5 text-[#8CA0BD] hover:text-white" aria-label="Fechar">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="p-6 overflow-y-auto flex-1 space-y-4">{children}</div>
      {footer && <div className="p-6 pt-4 border-t border-white/10 shrink-0 flex gap-3">{footer}</div>}
    </div>
  </div>
);

export const ErroBox: React.FC<{ msg: string | null }> = ({ msg }) => {
  useEffect(() => {
    if (msg) {
      playDenialSound();
    }
  }, [msg]);

  return msg ? (
    <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3 rounded-xl text-xs">{msg}</div>
  ) : null;
};

export const Vazio: React.FC<{ icon: React.ReactNode; texto: string }> = ({ icon, texto }) => (
  <div className="py-14 text-center text-[#8CA0BD] space-y-3">
    <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mx-auto">{icon}</div>
    <p className="text-sm">{texto}</p>
  </div>
);

export function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  if (p.length === 0) return '?';
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
  return (p[0][0] + p[p.length - 1][0]).toUpperCase();
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

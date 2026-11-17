import React, { createContext, useContext, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle, AlertCircle, Info, X, AlertTriangle } from 'lucide-react';
import { playPositiveSound, playDenialSound } from '../lib/sound';

type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastOptions {
  silent?: boolean;
}

interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

interface ToastContextType {
  toast: (type: ToastType, title: string, message?: string, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((type: ToastType, title: string, message?: string, options?: ToastOptions) => {
    const id = Math.random().toString(36).substring(2, 9);
    if (!options?.silent) {
      if (type === 'success') {
        playPositiveSound();
      } else if (type === 'error' || type === 'warning') {
        playDenialSound();
      }
    }
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, type === 'error' ? 7000 : 4000);
  }, []);

  const remove = (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed top-3 left-3 right-3 sm:left-auto sm:right-4 z-[9999] flex flex-col gap-2.5 pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className={`pointer-events-auto p-4 rounded-2xl shadow-[0_12px_36px_rgba(0,0,0,0.85)] border-2 flex items-start gap-3.5 w-full sm:w-96 backdrop-blur-none ${
                t.type === 'success'
                  ? 'bg-[#061e17] border-emerald-400 text-white'
                  : t.type === 'error'
                  ? 'bg-[#220a0d] border-red-500 text-white'
                  : t.type === 'warning'
                  ? 'bg-[#251503] border-amber-400 text-white'
                  : 'bg-[#081b33] border-blue-400 text-white'
              }`}
            >
              <div className="shrink-0 mt-0.5">
                {t.type === 'success' && (
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/40">
                    <CheckCircle className="w-5 h-5" />
                  </div>
                )}
                {t.type === 'error' && (
                  <div className="w-8 h-8 rounded-xl bg-red-500/20 text-red-400 flex items-center justify-center border border-red-500/40">
                    <AlertCircle className="w-5 h-5" />
                  </div>
                )}
                {t.type === 'warning' && (
                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center border border-amber-500/40">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                )}
                {t.type === 'info' && (
                  <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center border border-blue-500/40">
                    <Info className="w-5 h-5" />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0 pr-1">
                <div className="font-extrabold text-sm text-white tracking-wide">{t.title}</div>
                {t.message && (
                  <div className="text-xs text-[#E6EDF7] font-medium mt-0.5 leading-relaxed break-words">
                    {t.message}
                  </div>
                )}
              </div>
              <button
                onClick={() => remove(t.id)}
                className="shrink-0 p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
                aria-label="Fechar notificação"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
};

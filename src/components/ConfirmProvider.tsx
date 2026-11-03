import React, { createContext, useContext, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, Info, AlertCircle } from 'lucide-react';

interface ConfirmOptions {
  titulo: string;
  mensagem: string;
  confirmarTexto?: string;
  cancelarTexto?: string;
  tom?: 'perigo' | 'aviso' | 'info';
  icone?: React.ReactNode;
}

interface ConfirmContextType {
  confirmar: (options: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextType | undefined>(undefined);

export const ConfirmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolveRef = useRef<((value: boolean) => void) | undefined>(undefined);

  const confirmar = (opts: ConfirmOptions) => {
    setOptions(opts);
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
    });
  };

  const handleClose = (res: boolean) => {
    setOptions(null);
    resolveRef.current?.(res);
  };

  return (
    <ConfirmContext.Provider value={{ confirmar }}>
      {children}
      <AnimatePresence>
        {options && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-[var(--color-surface)] border border-white/10 p-6 rounded-3xl shadow-2xl w-full max-w-sm space-y-6"
            >
              <div className="flex items-center gap-4">
                <div className={`p-3 rounded-full ${
                  options.tom === 'perigo' ? 'bg-red-500/10 text-red-400' :
                  options.tom === 'aviso' ? 'bg-amber-500/10 text-amber-400' :
                  'bg-blue-500/10 text-blue-400'
                }`}>
                  {options.icone || (
                    options.tom === 'perigo' ? <AlertCircle className="w-8 h-8" /> :
                    options.tom === 'aviso' ? <AlertTriangle className="w-8 h-8" /> :
                    <Info className="w-8 h-8" />
                  )}
                </div>
                <h2 className="text-lg font-bold text-white flex-1">{options.titulo}</h2>
              </div>
              <p className="text-sm text-[#8CA0BD]">{options.mensagem}</p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleClose(false)}
                  className="py-3 px-4 rounded-xl bg-white/5 text-white font-semibold hover:bg-white/10"
                >
                  {options.cancelarTexto || 'Cancelar'}
                </button>
                <button
                  onClick={() => handleClose(true)}
                  className={`py-3 px-4 rounded-xl font-bold ${
                    options.tom === 'perigo' ? 'bg-[var(--color-danger)] text-white' : 'bg-[var(--color-primary)] text-[var(--color-bg-app)]'
                  }`}
                >
                  {options.confirmarTexto || 'Confirmar'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ConfirmContext.Provider>
  );
};

export const useConfirm = () => {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used within ConfirmProvider');
  return context;
};

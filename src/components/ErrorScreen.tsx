import React from 'react';
import { AlertTriangle, Terminal } from 'lucide-react';

interface ErrorScreenProps {
  missingVars: string[];
}

export const ErrorScreen: React.FC<ErrorScreenProps> = ({ missingVars }) => {
  return (
    <div className="min-h-screen bg-[#0b1329] text-[#E6EDF7] flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-[#0F1B33] border border-red-500/30 rounded-2xl p-8 shadow-2xl text-center">
        <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-full flex items-center justify-center mx-auto mb-6">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight mb-3">Configuração do Supabase Ausente</h1>
        <p className="text-[#8CA0BD] text-sm mb-6 leading-relaxed">
          O aplicativo BMF4 – Medicina Uninove requer o Supabase como fonte exclusiva de dados. As seguintes variáveis de ambiente obrigatórias não foram encontradas ou estão com valores padrão:
        </p>
        <div className="bg-[#0B1730] border border-white/10 rounded-xl p-4 text-left font-mono text-xs text-red-300 mb-6 space-y-1">
          {missingVars.map((v) => (
            <div key={v}>• {v}</div>
          ))}
        </div>
        <div className="text-xs text-[#8CA0BD] bg-[#0B1730] p-4 rounded-xl text-left space-y-2 border border-white/5">
          <div className="font-semibold text-[#E6EDF7] flex items-center gap-2">
            <Terminal className="w-4 h-4 text-[#00BFA6]" />
            Como resolver:
          </div>
          <p>1. Crie um projeto no Supabase.</p>
          <p>2. Configure as variáveis <code className="text-[#00BFA6]">VITE_SUPABASE_URL</code> e <code className="text-[#00BFA6]">VITE_SUPABASE_ANON_KEY</code> no arquivo <code className="text-[#00BFA6]">.env</code> ou no painel da Vercel.</p>
          <p>3. Execute o script <code className="text-[#00BFA6]">supabase/schema.sql</code> no seu editor SQL do Supabase.</p>
        </div>
      </div>
    </div>
  );
};

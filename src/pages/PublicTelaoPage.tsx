import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Tv, Lock, CheckCircle, Maximize, AlertCircle } from 'lucide-react';
import { QrDinamicoPanel } from '../components/QrDinamicoPanel';
import { Chamada } from '../types/db';

interface PublicTelaoPageProps {
  chamadaId: string;
  telaoKey: string;
}

export const PublicTelaoPage: React.FC<PublicTelaoPageProps> = ({ chamadaId, telaoKey }) => {
  const [periodo, setPeriodo] = useState<'1a' | '2a' | 'integral'>('1a');
  const [state, setState] = useState<any>(null);
  const [lastState, setLastState] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [networkError, setNetworkError] = useState(false);

  const fetchState = async () => {
    try {
      const { data, error: err } = await supabase.rpc('telao_estado', {
        p_chamada_id: chamadaId,
        p_key: telaoKey,
        p_periodo: periodo,
      });
      if (err) throw err;
      setState(data);
      setLastState(data);
      setNetworkError(false);
    } catch (err) {
      console.error('Erro no telão público:', err);
      setNetworkError(true);
      if (lastState) {
        setState(lastState);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchState();
    const interval = setInterval(fetchState, 3000);
    return () => clearInterval(interval);
  }, [chamadaId, telaoKey, periodo]);

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  if (loading && !state) {
    return (
      <div className="min-h-screen bg-[var(--color-bg-app)] text-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-[var(--color-primary)]"></div>
      </div>
    );
  }

  const currentState = state || lastState;

  if (!currentState || currentState.status !== 'aberta') {
    return (
      <div className="min-h-screen bg-[var(--color-bg-app)] text-[#E6EDF7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[var(--color-surface)] border border-red-500/30 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-full flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-bold">Chamada Encerrada</h1>
          <p className="text-sm text-[#8CA0BD]">Esta chamada foi encerrada pelo docente ou não está mais disponível.</p>
        </div>
      </div>
    );
  }

  const perc = currentState.total_alunos > 0 ? Math.round((currentState.total_presentes / currentState.total_alunos) * 100) : 0;

  return (
    <div className="min-h-screen bg-[var(--color-bg-app)] text-[#E6EDF7] p-4 flex flex-col items-center justify-center">
      <div className="w-full max-w-4xl flex flex-col items-center justify-center space-y-6">
        {/* QR Card (Giant) - Now centered and isolated */}
        <div className="w-full bg-[var(--color-surface)] border-2 border-[var(--color-primary)] rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-6 flex flex-col items-center justify-center">
          <div className="inline-block px-4 py-1.5 rounded-full bg-[var(--color-primary)]/20 text-[var(--color-primary)] font-bold text-sm uppercase tracking-wider">
            {periodo.toUpperCase()} AULA • AO VIVO
          </div>

          <QrDinamicoPanel
            chamada={{
              id: chamadaId,
              telao_key: telaoKey,
              qr_intervalo_seg: currentState.qr_intervalo_seg,
              hora_inicio: currentState.hora_inicio,
              tipo_aula: (currentState as any).tipo_aula || ((currentState as any).categoria === 'atividade' ? 'atividade' : undefined),
              status: currentState.status,
              etapa: currentState.status_chamada,
              pausada: false 
            } as Chamada}
            periodo={periodo}
            tamanho={450}
          />

          <div className="text-base text-[#8CA0BD]">
            Aponte a Câmera do Celular para registrar presença instantaneamente
          </div>
        </div>

        {/* Period Selector (Essential for Telão control) */}
        <div className="flex items-center gap-2 bg-[var(--color-surface)] p-2 rounded-2xl border border-white/10 shadow-lg">
          <button onClick={() => setPeriodo('1a')} className={`py-2 px-6 rounded-xl text-sm font-semibold transition-all ${periodo === '1a' ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] shadow' : 'text-[#8CA0BD]'}`}>1ª Aula</button>
          <button onClick={() => setPeriodo('2a')} className={`py-2 px-6 rounded-xl text-sm font-semibold transition-all ${periodo === '2a' ? 'bg-[var(--color-blue)] text-[var(--color-bg-app)] shadow' : 'text-[#8CA0BD]'}`}>2ª Aula</button>
          <button onClick={() => setPeriodo('integral')} className={`py-2 px-6 rounded-xl text-sm font-semibold transition-all ${periodo === 'integral' ? 'bg-[var(--color-orange)] text-[var(--color-bg-app)] shadow' : 'text-[#8CA0BD]'}`}>Integral</button>
          <button onClick={handleFullscreen} className="p-2 ml-2 rounded-xl bg-white/5 text-white hover:bg-white/10" title="Tela Cheia"><Maximize className="w-5 h-5" /></button>
        </div>
      </div>
    </div>
  );
};

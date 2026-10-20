import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Tv, Lock, CheckCircle, Maximize, AlertCircle } from 'lucide-react';
import QRCode from 'qrcode';

interface PublicTelaoPageProps {
  chamadaId: string;
  telaoKey: string;
}

export const PublicTelaoPage: React.FC<PublicTelaoPageProps> = ({ chamadaId, telaoKey }) => {
  const [periodo, setPeriodo] = useState<'1a' | '2a' | 'integral'>('1a');
  const [state, setState] = useState<any>(null);
  const [lastState, setLastState] = useState<any>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [networkError, setNetworkError] = useState(false);
  const [keyError, setKeyError] = useState(false);

  const fetchState = async () => {
    try {
      const { data, error: err } = await supabase.rpc('telao_estado', {
        p_chamada_id: chamadaId,
        p_key: telaoKey,
        p_periodo: periodo,
      });
      if (err) throw err;
      if (!data || data.error === 'Chave de telão inválida') {
        setKeyError(true);
        return;
      }
      setState(data);
      setLastState(data);
      if (data && data.token && data.status === 'aberta') {
        const fullUrl = `${window.location.origin}/presenca?t=${encodeURIComponent(data.token)}`;
        const url = await QRCode.toDataURL(fullUrl, { width: 500, margin: 2 });
        setQrDataUrl(url);
      }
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

  if (keyError) {
    return (
      <div className="min-h-screen bg-[var(--color-bg-app)] text-[#E6EDF7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[var(--color-surface)] border border-red-500/30 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-full flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-bold">Link Inválido</h1>
          <p className="text-sm text-[#8CA0BD]">A chave de acesso ao telão (k) está incorreta ou expirada.</p>
        </div>
      </div>
    );
  }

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
          <p className="text-sm text-[#8CA0BD]">Esta chamada foi encerrada pelo docente ou não está mais disponível para registro de presença.</p>
        </div>
      </div>
    );
  }

  const perc = currentState.total_alunos > 0 ? Math.round((currentState.total_presentes / currentState.total_alunos) * 100) : 0;

  return (
    <div className="min-h-screen bg-[var(--color-bg-app)] text-[#E6EDF7] p-6 flex flex-col items-center justify-between">
      <div className="max-w-6xl w-full flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[var(--color-primary)] to-[var(--color-primary-2)] flex items-center justify-center shadow-lg">
            <Tv className="w-6 h-6 text-[var(--color-bg-app)]" />
          </div>
          <div>
            <div className="text-base font-bold">{currentState.turma_nome} • {currentState.disciplina_nome}</div>
            <div className="text-sm text-[var(--color-primary)] font-semibold">{currentState.titulo || 'Aula'}</div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {networkError && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-400 text-xs">
              <AlertCircle className="w-4 h-4" />
              <span>Conexão instável (exibindo último estado)</span>
            </div>
          )}

          <div className="flex items-center gap-2 bg-[var(--color-surface)] p-1.5 rounded-2xl border border-white/10">
            <button
              onClick={() => setPeriodo('1a')}
              className={`py-2 px-4 rounded-xl text-xs font-semibold transition-all ${periodo === '1a' ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] shadow' : 'text-[#8CA0BD]'}`}
            >
              1ª Aula
            </button>
            <button
              onClick={() => setPeriodo('2a')}
              className={`py-2 px-4 rounded-xl text-xs font-semibold transition-all ${periodo === '2a' ? 'bg-[var(--color-blue)] text-[var(--color-bg-app)] shadow' : 'text-[#8CA0BD]'}`}
            >
              2ª Aula
            </button>
            <button
              onClick={() => setPeriodo('integral')}
              className={`py-2 px-4 rounded-xl text-xs font-semibold transition-all ${periodo === 'integral' ? 'bg-[var(--color-orange)] text-[var(--color-bg-app)] shadow' : 'text-[#8CA0BD]'}`}
            >
              Integral
            </button>
          </div>

          <button
            onClick={handleFullscreen}
            className="p-3 rounded-xl bg-[var(--color-surface)] border border-white/10 text-white hover:bg-white/5"
            title="Tela Cheia"
          >
            <Maximize className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-6xl w-full my-auto items-stretch">
        {/* Giant QR Card */}
        <div className="lg:col-span-2 bg-[var(--color-surface)] border-2 border-[var(--color-primary)] rounded-3xl p-8 shadow-2xl text-center space-y-6 flex flex-col items-center justify-center">
          <div className="inline-block px-4 py-1.5 rounded-full bg-[var(--color-primary)]/20 text-[var(--color-primary)] font-bold text-sm uppercase tracking-wider">
            {periodo.toUpperCase()} AULA • AO VIVO
          </div>

          <div className="bg-white p-6 rounded-3xl shadow-2xl inline-block">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="QR Code Dinâmico" className="w-80 h-80 sm:w-96 sm:h-96 object-contain" />
            ) : (
              <div className="w-80 h-80 flex items-center justify-center text-slate-400">Gerando QR...</div>
            )}
          </div>

          <div>
            <span className="inline-block px-5 py-2 rounded-full bg-[var(--color-bg-app)] border border-white/10 text-sm font-mono text-[var(--color-primary)] font-bold">
              ↺ Atualiza em {currentState.segundos_restantes}s
            </span>
          </div>

          <div className="text-sm text-[#8CA0BD]">
            Aponte a Câmera do Celular para registrar presença instantaneamente
          </div>
        </div>

        {/* Counter & First Names Live List */}
        <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-2xl space-y-5 flex flex-col justify-between">
          <div>
            <div className="text-xs uppercase font-semibold text-[#8CA0BD] tracking-wider mb-2">Presenças Confirmadas</div>
            <div className="text-3xl font-extrabold text-[var(--color-primary)] font-mono">
              {currentState.total_presentes} <span className="text-sm font-normal text-[#8CA0BD]">/ {currentState.total_alunos} ({perc}%)</span>
            </div>
            <div className="w-full bg-white/5 rounded-full h-3 mt-3 overflow-hidden">
              <div className="bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] h-full transition-all duration-500" style={{ width: `${Math.min(perc, 100)}%` }} />
            </div>
          </div>

          <div className="flex-1 space-y-2 mt-4">
            <div className="text-xs font-bold text-[#8CA0BD] uppercase tracking-wider">Últimos Alunos (Primeiro Nome)</div>
            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {currentState.alunos_recentes && currentState.alunos_recentes.length > 0 ? (
                currentState.alunos_recentes.map((nomeCompleto: string, idx: number) => {
                  const primeiroNome = nomeCompleto.split(' ')[0];
                  return (
                    <div key={idx} className="bg-[var(--color-bg-header)] p-3 rounded-xl border border-white/5 text-xs flex items-center justify-between">
                      <span className="font-medium text-white">{primeiroNome}</span>
                      <CheckCircle className="w-4 h-4 text-emerald-400" />
                    </div>
                  );
                })
              ) : (
                <div className="text-xs text-[#8CA0BD] text-center py-6">Aguardando check-ins...</div>
              )}
            </div>
          </div>

          <div className="text-center text-[10px] text-[#8CA0BD] pt-2 border-t border-white/5">
            BMF4 • UNINOVE Medicina
          </div>
        </div>
      </div>
    </div>
  );
};

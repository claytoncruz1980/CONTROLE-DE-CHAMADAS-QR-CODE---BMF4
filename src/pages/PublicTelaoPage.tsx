import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Tv, Lock, CheckCircle } from 'lucide-react';
import QRCode from 'qrcode';

interface PublicTelaoPageProps {
  chamadaId: string;
  telaoKey: string;
}

export const PublicTelaoPage: React.FC<PublicTelaoPageProps> = ({ chamadaId, telaoKey }) => {
  const [periodo, setPeriodo] = useState<'1a' | '2a' | 'integral'>('1a');
  const [state, setState] = useState<any>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchState = async () => {
    try {
      const periodParam = periodo === 'integral' ? '1a' : periodo;
      const { data, error: err } = await supabase.rpc('telao_estado', {
        p_chamada_id: chamadaId,
        p_key: telaoKey,
        p_periodo: periodParam,
      });
      if (err) throw err;
      setState(data);
      if (data && data.token) {
        const url = await QRCode.toDataURL(data.token, { width: 400, margin: 2 });
        setQrDataUrl(url);
      }
      setError(null);
    } catch (err: any) {
      console.error('Erro no telão público:', err);
      setError(err.message || 'Chave inválida ou chamada encerrada.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchState();
    const interval = setInterval(fetchState, 3000);
    return () => clearInterval(interval);
  }, [chamadaId, telaoKey, periodo]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050B1E] text-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-[#00BFA6]"></div>
      </div>
    );
  }

  if (error || !state) {
    return (
      <div className="min-h-screen bg-[#050B1E] text-[#E6EDF7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#0F1B33] border border-red-500/30 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-full flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-bold">Acesso Negado ou Aula Encerrada</h1>
          <p className="text-sm text-[#8CA0BD]">{error || 'Verifique a chave de acesso do telão.'}</p>
        </div>
      </div>
    );
  }

  const perc = state.total_alunos > 0 ? Math.round((state.total_presentes / state.total_alunos) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#050B1E] text-[#E6EDF7] p-6 flex flex-col items-center justify-between">
      <div className="max-w-4xl w-full flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#00BFA6] to-[#10B981] flex items-center justify-center">
            <Tv className="w-5 h-5 text-[#050B1E]" />
          </div>
          <div>
            <div className="text-sm font-bold">{state.turma_nome} • {state.disciplina_nome}</div>
            <div className="text-xs text-[#00BFA6]">{state.titulo}</div>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-[#0F1B33] p-1.5 rounded-2xl border border-white/10">
          <button
            onClick={() => setPeriodo('1a')}
            className={`py-1.5 px-4 rounded-xl text-xs font-semibold transition-all ${periodo === '1a' ? 'bg-[#00BFA6] text-[#050B1E]' : 'text-[#8CA0BD]'}`}
          >
            1ª Aula
          </button>
          <button
            onClick={() => setPeriodo('2a')}
            className={`py-1.5 px-4 rounded-xl text-xs font-semibold transition-all ${periodo === '2a' ? 'bg-[#38BDF8] text-[#050B1E]' : 'text-[#8CA0BD]'}`}
          >
            2ª Aula
          </button>
          <button
            onClick={() => setPeriodo('integral')}
            className={`py-1.5 px-4 rounded-xl text-xs font-semibold transition-all ${periodo === 'integral' ? 'bg-[#F97316] text-[#050B1E]' : 'text-[#8CA0BD]'}`}
          >
            Integral
          </button>
        </div>
      </div>

      <div className="bg-[#0F1B33] border-2 border-[#00BFA6] rounded-3xl p-8 shadow-2xl text-center space-y-6 max-w-lg w-full my-auto">
        <div className="inline-block px-4 py-1.5 rounded-full bg-[#00BFA6]/20 text-[#00BFA6] font-bold text-xs uppercase tracking-wider">
          {periodo.toUpperCase()} AULA • AO VIVO
        </div>

        <div className="bg-white p-6 rounded-2xl inline-block shadow-lg">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt="QR Code Dinâmico" className="w-72 h-72 mx-auto" />
          ) : (
            <div className="w-72 h-72 flex items-center justify-center text-slate-400">Gerando...</div>
          )}
        </div>

        <div>
          <span className="inline-block px-4 py-1.5 rounded-full bg-[#050B1E] border border-white/10 text-xs font-mono text-[#00BFA6]">
            ↺ Atualiza em {state.segundos_restantes}s
          </span>
        </div>

        <div className="text-xs text-[#8CA0BD]">
          Aponte a Câmera do Celular para registrar presença
        </div>

        <div className="pt-4 border-t border-white/10 flex items-center justify-between text-sm">
          <span className="text-[#8CA0BD]">Presenças Confirmadas:</span>
          <span className="font-bold text-[#00BFA6] text-lg font-mono">
            {state.total_presentes} / {state.total_alunos} ({perc}%)
          </span>
        </div>
      </div>

      <div className="text-center text-xs text-[#8CA0BD] pt-6">
        Sistema Anti-Fraude com Rotação Criptografada BMF4 • UNINOVE Medicina
      </div>
    </div>
  );
};

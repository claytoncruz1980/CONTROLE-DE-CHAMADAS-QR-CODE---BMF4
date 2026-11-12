import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { Lock, Maximize, RefreshCw, CheckCircle } from 'lucide-react';
import { QrDinamicoPanel } from '../components/QrDinamicoPanel';
import { Chamada } from '../types/db';

interface PublicTelaoPageProps {
  chamadaId: string;
  telaoKey: string;
}

export const PublicTelaoPage: React.FC<PublicTelaoPageProps> = ({ chamadaId, telaoKey }) => {
  const searchParams = new URLSearchParams(window.location.search);
  const modoCompleto = searchParams.get('modo') === 'completo';
  const paramPeriodo = (searchParams.get('p') as '1a' | '2a' | 'integral') || '1a';

  const [periodo, setPeriodo] = useState<'1a' | '2a' | 'integral'>(paramPeriodo);
  const [state, setState] = useState<any>(null);
  const [lastState, setLastState] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [networkError, setNetworkError] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [ultimoCheckin, setUltimoCheckin] = useState<{ nome: string; ra: string; horario: string } | null>(null);
  const [recentCheckins, setRecentCheckins] = useState<Array<{ nome: string; ra: string; horario: string }>>([]);
  const controlsTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Realtime subscription for live check-in confirmations on projection screen
  useEffect(() => {
    const channel = supabase.channel(`public:presencas:telao:${chamadaId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'presencas', filter: `chamada_id=eq.${chamadaId}` },
        async (payload: any) => {
          if (payload.eventType === 'DELETE') return;
          if (payload.new?.status !== 'presente') return;
          try {
            const { data: alunoData } = await supabase
              .from('alunos')
              .select('nome, ra')
              .eq('id', payload.new.aluno_id)
              .maybeSingle();

            if (alunoData) {
              const item = {
                nome: alunoData.nome,
                ra: alunoData.ra,
                horario: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
              };
              setUltimoCheckin(item);
              setRecentCheckins(prev => [item, ...prev.slice(0, 4)]);
              setTimeout(() => {
                setUltimoCheckin(null);
              }, 4500);
            }
          } catch (e) {
            console.warn('Erro ao buscar aluno no realtime:', e);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [chamadaId]);

  // Auto-hide period selector after 3s of mouse inactivity
  useEffect(() => {
    const handleActivity = () => {
      setShowControls(true);
      if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
      controlsTimerRef.current = setTimeout(() => {
        setShowControls(false);
      }, 3000);
    };
    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('touchstart', handleActivity);
    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    };
  }, []);

  // Screen Wake Lock API
  useEffect(() => {
    let wakeLock: any = null;
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator) {
          wakeLock = await (navigator as any).wakeLock.request('screen');
        }
      } catch (err) {
        // ignore
      }
    };
    requestWakeLock();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      wakeLock?.release?.().catch(() => {});
    };
  }, []);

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
    const interval = setInterval(fetchState, 5000);
    const handleOnline = () => fetchState();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') fetchState();
    };
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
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
      <div className="min-h-screen bg-[#02081a] text-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-[#00BFA6]"></div>
      </div>
    );
  }

  const currentState = state || lastState;

  if (!currentState || currentState.status !== 'aberta') {
    return (
      <div className="min-h-screen bg-[#02081a] text-[#E6EDF7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#0F1B33] border border-red-500/30 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-full flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-bold">Chamada Encerrada</h1>
          <p className="text-sm text-[#8CA0BD]">Esta chamada foi encerrada pelo docente ou não está mais disponível.</p>
        </div>
      </div>
    );
  }

  const qrSize = Math.min(window.innerWidth * 0.65, window.innerHeight * 0.55, 480);

  return (
    <div 
      onClick={() => {
        if (!document.fullscreenElement) handleFullscreen();
      }}
      className="min-h-screen bg-[#02081a] text-[#E6EDF7] p-4 flex flex-col justify-between select-none relative overflow-hidden"
    >
      {/* Live Check-in Notification Banner on Projection Screen */}
      {ultimoCheckin && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-emerald-500 text-slate-950 px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border-2 border-white/20">
          <CheckCircle className="w-7 h-7 shrink-0 text-slate-950" />
          <div>
            <div className="font-black text-sm uppercase tracking-wider">Presença Confirmada!</div>
            <div className="text-xs font-semibold">{ultimoCheckin.nome} (RA: {ultimoCheckin.ra}) • {ultimoCheckin.horario}</div>
          </div>
        </div>
      )}

      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-white/10 pb-3 px-2">
        <div className="flex items-center gap-3">
          <span className="w-3 h-3 rounded-full bg-[#00BFA6] animate-pulse" />
          <h1 className="text-lg sm:text-2xl font-black text-white tracking-wide">
            {currentState.turma_nome} • {currentState.disciplina_nome} • {currentState.titulo}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 rounded-full bg-[#00BFA6]/20 text-[#00BFA6] font-mono text-sm font-bold uppercase">
            {periodo === 'integral' ? 'Integral' : `${periodo.toUpperCase()} Aula`}
          </span>
          <div className="bg-[#0F1B33] border border-white/10 px-3 py-1 rounded-xl text-xs font-mono text-[#8CA0BD]">
            Presentes: <b className="text-white">{currentState.total_presentes}</b> / {currentState.total_alunos}
          </div>
        </div>
      </div>

      {networkError && (
        <div className="bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs px-3 py-1 rounded-lg text-center font-bold">
          Reconectando... Exibindo último estado sincronizado.
        </div>
      )}

      {/* Center QR & Code / Pin */}
      <div className="flex-1 flex flex-col items-center justify-center py-4 space-y-4">
        <div className="relative p-3 rounded-3xl bg-[#0F1B33] border border-white/15 shadow-2xl flex items-center justify-center">
          {currentState.pausada ? (
            <div className="absolute inset-0 z-20 bg-[#0F1B33]/95 flex items-center justify-center p-6 rounded-3xl backdrop-blur-sm">
              <div className="text-center space-y-3">
                <Lock className="w-16 h-16 text-amber-500 mx-auto animate-bounce" />
                <div className="text-2xl font-black text-white tracking-widest">
                  CHAMADA PAUSADA
                </div>
              </div>
            </div>
          ) : null}

          <QrDinamicoPanel chamada={{
            id: chamadaId,
            telao_key: telaoKey,
            qr_intervalo_seg: currentState.qr_intervalo_seg,
            hora_inicio: currentState.hora_inicio,
            tipo_aula: currentState.tipo_aula,
            status: currentState.status,
            etapa: currentState.status_chamada,
            pausada: currentState.pausada || false
          } as Chamada} periodo={periodo} tamanho={qrSize} />
        </div>

        {/* Code & Pin Box */}
        <div className="bg-[#0F1B33] border border-white/15 px-6 py-3 rounded-2xl flex flex-col sm:flex-row items-center gap-6 shadow-xl text-center">
          <div className="text-xs text-[#8CA0BD]">
            Sem câmera? Acesse <b className="text-white font-mono">{window.location.origin}/presenca</b>
          </div>
          <div className="flex items-center gap-4">
            <div>
              <div className="text-[10px] text-[#8CA0BD] uppercase tracking-wider">Código</div>
              <div className="text-xl sm:text-2xl font-mono font-black text-[#00BFA6]">{currentState.codigo || '—'}</div>
            </div>
            <div className="w-px h-8 bg-white/10" />
            <div>
              <div className="text-[10px] text-[#8CA0BD] uppercase tracking-wider">Senha</div>
              <div className="text-xl sm:text-2xl font-mono font-black text-amber-400">{currentState.pin || '—'}</div>
            </div>
          </div>
        </div>

        {recentCheckins.length > 0 && (
          <div className="bg-[#0F1B33]/90 border border-emerald-500/30 px-5 py-2.5 rounded-2xl text-xs flex items-center gap-3 max-w-md mx-auto shadow-xl">
            <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 animate-bounce" />
            <div className="truncate text-left">
              <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">Última Presença Confirmada</div>
              <div className="font-bold text-white">{recentCheckins[0].nome} <span className="text-[#8CA0BD] font-normal">(RA: {recentCheckins[0].ra}) • {recentCheckins[0].horario}</span></div>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between text-xs text-[#8CA0BD] px-2 pt-2 border-t border-white/10">
        <div>BMF4 Neuro • Medicina Uninove</div>
        <div className="flex items-center gap-3">
          <button
            onClick={(e) => { e.stopPropagation(); handleFullscreen(); }}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white"
            title="Tela Cheia"
          >
            <Maximize className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Discreet Period Selector (auto-hides) */}
      <div className={`fixed bottom-6 right-6 transition-opacity duration-300 z-50 ${showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <div className="flex items-center gap-1 bg-[#0F1B33]/90 backdrop-blur p-2 rounded-2xl border border-white/15 shadow-2xl">
          <button onClick={() => setPeriodo('1a')} className={`py-1.5 px-3 rounded-xl text-xs font-semibold ${periodo === '1a' ? 'bg-[#00BFA6] text-[#02081a]' : 'text-[#8CA0BD]'}`}>1ª</button>
          <button onClick={() => setPeriodo('2a')} className={`py-1.5 px-3 rounded-xl text-xs font-semibold ${periodo === '2a' ? 'bg-sky-400 text-[#02081a]' : 'text-[#8CA0BD]'}`}>2ª</button>
          <button onClick={() => setPeriodo('integral')} className={`py-1.5 px-3 rounded-xl text-xs font-semibold ${periodo === 'integral' ? 'bg-orange-400 text-[#02081a]' : 'text-[#8CA0BD]'}`}>Int</button>
        </div>
      </div>
    </div>
  );
};

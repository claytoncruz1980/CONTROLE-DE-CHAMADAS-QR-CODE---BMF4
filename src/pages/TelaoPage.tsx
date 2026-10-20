import React, { useState, useEffect, useRef } from 'react';
import { Chamada, Turma, Disciplina, Presenca, Aluno, TurmaAluno } from '../types/db';
import { supabase } from '../lib/supabase';
import { dbOps } from '../data/repository';
import { Tv, Copy, Mail, Lock, Maximize, Volume2, VolumeX, CheckCircle, Share2, Power } from 'lucide-react';
import QRCode from 'qrcode';

interface TelaoPageProps {
  chamadaId?: string;
  turmas: Turma[];
  selectedTurmaId: string;
  disciplinas: Disciplina[];
  alunos: Aluno[];
  turmaAlunos: { turma_id: string; aluno_id: string }[];
  presencas: Presenca[];
  chamadas: Chamada[];
  onExit: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSelectChamadaId?: (id: string) => void;
}

export const TelaoPage: React.FC<TelaoPageProps> = ({
  chamadaId,
  turmas,
  selectedTurmaId,
  disciplinas,
  alunos,
  turmaAlunos,
  presencas,
  chamadas,
  onExit,
  soundEnabled,
  onToggleSound,
  onSelectChamadaId,
}) => {
  const [periodo, setPeriodo] = useState<'1a' | '2a' | 'integral'>('1a');
  const [qrToken, setQrToken] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [segundosRestantes, setSegundosRestantes] = useState<number>(60);
  const [copied, setCopied] = useState(false);

  // Rule 3.4: Chamada = a que foi aberta/selecionada. Sem id, listar as abertas da turma atual para escolher.
  const turmaChamadasAbertas = chamadas.filter(c => c.turma_id === selectedTurmaId && c.status === 'aberta');
  const activeChamada = chamadas.find(c => c.id === chamadaId && c.status === 'aberta') || turmaChamadasAbertas[0];

  const turmaObj = turmas.find(t => t.id === activeChamada?.turma_id);
  const discObj = disciplinas.find(d => d.id === activeChamada?.disciplina_id);
  const totalAlunos = turmaAlunos.filter(ta => ta.turma_id === activeChamada?.turma_id).length;

  const chamadaPresencas = presencas.filter(p => p.chamada_id === activeChamada?.id);
  let totalPresentes = 0;
  let totalJustificadas = 0;

  if (activeChamada) {
    if (periodo === 'integral') {
      const alunos1a = new Set(chamadaPresencas.filter(p => p.periodo === '1a' && p.status === 'presente').map(p => p.aluno_id));
      const alunos2a = new Set(chamadaPresencas.filter(p => p.periodo === '2a' && p.status === 'presente').map(p => p.aluno_id));
      totalPresentes = Array.from(alunos1a).filter(id => alunos2a.has(id)).length;
    } else {
      totalPresentes = new Set(chamadaPresencas.filter(p => p.periodo === periodo && p.status === 'presente').map(p => p.aluno_id)).size;
      totalJustificadas = new Set(chamadaPresencas.filter(p => p.periodo === periodo && p.status === 'justificada').map(p => p.aluno_id)).size;
    }
  }

  const percPresentes = totalAlunos > 0 ? Math.round((totalPresentes / totalAlunos) * 100) : 0;

  // Sound chime helper for new presence
  const prevCountRef = useRef(totalPresentes);
  useEffect(() => {
    if (totalPresentes > prevCountRef.current && soundEnabled) {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(659.25, ctx.currentTime); // E5
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      } catch {
        // ignore
      }
    }
    prevCountRef.current = totalPresentes;
  }, [totalPresentes, soundEnabled]);

  // Fetch telao state via RPC every 3s
  useEffect(() => {
    if (!activeChamada) return;

    const fetchState = async () => {
      try {
        const { data, error } = await supabase.rpc('telao_estado', {
          p_chamada_id: activeChamada.id,
          p_key: activeChamada.telao_key,
          p_periodo: periodo,
        });
        if (error) throw error;
        if (data && data.token) {
          setQrToken(data.token);
          setSegundosRestantes(data.segundos_restantes);
          // Rule 3.4: QR codifies the full URL
          const fullUrl = `${window.location.origin}/presenca?t=${encodeURIComponent(data.token)}`;
          const url = await QRCode.toDataURL(fullUrl, { width: 400, margin: 2 });
          setQrDataUrl(url);
        }
      } catch (err) {
        console.error('Erro ao buscar estado do telão:', err);
      }
    };

    fetchState();
    const interval = setInterval(fetchState, 3000);
    return () => clearInterval(interval);
  }, [activeChamada?.id, periodo]);

  // Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setSegundosRestantes(prev => (prev > 1 ? prev - 1 : activeChamada?.qr_intervalo_seg || 60));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeChamada?.qr_intervalo_seg]);

  const publicLink = activeChamada ? `${window.location.origin}/telao/${activeChamada.id}?k=${activeChamada.telao_key}` : '';

  const handleCopyLink = () => {
    if (!publicLink) return;
    navigator.clipboard.writeText(publicLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleEmailLink = () => {
    const subject = encodeURIComponent(`Telão BMF4 – ${discObj?.nome || 'Aula'} – ${turmaObj?.nome || ''}`);
    const body = encodeURIComponent(`Acesse o link do telão público para registrar presença na aula:\n\n${publicLink}`);
    window.open(`mailto:?subject=${subject}&body=${body}`);
  };

  const handleShare = async () => {
    if (navigator.share && publicLink) {
      try {
        await navigator.share({
          title: 'Telão BMF4',
          text: `Link do Telão para Chamada: ${discObj?.nome}`,
          url: publicLink,
        });
      } catch {
        handleCopyLink();
      }
    } else {
      handleCopyLink();
    }
  };

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleEncerrar = async () => {
    if (!activeChamada) return;
    if (!window.confirm('Deseja encerrar esta chamada e retornar?')) return;
    try {
      await dbOps.encerrarChamadaRpc(activeChamada.id);
      onExit();
    } catch (err: any) {
      console.error('Erro ao encerrar chamada:', err);
    }
  };

  if (!activeChamada) {
    return (
      <div className="space-y-6 pb-20 max-w-2xl mx-auto pt-12">
        <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-8 text-center space-y-4 shadow-xl">
          <div className="w-16 h-16 rounded-full bg-white/5 text-[#8CA0BD] flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold">Nenhuma Chamada Aberta</h2>
          <p className="text-sm text-[#8CA0BD]">Selecione uma aula aberta da turma atual para projetar o Telão QR:</p>

          <div className="space-y-2 pt-2 text-left">
            {turmaChamadasAbertas.map(c => {
              const disc = disciplinas.find(d => d.id === c.disciplina_id);
              return (
                <div
                  key={c.id}
                  onClick={() => onSelectChamadaId && onSelectChamadaId(c.id)}
                  className="bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/10 flex items-center justify-between cursor-pointer hover:border-[var(--color-primary)] transition-all"
                >
                  <div>
                    <div className="font-bold text-white text-sm">{c.titulo || disc?.nome || 'Aula'}</div>
                    <div className="text-xs text-[#8CA0BD]">{turmaObj?.nome} • {c.data_aula}</div>
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs">
                    Abrir Telão
                  </span>
                </div>
              );
            })}
            {turmaChamadasAbertas.length === 0 && (
              <div className="text-center text-xs text-[#8CA0BD] py-4">Nenhuma chamada aberta nesta turma no momento.</div>
            )}
          </div>
          <button
            onClick={onExit}
            className="py-2.5 px-6 rounded-xl bg-white/10 text-white text-xs font-medium hover:bg-white/20 mt-4"
          >
            ← Voltar para Chamadas
          </button>
        </div>
      </div>
    );
  }

  const listPresencasPeriodo = chamadaPresencas.filter(p => periodo === 'integral' ? (p.periodo === '1a' || p.periodo === '2a') : p.periodo === periodo);

  return (
    <div className="space-y-6 pb-20 max-w-6xl mx-auto">
      {/* Top bar */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-4 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onExit}
            className="py-2 px-4 rounded-xl bg-white/5 text-white text-xs font-semibold hover:bg-white/10 transition-colors"
          >
            ← Voltar
          </button>
          <div className="text-sm font-bold text-white">
            {turmaObj?.nome} • {discObj?.nome} — <span className="text-[var(--color-primary)]">{activeChamada.titulo || 'Aula'}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleCopyLink}
            className="py-2 px-3 rounded-xl bg-[var(--color-bg-header)] border border-white/10 text-xs text-[var(--color-primary)] hover:bg-white/5 flex items-center gap-1.5 font-medium"
          >
            {copied ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Link Copiado!' : 'Link Modo Telão'}</span>
          </button>
          <button
            onClick={handleEmailLink}
            className="py-2 px-3 rounded-xl bg-[var(--color-bg-header)] border border-white/10 text-xs text-white hover:bg-white/5 flex items-center gap-1.5"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Enviar por e-mail</span>
          </button>
          <button
            onClick={handleShare}
            className="py-2 px-3 rounded-xl bg-[var(--color-bg-header)] border border-white/10 text-xs text-white hover:bg-white/5 flex items-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Compartilhar</span>
          </button>
          <button
            onClick={onToggleSound}
            className={`p-2 rounded-xl border ${soundEnabled ? 'bg-[var(--color-primary)]/10 border-[var(--color-primary)]/30 text-[var(--color-primary)]' : 'bg-[var(--color-bg-header)] border-white/5 text-[#8CA0BD]'}`}
            title="Alternar Som de Confirmação"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            onClick={handleFullscreen}
            className="p-2 rounded-xl bg-[var(--color-bg-header)] border border-white/5 text-white hover:bg-white/5"
            title="Tela Cheia"
          >
            <Maximize className="w-4 h-4" />
          </button>
          <button
            onClick={handleEncerrar}
            className="py-2 px-3.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 flex items-center gap-1.5 shadow"
          >
            <Power className="w-3.5 h-3.5" />
            <span>Encerrar</span>
          </button>
        </div>
      </div>

      {/* Period Tabs */}
      <div className="flex items-center justify-center gap-3 bg-[var(--color-surface)] p-2 rounded-2xl border border-white/10 max-w-md mx-auto">
        <button
          onClick={() => setPeriodo('1a')}
          className={`flex-1 py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
            periodo === '1a' ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] shadow-md' : 'text-[#8CA0BD] hover:text-white'
          }`}
        >
          1ª Aula
        </button>
        <button
          onClick={() => setPeriodo('2a')}
          className={`flex-1 py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
            periodo === '2a' ? 'bg-[var(--color-blue)] text-[var(--color-bg-app)] shadow-md' : 'text-[#8CA0BD] hover:text-white'
          }`}
        >
          2ª Aula
        </button>
        <button
          onClick={() => setPeriodo('integral')}
          className={`flex-1 py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
            periodo === 'integral' ? 'bg-[var(--color-orange)] text-[var(--color-bg-app)] shadow-md' : 'text-[#8CA0BD] hover:text-white'
          }`}
        >
          Chamada Integral
        </button>
      </div>

      {/* Main Grid: Giant QR + Presences Live Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Giant QR Card */}
        <div className="lg:col-span-2 bg-[var(--color-surface)] border-2 border-[var(--color-primary)] rounded-3xl p-8 shadow-2xl text-center space-y-6 flex flex-col items-center justify-center">
          <div className="inline-block px-4 py-1.5 rounded-full bg-[var(--color-primary)]/20 text-[var(--color-primary)] font-bold text-xs uppercase tracking-wider">
            {periodo.toUpperCase()} AULA • AO VIVO
          </div>
          <div className="text-base font-bold text-white">
            {turmaObj?.nome} • {activeChamada.titulo || discObj?.nome}
          </div>

          <div className="bg-white p-6 rounded-3xl shadow-2xl inline-block">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="QR Code Dinâmico" className="w-72 h-72 sm:w-80 sm:h-80 object-contain mx-auto" />
            ) : (
              <div className="w-72 h-72 flex items-center justify-center text-slate-400">Gerando QR Dinâmico...</div>
            )}
          </div>

          <div>
            <span className="inline-block px-4 py-1.5 rounded-full bg-[var(--color-bg-app)] border border-white/10 text-xs font-mono text-[var(--color-primary)] font-bold">
              ↺ Próxima rotação em {segundosRestantes}s
            </span>
          </div>

          <div className="text-xs text-[#8CA0BD]">
            Aponte a câmera do smartphone para o QR Code para registrar sua presença instantaneamente
          </div>
        </div>

        {/* Confirmed Presences Panel */}
        <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-2xl space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="font-bold text-xs uppercase tracking-wider flex items-center gap-2 text-[#8CA0BD]">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Presenças Confirmadas</span>
              </div>
              <div className="text-xs font-mono text-[var(--color-primary)] font-bold">
                {totalPresentes} / {totalAlunos} ({percPresentes}%)
              </div>
            </div>

            <div className="w-full bg-white/5 rounded-full h-3 mb-4 overflow-hidden">
              <div className="bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] h-full transition-all duration-500" style={{ width: `${Math.min(percPresentes, 100)}%` }} />
            </div>

            {totalJustificadas > 0 && (
              <div className="text-[11px] text-amber-400 mb-2">
                * {totalJustificadas} aluno(s) com atestado justificado neste período.
              </div>
            )}
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto max-h-80 pr-1">
            <div className="text-[10px] uppercase font-semibold text-[#8CA0BD]">Últimos Check-ins em Tempo Real</div>
            {listPresencasPeriodo.length === 0 ? (
              <div className="text-center py-12 text-xs text-[#8CA0BD]">
                Aguardando leituras de QR...
              </div>
            ) : (
              listPresencasPeriodo.map((pRecord) => {
                const aluno = alunos.find(a => a.id === pRecord.aluno_id);
                return (
                  <div key={pRecord.id} className="flex items-center justify-between bg-[var(--color-bg-header)] p-3 rounded-xl border border-white/5 text-xs">
                    <div className="font-medium text-white truncate max-w-[180px]">{aluno?.nome || 'Aluno'} <span className="text-[#8CA0BD] font-mono">({aluno?.ra})</span></div>
                    <div className={`font-bold capitalize px-2 py-0.5 rounded text-[10px] ${
                      pRecord.status === 'presente' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                    }`}>
                      {pRecord.status} ({pRecord.origem})
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="text-center text-[10px] text-[#8CA0BD] pt-3 border-t border-white/5">
            BMF4 • Segurança Criptografada Ativa
          </div>
        </div>
      </div>
    </div>
  );
};

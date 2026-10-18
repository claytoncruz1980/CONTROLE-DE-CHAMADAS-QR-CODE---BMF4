import React, { useState, useEffect } from 'react';
import { Chamada, Turma, Disciplina, Presenca, Aluno, TurmaAluno } from '../types/db';
import { dbOps } from '../data/repository';
import { supabase } from '../lib/supabase';
import { Tv, Copy, Mail, Lock, Maximize, Volume2, VolumeX, CheckCircle } from 'lucide-react';
import QRCode from 'qrcode';

interface TelaoPageProps {
  chamadaId?: string;
  turmas: Turma[];
  disciplinas: Disciplina[];
  alunos: Aluno[];
  turmaAlunos: { turma_id: string; aluno_id: string }[];
  presencas: Presenca[];
  chamadas: Chamada[];
  onExit: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export const TelaoPage: React.FC<TelaoPageProps> = ({
  chamadaId,
  turmas,
  disciplinas,
  alunos,
  turmaAlunos,
  presencas,
  chamadas,
  onExit,
  soundEnabled,
  onToggleSound,
}) => {
  const [periodo, setPeriodo] = useState<'1a' | '2a' | 'integral'>('1a');
  const [qrToken, setQrToken] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [segundosRestantes, setSegundosRestantes] = useState<number>(60);
  const [copied, setCopied] = useState(false);

  const activeChamada = chamadas.find(c => c.id === chamadaId) || chamadas.find(c => c.status === 'aberta');
  const turmaObj = turmas.find(t => t.id === activeChamada?.turma_id);
  const discObj = disciplinas.find(d => d.id === activeChamada?.disciplina_id);

  const totalAlunos = turmaAlunos.filter(ta => ta.turma_id === activeChamada?.turma_id).length;
  const chamadaPresencas = presencas.filter(p => p.chamada_id === activeChamada?.id && (periodo === 'integral' ? true : p.periodo === periodo));
  const totalPresentes = new Set(chamadaPresencas.map(p => p.aluno_id)).size;
  const percPresentes = totalAlunos > 0 ? Math.round((totalPresentes / totalAlunos) * 100) : 0;

  // Fetch telao state via RPC periodically or update token
  useEffect(() => {
    if (!activeChamada) return;

    const fetchState = async () => {
      try {
        const periodParam = periodo === 'integral' ? '1a' : periodo;
        const { data, error } = await supabase.rpc('telao_estado', {
          p_chamada_id: activeChamada.id,
          p_key: activeChamada.telao_key,
          p_periodo: periodParam,
        });
        if (error) throw error;
        if (data && data.token) {
          setQrToken(data.token);
          setSegundosRestantes(data.segundos_restantes);
          const url = await QRCode.toDataURL(data.token, { width: 350, margin: 2 });
          setQrDataUrl(url);
        }
      } catch (err) {
        console.error('Erro ao buscar estado do telão:', err);
      }
    };

    fetchState();
    const interval = setInterval(fetchState, 3000);
    return () => clearInterval(interval);
  }, [activeChamada, periodo]);

  // Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setSegundosRestantes(prev => (prev > 1 ? prev - 1 : activeChamada?.qr_intervalo_seg || 60));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeChamada]);

  const publicLink = `${window.location.origin}/telao/${activeChamada?.id}?k=${activeChamada?.telao_key}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleEmailLink = () => {
    const subject = encodeURIComponent(`Link Telão BMF4 - ${discObj?.nome || 'Aula'}`);
    const body = encodeURIComponent(`Acesse o link do telão público para registrar presença:\n\n${publicLink}`);
    window.open(`mailto:?subject=${subject}&body=${body}`);
  };

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  if (!activeChamada || activeChamada.status !== 'aberta') {
    return (
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-12 text-center space-y-4 shadow-xl">
        <div className="w-16 h-16 rounded-full bg-white/5 text-[#8CA0BD] flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold">Nenhuma Chamada Aberta</h2>
        <p className="text-sm text-[#8CA0BD]">Abra uma chamada na aba Chamada para projetar o Telão QR.</p>
        <button
          onClick={onExit}
          className="py-2.5 px-6 rounded-xl bg-[#00BFA6] text-[#050B1E] font-bold text-xs"
        >
          Voltar para Chamadas
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 max-w-4xl mx-auto">
      {/* Top action bar */}
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-4 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onExit}
            className="py-2 px-4 rounded-xl bg-white/5 text-white text-xs font-semibold hover:bg-white/10 transition-colors"
          >
            ← Sair Telão
          </button>
          <div className="text-xs font-bold text-white">
            {turmaObj?.nome} • {discObj?.nome}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleCopyLink}
            className="py-2 px-3 rounded-xl bg-[#0B1730] border border-white/10 text-xs text-[#00BFA6] hover:bg-white/5 flex items-center gap-1.5"
          >
            {copied ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Link Copiado!' : 'Link Modo Telão'}</span>
          </button>
          <button
            onClick={handleEmailLink}
            className="py-2 px-3 rounded-xl bg-[#0B1730] border border-white/10 text-xs text-white hover:bg-white/5 flex items-center gap-1.5"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Enviar por e-mail</span>
          </button>
          <button
            onClick={onToggleSound}
            className={`p-2 rounded-xl border ${soundEnabled ? 'bg-[#00BFA6]/10 border-[#00BFA6]/30 text-[#00BFA6]' : 'bg-[#0B1730] border-white/5 text-[#8CA0BD]'}`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            onClick={handleFullscreen}
            className="p-2 rounded-xl bg-[#0B1730] border border-white/5 text-white hover:bg-white/5"
            title="Tela Cheia"
          >
            <Maximize className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Period Tabs */}
      <div className="flex items-center justify-center gap-3 bg-[#0F1B33] p-2 rounded-2xl border border-white/10 max-w-md mx-auto">
        <button
          onClick={() => setPeriodo('1a')}
          className={`flex-1 py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
            periodo === '1a' ? 'bg-[#00BFA6] text-[#050B1E] shadow-md' : 'text-[#8CA0BD] hover:text-white'
          }`}
        >
          1ª Aula
        </button>
        <button
          onClick={() => setPeriodo('2a')}
          className={`flex-1 py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
            periodo === '2a' ? 'bg-[#38BDF8] text-[#050B1E] shadow-md' : 'text-[#8CA0BD] hover:text-white'
          }`}
        >
          2ª Aula
        </button>
        <button
          onClick={() => setPeriodo('integral')}
          className={`flex-1 py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
            periodo === 'integral' ? 'bg-[#F97316] text-[#050B1E] shadow-md' : 'text-[#8CA0BD] hover:text-white'
          }`}
        >
          Chamada Integral
        </button>
      </div>

      {/* QR Display Card */}
      <div className="bg-[#0F1B33] border-2 border-[#00BFA6] rounded-3xl p-8 shadow-2xl text-center space-y-6 max-w-lg mx-auto">
        <div className="inline-block px-4 py-1.5 rounded-full bg-[#00BFA6]/20 text-[#00BFA6] font-bold text-xs uppercase tracking-wider">
          {periodo.toUpperCase()} AULA
        </div>
        <div className="text-sm font-semibold text-white">
          {turmaObj?.nome} • {activeChamada.titulo || discObj?.nome}
        </div>

        <div className="bg-white p-6 rounded-2xl inline-block shadow-lg">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt="QR Code Dinâmico" className="w-64 h-64 mx-auto" />
          ) : (
            <div className="w-64 h-64 flex items-center justify-center text-slate-400">Gerando QR...</div>
          )}
        </div>

        <div>
          <span className="inline-block px-4 py-1.5 rounded-full bg-[#050B1E] border border-white/10 text-xs font-mono text-[#00BFA6]">
            ↺ Atualiza em {segundosRestantes}s
          </span>
        </div>

        <div className="text-xs text-[#8CA0BD]">
          Aponte a Câmera do Celular • {periodo.toUpperCase()} Aula
        </div>
      </div>

      {/* Confirmed Presences Panel */}
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="font-bold text-sm flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>PRESENÇAS CONFIRMADAS</span>
          </div>
          <div className="text-xs font-mono text-[#00BFA6] font-bold">
            {totalPresentes} / {totalAlunos} ({percPresentes}%)
          </div>
        </div>

        <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
          {chamadaPresencas.length === 0 ? (
            <div className="text-center py-8 text-xs text-[#8CA0BD]">
              Aguardando confirmações...
            </div>
          ) : (
            chamadaPresencas.map(p => {
              const aluno = alunos.find(a => a.id === p.aluno_id);
              return (
                <div key={p.id} className="flex items-center justify-between bg-[#0B1730] p-3 rounded-xl border border-white/5 text-xs">
                  <div className="font-medium text-white">{aluno?.nome || 'Aluno'} <span className="text-[#8CA0BD] font-mono">({aluno?.ra})</span></div>
                  <div className="text-emerald-400 font-bold capitalize">{p.status} ({p.origem})</div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

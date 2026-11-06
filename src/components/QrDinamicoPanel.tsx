import React, { useEffect, useRef, useState } from 'react';
import { Lock, Clock, Sparkles, Mail } from 'lucide-react';
import QRCode from 'qrcode';
import { supabase } from '../lib/supabase';
import { Chamada } from '../types/db';

export type PeriodoQr = '1a' | '2a' | 'integral';

interface Props {
  chamada: Chamada;
  periodo: PeriodoQr;
  /** tamanho do QR em px (quadrado) */
  tamanho?: number;
}

/**
 * QR dinâmico moderno em SVG vetorial de alta definição (crispEdges) + código curto + senha rotativa.
 * Configurado com Error Correction Level 'L' e quiet zone (margem 4) para eliminação de moiré
 * e leitura instantânea estável em câmeras Android/iOS/Google Lens sem sumir ou engasgar.
 */
export const QrDinamicoPanel: React.FC<Props> = ({ chamada, periodo, tamanho = 360 }) => {
  const [qrSvg, setQrSvg] = useState<string>('');
  const [segundos, setSegundos] = useState<number>(chamada.qr_intervalo_seg || 60);
  const [erro, setErro] = useState<string | null>(null);
  const [horaAtual, setHoraAtual] = useState(() => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  const ultimoToken = useRef('');
  const gerandoRef = useRef(false);

  useEffect(() => {
    const clockTimer = setInterval(() => {
      setHoraAtual(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => clearInterval(clockTimer);
  }, []);

  const handleEmailLink = () => {
    try {
      const publicLink = `${window.location.origin}/telao/${chamada.id}?k=${chamada.telao_key}`;
      const subject = encodeURIComponent(`Link Telão BMF4 - ${chamada.titulo || 'Aula'}`);
      const body = encodeURIComponent(`Acesse o link do telão público para registrar presença:\n\n${publicLink}`);
      window.location.href = `mailto:?subject=${subject}&body=${body}`;
    } catch (e) {
      console.warn('Erro ao abrir mailto:', e);
    }
  };

  useEffect(() => {
    let vivo = true;

    const buscar = async () => {
      if (gerandoRef.current) return;
      gerandoRef.current = true;
      try {
        const { data, error } = await supabase.rpc('telao_estado', {
          p_chamada_id: chamada.id,
          p_key: chamada.telao_key,
          p_periodo: periodo,
        });
        if (error) throw error;
        if (!vivo || !data) return;
        setErro(null);
        setSegundos(data.segundos_restantes);

        if (data.token && data.token !== ultimoToken.current) {
          ultimoToken.current = data.token;
          const link = `${window.location.origin}/presenca?t=${encodeURIComponent(data.token)}`;
          
          const svg = await QRCode.toString(link, {
            type: 'svg',
            margin: 4,
            errorCorrectionLevel: 'L',
            color: { dark: '#000000', light: '#ffffff' },
          });

          if (vivo) setQrSvg(svg);
        }
      } catch (e: any) {
        if (vivo) setErro(e?.message || 'Sem conexão com o servidor. Tentando de novo…');
      } finally {
        gerandoRef.current = false;
      }
    };

    buscar();
    const iv = setInterval(buscar, 3000);
    return () => { vivo = false; clearInterval(iv); };
  }, [chamada.id, chamada.telao_key, periodo]);

  useEffect(() => {
    const t = setInterval(() => setSegundos(s => (s > 1 ? s - 1 : chamada.qr_intervalo_seg || 60)), 1000);
    return () => clearInterval(t);
  }, [chamada.qr_intervalo_seg]);

  const horarioInicioStr = chamada.hora_inicio ? chamada.hora_inicio.slice(0, 5) : '--:--';

  return (
    <div className="flex flex-col items-center text-center space-y-4 w-full">
      {/* Horário da Chamada + Relógio em Tempo Real */}
      <div className="flex items-center justify-center gap-2.5 px-4 py-2 rounded-2xl bg-[var(--color-bg-header)] border border-white/10 text-xs shadow-md flex-wrap">
        <div className="flex items-center gap-1.5 text-amber-400 font-semibold font-mono">
          <Clock className="w-3.5 h-3.5 text-amber-400" />
          <span>Início: <strong className="text-white">{horarioInicioStr}</strong></span>
        </div>
        <span className="text-white/20">•</span>
        <div className="flex items-center gap-1.5 text-[var(--color-primary)] font-mono font-bold">
          <span className="w-2 h-2 rounded-full bg-[var(--color-primary)] animate-pulse" />
          <span>Hora Certa: {horaAtual}</span>
        </div>
      </div>

      {/* Badge do Tipo de Aula / Período */}
      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--color-primary)]/20 border border-[var(--color-primary)]/40 text-[var(--color-primary)] font-bold text-xs uppercase tracking-wider">
        <span className="w-2 h-2 rounded-full bg-[var(--color-primary)] animate-pulse" />
        <span>
          {chamada.tipo_aula === 'atividade' ? 'Atividade' : 
           periodo === 'integral' ? 'Chamada Integral' : 
           periodo === '1a' ? '1ª Aula' : '2ª Aula'}
        </span>
      </div>

      {/* Container Moderno do QR Code com Canto Alvo e Fundo Branco Puro */}
      <div className="relative p-2 rounded-3xl bg-gradient-to-b from-white/10 to-transparent border border-white/10 shadow-2xl">
        <div className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-[var(--color-primary)] rounded-tl-xl pointer-events-none" />
        <div className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-[var(--color-primary)] rounded-tr-xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-[var(--color-primary)] rounded-bl-xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-[var(--color-primary)] rounded-br-xl pointer-events-none" />

        <div
          className="bg-white p-3 sm:p-4 rounded-2xl shadow-xl relative flex items-center justify-center overflow-hidden transition-all duration-300"
          style={{ width: tamanho, height: tamanho, maxWidth: '85vw', maxHeight: '85vw' }}
        >
          {chamada.pausada || (chamada.etapa !== 'p1_aberta' && chamada.etapa !== 'p2_aberta' && chamada.tipo_aula !== 'atividade') ? (
            <div className="absolute inset-0 z-20 bg-[#0F1B33]/95 flex items-center justify-center p-6 rounded-2xl backdrop-blur-sm">
              <div className="text-center space-y-3">
                <Lock className="w-12 h-12 text-amber-500 mx-auto" />
                <div className="text-lg font-bold text-white">
                  {chamada.pausada ? 'CHAMADA PAUSADA' : 'QR INDISPONÍVEL'}
                </div>
                <div className="text-xs text-[#8CA0BD]">
                  {chamada.etapa === 'intervalo' ? 'Aguardando 2ª chamada...' : 'Novos registros bloqueados.'}
                </div>
              </div>
            </div>
          ) : null}

          {qrSvg ? (
            <div
              className="w-full h-full flex items-center justify-center [&>svg]:w-full [&>svg]:h-full [&>svg]:block transition-opacity duration-300"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-slate-400 text-sm gap-2">
              <div className="w-8 h-8 rounded-full border-2 border-slate-300 border-t-[var(--color-primary)] animate-spin" />
              <span className="text-xs font-medium">Carregando QR...</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-center gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-semibold">
          <Sparkles className="w-3 h-3 text-emerald-400" />
          <span>Leitura rápida</span>
        </span>
        <span className="inline-block px-3 py-1 rounded-full bg-[var(--color-bg-app)] border border-white/10 text-[11px] font-mono text-[var(--color-primary)]">
          ↺ Atualiza em {segundos}s
        </span>
        <button
          onClick={handleEmailLink}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[#8CA0BD] text-[11px] font-semibold hover:bg-white/10 hover:text-white transition-all"
        >
          <Mail className="w-3 h-3" />
          <span>Enviar Link</span>
        </button>
      </div>

      {erro && <div className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-xl">{erro}</div>}
    </div>
  );
};

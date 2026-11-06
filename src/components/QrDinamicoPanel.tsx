import React, { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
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
 * QR dinâmico + código curto + senha rotativa de uma chamada aberta.
 * Usado no Telão e dentro da aba Chamada (o mesmo componente, a mesma fonte: RPC telao_estado).
 */
export const QrDinamicoPanel: React.FC<Props> = ({ chamada, periodo, tamanho = 288 }) => {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [codigo, setCodigo] = useState<string>(chamada.codigo || '');
  const [pin, setPin] = useState('');
  const [segundos, setSegundos] = useState<number>(chamada.qr_intervalo_seg || 60);
  const [erro, setErro] = useState<string | null>(null);
  const ultimoToken = useRef('');

  useEffect(() => {
    let vivo = true;
    ultimoToken.current = '';
    setQrDataUrl('');
    setPin('');

    const buscar = async () => {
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
        setCodigo(data.codigo || '');
        setPin(data.pin || '');
        if (data.token && data.token !== ultimoToken.current) {
          ultimoToken.current = data.token;
          const link = `${window.location.origin}/presenca?t=${encodeURIComponent(data.token)}`;
          const url = await QRCode.toDataURL(link, { width: tamanho * 2, margin: 2 });
          if (vivo) setQrDataUrl(url);
        }
      } catch (e: any) {
        if (vivo) setErro(e?.message || 'Sem conexão com o servidor. Tentando de novo…');
      }
    };

    buscar();
    const iv = setInterval(buscar, 3000);
    return () => { vivo = false; clearInterval(iv); };
  }, [chamada.id, chamada.telao_key, periodo, tamanho]);

  useEffect(() => {
    const t = setInterval(() => setSegundos(s => (s > 1 ? s - 1 : chamada.qr_intervalo_seg || 60)), 1000);
    return () => clearInterval(t);
  }, [chamada.qr_intervalo_seg]);

  return (
    <div className="text-center space-y-4">
      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--color-primary)]/20 border border-[var(--color-primary)]/40 text-[var(--color-primary)] font-bold text-xs uppercase tracking-wider mb-1">
        <span className="w-2 h-2 rounded-full bg-[var(--color-primary)] animate-pulse" />
        <span>
          {chamada.tipo_aula === 'atividade' ? 'Atividade' : 
           periodo === 'integral' ? 'Chamada Integral' : 
           periodo === '1a' ? '1ª Aula' : '2ª Aula'}
        </span>
      </div>

      <div className="bg-white p-4 rounded-2xl inline-block shadow-lg relative">
        {chamada.pausada || (chamada.etapa !== 'p1_aberta' && chamada.etapa !== 'p2_aberta') ? (
          <div className="absolute inset-0 z-20 bg-[#0F1B33]/90 flex items-center justify-center p-6 rounded-2xl">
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
        {qrDataUrl ? (
          <img src={qrDataUrl} alt="QR Code Dinâmico" style={{ width: tamanho, height: tamanho }} className="mx-auto object-contain" />
        ) : (
          <div style={{ width: tamanho, height: tamanho }} className="flex items-center justify-center text-slate-400 text-sm">
            Gerando QR...
          </div>
        )}
      </div>

      <div>
        <span className="inline-block px-4 py-1.5 rounded-full bg-[var(--color-bg-app)] border border-white/10 text-xs font-mono text-[var(--color-primary)]">
          ↺ Atualiza em {segundos}s
        </span>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[var(--color-bg-header)] p-4 max-w-sm mx-auto">
        <div className="text-[10px] uppercase tracking-wider text-[#8CA0BD] mb-2">
          Sem câmera? Abra {window.location.host}/presenca e digite
        </div>
        <div className="flex items-center justify-center gap-6">
          <div>
            <div className="text-[10px] text-[#8CA0BD] uppercase">Código da aula</div>
            <div className="font-mono font-extrabold text-xl text-white tracking-wider">{codigo || '—'}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#8CA0BD] uppercase">Senha</div>
            <div className="font-mono font-extrabold text-xl text-[var(--color-primary)] tracking-[0.2em]">
              {pin ? `${pin.slice(0, 3)} ${pin.slice(3)}` : '—'}
            </div>
          </div>
        </div>
      </div>

      {erro && <div className="text-xs text-amber-400">{erro}</div>}
    </div>
  );
};

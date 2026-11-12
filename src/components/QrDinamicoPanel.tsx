import React, { useEffect, useRef, useState } from 'react';
import { Lock, Clock, Sparkles, Mail, Copy, Check } from 'lucide-react';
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
  const [pausada, setPausada] = useState<boolean>(Boolean(chamada.pausada));
  const [qrSvg, setQrSvg] = useState<string>('');
  const [segundos, setSegundos] = useState<number>(chamada.qr_intervalo_seg || 60);
  const [erro, setErro] = useState<string | null>(null);
  const [horaAtual, setHoraAtual] = useState(() => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  const ultimoToken = useRef('');
  const gerandoRef = useRef(false);

  useEffect(() => {
    setPausada(Boolean(chamada.pausada));
  }, [chamada.pausada]);

  useEffect(() => {
    const clockTimer = setInterval(() => {
      setHoraAtual(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => clearInterval(clockTimer);
  }, []);

  // ---- Enviar / copiar o link do telão (modo projeção) ----
  const [menuAberto, setMenuAberto] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [emailPara, setEmailPara] = useState<string>(() => {
    try { return localStorage.getItem('bmf4_email_telao') || ''; } catch { return ''; }
  });

  // O link leva o período atual (?p=) para abrir já na aula certa
  const montarLink = () =>
    `${window.location.origin}/telao/${chamada.id}?k=${chamada.telao_key}&p=${periodo}`;
  const assuntoEmail = () => `Telão BMF4 – ${chamada.titulo || 'Aula'}`;
  const corpoEmail = () =>
    `Link do telão com o QR Code da chamada:\n\n${montarLink()}\n\n` +
    `1) Abra este link no computador da sala.\n` +
    `2) Aperte F11 para tela cheia.\n` +
    `3) Os alunos escaneiam o QR ou usam o código e a senha.`;

  const lembrarEmail = () => {
    try { localStorage.setItem('bmf4_email_telao', emailPara.trim()); } catch { /* sem armazenamento */ }
  };

  const abrirGmail = () => {
    lembrarEmail();
    const url = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(emailPara.trim())}` +
      `&su=${encodeURIComponent(assuntoEmail())}&body=${encodeURIComponent(corpoEmail())}`;
    window.open(url, '_blank', 'noopener');
    setMenuAberto(false);
  };

  const abrirOutlook = () => {
    lembrarEmail();
    const url = `https://outlook.office.com/mail/deeplink/compose?to=${encodeURIComponent(emailPara.trim())}` +
      `&subject=${encodeURIComponent(assuntoEmail())}&body=${encodeURIComponent(corpoEmail())}`;
    window.open(url, '_blank', 'noopener');
    setMenuAberto(false);
  };

  const abrirProgramaEmail = () => {
    lembrarEmail();
    window.location.href = `mailto:${encodeURIComponent(emailPara.trim())}` +
      `?subject=${encodeURIComponent(assuntoEmail())}&body=${encodeURIComponent(corpoEmail())}`;
    setMenuAberto(false);
  };

  const handleCopyLink = async () => {
    const link = montarLink();
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // navegador sem permissão de área de transferência: mostra o link para copiar à mão
      window.prompt('Copie o link do telão:', link);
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
        if (typeof data.pausada === 'boolean') {
          setPausada(data.pausada);
        }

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
    const iv = setInterval(buscar, 8000);
    return () => { vivo = false; clearInterval(iv); };
  }, [chamada.id, chamada.telao_key, periodo]);

  useEffect(() => {
    const t = setInterval(() => setSegundos(s => (s > 1 ? s - 1 : chamada.qr_intervalo_seg || 60)), 1000);
    return () => clearInterval(t);
  }, [chamada.qr_intervalo_seg]);

  // Só bloqueia o QR quando a chamada foi encerrada (status vem do banco: 'aberta' ou 'encerrada').
  // A regra antiga por "etapa"/"tipo_aula" vinha do app anterior e escondia o QR em todas as chamadas.
  const encerrada = Boolean(chamada.status) && chamada.status !== 'aberta';

  const horarioInicioStr = chamada.hora_inicio ? chamada.hora_inicio.slice(0, 5) : '--:--';

  return (
    <div id="qr-dinamico-panel" className="flex flex-col items-center justify-center text-center space-y-6 w-full py-4">
      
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
          {pausada || encerrada ? (
            <div className="absolute inset-0 z-20 bg-[#0F1B33]/95 flex items-center justify-center p-6 rounded-2xl backdrop-blur-sm">
              <div className="text-center space-y-3">
                <Lock className="w-12 h-12 text-amber-500 mx-auto" />
                <div className="text-lg font-bold text-white">
                  {pausada ? 'CHAMADA PAUSADA' : 'CHAMADA ENCERRADA'}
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
              <span className="text-xs font-medium">Carregando...</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-center gap-2 flex-wrap mt-2">
        <span className="inline-block px-2 py-0.5 rounded-full bg-[var(--color-bg-app)] border border-white/10 text-[10px] font-mono text-[var(--color-primary)]">
          ↺ Atualiza em {segundos}s
        </span>
        <button
          onClick={handleCopyLink}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[#8CA0BD] text-[10px] font-semibold hover:bg-white/10 hover:text-white transition-all"
        >
          {copiado ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
          <span>{copiado ? 'Link copiado!' : 'Copiar Link'}</span>
        </button>
        <button
          onClick={() => setMenuAberto(v => !v)}
          aria-expanded={menuAberto}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[#8CA0BD] text-[10px] font-semibold hover:bg-white/10 hover:text-white transition-all"
        >
          <Mail className="w-2.5 h-2.5" />
          <span>Enviar Link</span>
        </button>
      </div>

      {menuAberto && (
        <div className="w-full max-w-sm bg-[#0B1730] border border-white/10 rounded-2xl p-3 space-y-2.5 text-left">
          <label className="block text-[10px] uppercase tracking-wider text-[#8CA0BD] font-semibold">
            Enviar para o e-mail
          </label>
          <input
            type="email"
            value={emailPara}
            onChange={(e) => setEmailPara(e.target.value)}
            placeholder="seu.email@exemplo.com"
            className="w-full bg-[#152545] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--color-primary)]"
          />
          <div className="grid grid-cols-2 gap-2">
            <button onClick={abrirGmail} className="py-2 rounded-xl bg-[var(--color-primary)] text-[#02081a] text-xs font-bold">
              Abrir no Gmail
            </button>
            <button onClick={abrirOutlook} className="py-2 rounded-xl bg-sky-400 text-[#02081a] text-xs font-bold">
              Abrir no Outlook
            </button>
          </div>
          <button
            onClick={abrirProgramaEmail}
            className="w-full py-1.5 rounded-xl bg-white/5 border border-white/10 text-[#8CA0BD] text-[11px] font-semibold hover:text-white"
          >
            Programa de e-mail do computador
          </button>
          <div className="text-[10px] text-amber-300 bg-amber-500/10 p-2 rounded-xl">
            ⚠️ "Abrir no Gmail" cria o rascunho. Você deve clicar em <b>Enviar</b> na aba do Gmail que abrir!
          </div>
        </div>
      )}

      {erro && <div className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-xl">{erro}</div>}
    </div>
  );
};
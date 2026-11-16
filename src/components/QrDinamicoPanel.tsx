import React, { useEffect, useRef, useState } from 'react';
import { Lock, Clock, Sparkles, Mail, Copy, Check, Send, Share2, X, Loader2 } from 'lucide-react';
import QRCode from 'qrcode';
import { supabase } from '../lib/supabase';
import { Chamada } from '../types/db';
import { useToast } from './ToastProvider';
import {
  buildGmailWebUrl,
  buildMailtoUrl,
  buildOutlookWebUrl,
  buildTelaoShareContent,
  canNativeShare,
  checkDirectEmailConfigured,
  copyToClipboardSafe,
  findInvalidEmail,
  getRecentEmails,
  getSavedEmail,
  isMobileDevice,
  parseRecipients,
  removeRecentEmail,
  saveEmailDestination,
  sendDirectEmail,
} from '../lib/gmailShare';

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
  const { toast } = useToast();
  const [menuAberto, setMenuAberto] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [emailPara, setEmailPara] = useState<string>(() => getSavedEmail());
  const [emailsRecentes, setEmailsRecentes] = useState<string[]>(() => getRecentEmails());
  const [directConfigured, setDirectConfigured] = useState(false);
  const [sendingDirect, setSendingDirect] = useState(false);

  useEffect(() => {
    if (menuAberto) {
      checkDirectEmailConfigured().then(setDirectConfigured);
    }
  }, [menuAberto]);

  const { publicLink, assunto, corpo } = buildTelaoShareContent({
    chamadaId: chamada.id,
    telaoKey: chamada.telao_key,
    periodo,
    titulo: chamada.titulo,
  });

  const emailInvalido = emailPara.trim() ? findInvalidEmail(emailPara) : null;
  const gmailUrl = buildGmailWebUrl(emailPara, assunto, corpo);
  const outlookUrl = buildOutlookWebUrl(emailPara, assunto, corpo);
  const mailtoUrl = buildMailtoUrl(emailPara, assunto, corpo);
  const mobile = isMobileDevice();

  const handleEnvioDireto = async () => {
    const destinatarios = parseRecipients(emailPara);
    if (destinatarios.length === 0) {
      toast('warning', 'Informe o e-mail', 'Digite o Gmail de destino antes de enviar.');
      return;
    }
    if (emailInvalido) {
      toast('warning', 'E-mail inválido', `Verifique o endereço "${emailInvalido}".`);
      return;
    }
    setSendingDirect(true);
    setEmailsRecentes(saveEmailDestination(emailPara));
    const res = await sendDirectEmail({
      to: emailPara,
      subject: assunto,
      text: corpo,
      link: publicLink,
    });
    setSendingDirect(false);

    if (res.success) {
      void copyToClipboardSafe(publicLink);
      toast('success', 'E-mail enviado!', `Entregue para ${(res.recipients || destinatarios).join(', ')}.`);
      setMenuAberto(false);
    } else {
      if (res.notConfigured) setDirectConfigured(false);
      toast('error', 'Falha no envio direto', res.error || 'Use as opções abaixo.');
    }
  };

  const handleAbrirGmail = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (emailInvalido) {
      e.preventDefault();
      toast('warning', 'E-mail inválido', `Verifique o endereço "${emailInvalido}".`);
      return;
    }
    setEmailsRecentes(saveEmailDestination(emailPara));
    void copyToClipboardSafe(corpo);
    toast('success', 'E-mail pronto e copiado!', 'Rascunho aberto (mensagem copiada caso queira colar).');
    setTimeout(() => setMenuAberto(false), 300);
  };

  const handleCompartilharCelular = async () => {
    setEmailsRecentes(saveEmailDestination(emailPara));
    try {
      await navigator.share({ title: assunto, text: corpo, url: publicLink });
      setMenuAberto(false);
    } catch {
      await handleCopyLink();
    }
  };

  const handleOutroEnvio = () => {
    setEmailsRecentes(saveEmailDestination(emailPara));
    void copyToClipboardSafe(corpo);
    setTimeout(() => setMenuAberto(false), 300);
  };

  const handleCopyLink = async () => {
    const ok = await copyToClipboardSafe(publicLink);
    if (ok) {
      setCopiado(true);
      toast('success', 'Link copiado', 'Link do telão copiado para a área de transferência.');
      setTimeout(() => setCopiado(false), 2000);
    } else {
      toast('info', 'Copiar link', 'Não foi possível copiar automaticamente.');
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

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center justify-center gap-2 flex-wrap mt-2"
      >
        <span className="inline-block px-2 py-0.5 rounded-full bg-[var(--color-bg-app)] border border-white/10 text-[10px] font-mono text-[var(--color-primary)]">
          ↺ Atualiza em {segundos}s
        </span>
        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[#8CA0BD] text-[10px] font-semibold hover:bg-white/10 hover:text-white transition-all"
        >
          {copiado ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
          <span>{copiado ? 'Link copiado!' : 'Copiar Link'}</span>
        </button>
        <button
          type="button"
          onClick={() => setMenuAberto(v => !v)}
          aria-expanded={menuAberto}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[#8CA0BD] text-[10px] font-semibold hover:bg-white/10 hover:text-white transition-all"
        >
          <Mail className="w-2.5 h-2.5" />
          <span>Enviar Link</span>
        </button>
      </div>

      {menuAberto && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm bg-[#0B1730] border border-white/10 rounded-2xl p-3.5 space-y-2.5 text-left"
        >
          <div className="flex items-center justify-between">
            <label className="block text-[10px] uppercase tracking-wider text-[#8CA0BD] font-semibold">
              Enviar link para o Gmail
            </label>
            <button onClick={() => setMenuAberto(false)} className="text-[#8CA0BD] hover:text-white text-xs">✕</button>
          </div>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={emailPara}
            onChange={(e) => setEmailPara(e.target.value)}
            placeholder="professor@gmail.com"
            className={`w-full bg-[#152545] border rounded-xl px-3 py-2 text-sm text-white focus:outline-none ${
              emailInvalido ? 'border-amber-400/70 focus:border-amber-400' : 'border-white/10 focus:border-[var(--color-primary)]'
            }`}
          />
          {emailInvalido && (
            <div className="text-[11px] text-amber-300">
              E-mail inválido: {emailInvalido}
            </div>
          )}
          {emailsRecentes.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {emailsRecentes.map((email) => (
                <span
                  key={email}
                  className={`inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-lg text-[10px] border ${
                    emailPara.trim().toLowerCase() === email
                      ? 'bg-[var(--color-primary)]/15 border-[var(--color-primary)]/50 text-[var(--color-primary)] font-semibold'
                      : 'bg-white/5 border-white/10 text-[#8CA0BD] hover:text-white'
                  }`}
                >
                  <button type="button" onClick={() => setEmailPara(email)} className="truncate max-w-[150px]">
                    {email}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmailsRecentes(removeRecentEmail(email))}
                    className="p-0.5 rounded hover:bg-white/10"
                    aria-label={`Remover ${email}`}
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
          {directConfigured && (
            <button
              type="button"
              onClick={handleEnvioDireto}
              disabled={sendingDirect}
              className="w-full py-2.5 px-3 rounded-xl bg-[var(--color-primary)] text-[#02081a] text-xs font-bold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60"
            >
              {sendingDirect ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>{sendingDirect ? 'Enviando...' : 'Enviar para o Gmail (Direto)'}</span>
            </button>
          )}
          <a
            href={mailtoUrl}
            onClick={handleAbrirGmail}
            className="w-full py-2.5 px-3 rounded-xl bg-red-600 text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-red-500 shadow"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Abrir no App de E-mail (App Nativo)</span>
          </a>
          <a
            href={gmailUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleAbrirGmail}
            className="w-full py-2 px-3 rounded-xl bg-white/10 text-white text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-white/15"
          >
            <span>Abrir no Gmail (Web)</span>
          </a>
          <div className="text-[10px] text-[#8CA0BD] leading-relaxed">
            Link e assunto já vão prontos — clique em <b className="text-white">Enviar</b> no Gmail.
          </div>
        </div>
      )}

      {erro && <div className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-xl">{erro}</div>}
    </div>
  );
};
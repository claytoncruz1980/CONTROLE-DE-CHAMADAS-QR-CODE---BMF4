import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Mail,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react';
import { useToast } from './ToastProvider';
import {
  buildGmailWebUrl,
  buildMailtoUrl,
  copyToClipboardSafe,
  findInvalidEmail,
  getRecentEmails,
  getSavedEmail,
  parseRecipients,
  removeRecentEmail,
  saveEmailDestination,
} from '../lib/gmailShare';
import { playDenialSound, playPositiveSound } from '../lib/sound';

export interface RelatorioSharePayload {
  titulo: string;
  subtitulo?: string;
  assuntoEmail: string;
  textoCompleto: string;
  textoResumoUrl: string;
  gerarPdf: () => { blob: Blob; filename: string };
  gerarExcel?: () => { blob: Blob; filename: string };
}

interface RelatorioShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: RelatorioSharePayload | null;
  currentEmail?: string;
}

export const RelatorioShareModal: React.FC<RelatorioShareModalProps> = ({
  isOpen,
  onClose,
  payload,
  currentEmail = '',
}) => {
  const { toast } = useToast();
  const [emailDestino, setEmailDestino] = useState('');
  const [recentes, setRecentes] = useState<string[]>([]);
  const [copiado, setCopiado] = useState(false);
  const [compartilhandoArquivo, setCompartilhandoArquivo] = useState<'pdf' | 'excel' | null>(null);

  useEffect(() => {
    if (isOpen) {
      setEmailDestino(getSavedEmail(currentEmail));
      setRecentes(getRecentEmails(currentEmail));
      setCopiado(false);
    }
  }, [isOpen, currentEmail]);

  if (!isOpen || !payload) return null;

  const invalidEmail = emailDestino.trim() ? findInvalidEmail(emailDestino) : null;
  const recipients = parseRecipients(emailDestino);
  const gmailUrl = buildGmailWebUrl(emailDestino, payload.assuntoEmail, payload.textoResumoUrl);
  const mailtoUrl = buildMailtoUrl(emailDestino, payload.assuntoEmail, payload.textoResumoUrl);
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(payload.textoResumoUrl)}`;

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCompartilharArquivo = async (tipo: 'pdf' | 'excel', destino?: 'whatsapp' | 'email') => {
    try {
      setCompartilhandoArquivo(tipo);
      const gerado = tipo === 'pdf' ? payload.gerarPdf() : payload.gerarExcel?.();
      if (!gerado) return;

      const mimeType =
        tipo === 'pdf'
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const file = new File([gerado.blob], gerado.filename, { type: mimeType });

      const nav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };

      if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
        try {
          await nav.share({
            title: payload.titulo,
            text: payload.textoResumoUrl,
            files: [file],
          });
          playPositiveSound();
          toast('success', 'Relatório compartilhado!', `${gerado.filename} pronto para envio.`, { silent: true });
          return;
        } catch (err: any) {
          if (err?.name === 'AbortError') {
            return;
          }
          // Se o compartilhamento nativo falhar, cai no download + abertura do canal
        }
      }

      // Fallback para navegador desktop: baixa o arquivo e abre WhatsApp / E-mail se solicitado
      triggerDownload(gerado.blob, gerado.filename);
      void copyToClipboardSafe(payload.textoCompleto);

      if (destino === 'whatsapp') {
        window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
        toast(
          'info',
          'Arquivo baixado para anexar no WhatsApp',
          `O arquivo ${gerado.filename} foi baixado e o texto foi copiado. Anexe o arquivo na conversa do WhatsApp.`
        );
      } else if (destino === 'email') {
        if (invalidEmail) {
          toast('warning', 'E-mail inválido', `Verifique o endereço "${invalidEmail}".`);
          return;
        }
        if (recipients.length > 0) {
          setRecentes(saveEmailDestination(emailDestino));
        }
        window.location.href = mailtoUrl;
        toast(
          'info',
          'Arquivo baixado para anexar no E-mail',
          `O arquivo ${gerado.filename} foi baixado. Anexe-o no rascunho de e-mail aberto.`
        );
      } else {
        playPositiveSound();
        toast('success', 'Arquivo gerado', `${gerado.filename} baixado com sucesso.`, { silent: true });
      }
    } catch (err: any) {
      playDenialSound();
      toast('error', 'Erro ao compartilhar arquivo', err?.message || 'Não foi possível preparar o arquivo.', { silent: true });
    } finally {
      setCompartilhandoArquivo(null);
    }
  };

  const handleWhatsAppTextoClick = () => {
    void copyToClipboardSafe(payload.textoCompleto);
    playPositiveSound();
    toast(
      'success',
      'Abrindo WhatsApp',
      'O resumo do relatório já vai preenchido na mensagem.',
      { silent: true }
    );
  };

  const handleEmailLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (invalidEmail) {
      e.preventDefault();
      playDenialSound();
      toast('warning', 'E-mail inválido', `Verifique o endereço "${invalidEmail}".`, { silent: true });
      return;
    }
    if (emailDestino.trim()) {
      setRecentes(saveEmailDestination(emailDestino));
    }
    void copyToClipboardSafe(payload.textoCompleto);
    playPositiveSound();
    toast(
      'success',
      'Rascunho aberto e relatório copiado!',
      'O aplicativo de e-mail abriu com assunto e conteúdo prontos.',
      { silent: true }
    );
  };

  const handleCopiarTexto = async () => {
    const ok = await copyToClipboardSafe(payload.textoCompleto);
    if (ok) {
      setCopiado(true);
      playPositiveSound();
      toast('success', 'Relatório copiado', 'Texto completo copiado para colar no WhatsApp ou E-mail.', { silent: true });
      setTimeout(() => setCopiado(false), 2000);
    } else {
      playDenialSound();
      toast('error', 'Erro ao copiar', 'Não foi possível copiar automaticamente.', { silent: true });
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl text-[#E6EDF7] space-y-5 relative my-auto">
        <div className="flex items-start justify-between border-b border-white/10 pb-4 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)]/15 text-[var(--color-primary)] flex items-center justify-center shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold truncate">Compartilhar Relatório</h2>
              <p className="text-xs text-[#8CA0BD] truncate">{payload.subtitulo || payload.titulo}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#8CA0BD] hover:text-white transition-colors shrink-0"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Compartilhar pelo WhatsApp */}
        <div className="bg-[#0B1730] border border-emerald-500/20 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 uppercase tracking-wider">
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleWhatsAppTextoClick}
              className="py-2.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-md"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Enviar Resumo</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>
            <button
              type="button"
              disabled={compartilhandoArquivo !== null}
              onClick={() => handleCompartilharArquivo('pdf', 'whatsapp')}
              className="py-2.5 px-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 hover:bg-emerald-500/25 text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <FileText className="w-4 h-4" />
              <span>{compartilhandoArquivo === 'pdf' ? 'Preparando...' : 'Enviar PDF'}</span>
            </button>
          </div>
        </div>

        {/* Compartilhar por E-mail */}
        <div className="bg-[#0B1730] border border-white/10 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-red-400 uppercase tracking-wider">
              <Mail className="w-4 h-4" />
              <span>E-mail / Gmail</span>
            </div>
            {currentEmail && emailDestino.trim().toLowerCase() !== currentEmail.trim().toLowerCase() && (
              <button
                type="button"
                onClick={() => setEmailDestino(currentEmail)}
                className="text-[11px] font-semibold text-[#00BFA6] hover:underline"
              >
                Usar meu e-mail
              </button>
            )}
          </div>

          <div>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              value={emailDestino}
              onChange={(e) => setEmailDestino(e.target.value)}
              placeholder="E-mail de destino (ex: coordenacao@uninove.br)"
              className={`w-full bg-[#152545] border rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-[#8CA0BD]/50 focus:outline-none ${
                invalidEmail ? 'border-amber-400/70 focus:border-amber-400' : 'border-white/10 focus:border-[#00BFA6]'
              }`}
            />
            {invalidEmail && (
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-amber-300">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>E-mail inválido: {invalidEmail}</span>
              </div>
            )}
            {recentes.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {recentes.map((email) => {
                  const selecionado = emailDestino.trim().toLowerCase() === email;
                  return (
                    <span
                      key={email}
                      className={`inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-lg text-[11px] border transition-colors ${
                        selecionado
                          ? 'bg-[#00BFA6]/15 border-[#00BFA6]/50 text-[#00BFA6] font-semibold'
                          : 'bg-white/5 border-white/10 text-[#8CA0BD] hover:text-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setEmailDestino(email)}
                        className="truncate max-w-[170px]"
                      >
                        {email}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRecentes(removeRecentEmail(email))}
                        className="p-0.5 rounded hover:bg-white/10 text-[#8CA0BD] hover:text-white"
                        aria-label={`Remover ${email}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <a
              href={mailtoUrl}
              onClick={handleEmailLinkClick}
              className="py-2.5 px-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-md"
            >
              <Mail className="w-4 h-4" />
              <span>App de E-mail</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>
            <a
              href={gmailUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleEmailLinkClick}
              className="py-2.5 px-3.5 rounded-xl bg-white/10 border border-white/10 hover:bg-white/15 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#00BFA6]" />
              <span>Gmail (Web)</span>
            </a>
          </div>
        </div>

        {/* Compartilhar Arquivo Direto / Copiar */}
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={compartilhandoArquivo !== null}
              onClick={() => handleCompartilharArquivo('pdf')}
              className="py-2.5 px-3.5 rounded-xl bg-[var(--color-primary)]/15 border border-[var(--color-primary)]/30 hover:bg-[var(--color-primary)]/25 text-[var(--color-primary)] font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <Share2 className="w-4 h-4" />
              <span>{compartilhandoArquivo === 'pdf' ? 'Gerando PDF...' : 'Compartilhar / Baixar PDF'}</span>
            </button>

            {payload.gerarExcel && (
              <button
                type="button"
                disabled={compartilhandoArquivo !== null}
                onClick={() => handleCompartilharArquivo('excel')}
                className="py-2.5 px-3.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{compartilhandoArquivo === 'excel' ? 'Gerando Excel...' : 'Compartilhar / Baixar Excel'}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopiarTexto}
            className="w-full py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white font-semibold text-xs flex items-center justify-between transition-colors"
          >
            <span>Copiar texto completo do relatório</span>
            {copiado ? (
              <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                <Check className="w-4 h-4" /> Copiado
              </span>
            ) : (
              <Copy className="w-4 h-4 text-[#00BFA6]" />
            )}
          </button>
        </div>

        <p className="text-[11px] text-[#8CA0BD] text-center leading-relaxed">
          No celular, <b className="text-white">Enviar PDF</b> abre o compartilhamento direto do aparelho com o arquivo anexo para WhatsApp ou E-mail.
        </p>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useMemo } from 'react';
import { Mail, Copy, ExternalLink, X, Share2, Send, Check, AlertCircle } from 'lucide-react';
import { Chamada } from '../types/db';
import { useToast } from './ToastProvider';
import {
  buildGmailWebUrl,
  buildMailtoUrl,
  buildOutlookWebUrl,
  buildTelaoShareContent,
  canNativeShare,
  copyToClipboardSafe,
  findInvalidEmail,
  getRecentEmails,
  getSavedEmail,
  removeRecentEmail,
  saveEmailDestination,
} from '../lib/gmailShare';

interface EmailShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  chamada: Chamada;
  turmaNome?: string;
  disciplinaNome?: string;
  periodo?: string;
  currentEmail?: string;
}

export const EmailShareModal: React.FC<EmailShareModalProps> = ({
  isOpen,
  onClose,
  chamada,
  turmaNome = '',
  disciplinaNome = '',
  periodo = '1a',
  currentEmail = '',
}) => {
  const { toast } = useToast();
  const [emailDestino, setEmailDestino] = useState('');
  const [recentes, setRecentes] = useState<string[]>([]);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setEmailDestino(getSavedEmail(currentEmail));
      setRecentes(getRecentEmails(currentEmail));
      setCopiado(false);
    }
  }, [isOpen, currentEmail]);

  const { publicLink, assunto, corpo } = useMemo(
    () =>
      buildTelaoShareContent({
        chamadaId: chamada.id,
        telaoKey: chamada.telao_key,
        periodo,
        titulo: chamada.titulo,
        turmaNome,
        disciplinaNome,
      }),
    [chamada.id, chamada.telao_key, chamada.titulo, disciplinaNome, periodo, turmaNome]
  );

  if (!isOpen) return null;

  const invalidEmail = emailDestino.trim() ? findInvalidEmail(emailDestino) : null;
  const gmailUrl = buildGmailWebUrl(emailDestino, assunto, corpo);
  const outlookUrl = buildOutlookWebUrl(emailDestino, assunto, corpo);
  const mailtoUrl = buildMailtoUrl(emailDestino, assunto, corpo);
  const supportsNativeShare = canNativeShare();

  const salvarAtual = (valor: string) => {
    setEmailDestino(valor);
  };

  const persistirAntesDeEnviar = async () => {
    const atualizados = saveEmailDestination(emailDestino);
    setRecentes(atualizados);
    await copyToClipboardSafe(`${corpo}\n\nLink direto: ${publicLink}`);
  };

  const handleGmailClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (invalidEmail) {
      e.preventDefault();
      toast('warning', 'E-mail inválido', `Verifique o endereço "${invalidEmail}".`);
      return;
    }
    await persistirAntesDeEnviar();
    toast(
      'success',
      'Gmail aberto com rascunho pronto',
      'Confira o destinatário, clique em Enviar no Gmail e o link já foi copiado por garantia.'
    );
    setTimeout(() => onClose(), 150);
  };

  const handleNativeShare = async () => {
    saveEmailDestination(emailDestino);
    try {
      await navigator.share({
        title: assunto,
        text: corpo,
        url: publicLink,
      });
      toast('success', 'Compartilhado', 'Escolha o aplicativo Gmail para enviar o link diretamente.');
      onClose();
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        await handleCopiar();
      }
    }
  };

  const handleSecondarySend = async () => {
    await persistirAntesDeEnviar();
    setTimeout(() => onClose(), 150);
  };

  const handleCopiar = async () => {
    saveEmailDestination(emailDestino);
    const ok = await copyToClipboardSafe(`${corpo}\n\nLink direto: ${publicLink}`);
    if (ok) {
      setCopiado(true);
      toast('success', 'Link Copiado', 'Link e instruções copiados para a área de transferência.');
      setTimeout(() => onClose(), 400);
    } else {
      toast('info', 'Copiar Link', 'Não foi possível copiar automaticamente. Copie o link exibido abaixo.');
    }
  };

  const handleCopiarSomenteLink = async () => {
    const ok = await copyToClipboardSafe(publicLink);
    if (ok) {
      setCopiado(true);
      toast('success', 'Link direto copiado', 'Cole no Gmail ou no navegador do computador da sala.');
      setTimeout(() => setCopiado(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl text-[#E6EDF7] space-y-5 relative">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#00BFA6]/10 text-[#00BFA6] flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Enviar Link pelo Gmail</h2>
              <p className="text-xs text-[#8CA0BD]">Para projetar no computador da sala de aula</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-[#8CA0BD] hover:text-white transition-colors" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                E-mail de Destino (Gmail)
              </label>
              {currentEmail && emailDestino.trim().toLowerCase() !== currentEmail.trim().toLowerCase() && (
                <button
                  type="button"
                  onClick={() => salvarAtual(currentEmail)}
                  className="text-[11px] font-semibold text-[#00BFA6] hover:underline"
                >
                  Usar meu e-mail
                </button>
              )}
            </div>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              value={emailDestino}
              onChange={(e) => salvarAtual(e.target.value)}
              placeholder="ex: sala12@gmail.com (ou vários separados por vírgula)"
              className={`w-full bg-[#0B1730] border rounded-xl px-4 py-3 text-sm text-white placeholder-[#8CA0BD]/50 focus:outline-none ${
                invalidEmail ? 'border-amber-400/70 focus:border-amber-400' : 'border-white/10 focus:border-[#00BFA6]'
              }`}
            />
            {invalidEmail && (
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-amber-300">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Formato de e-mail inválido: {invalidEmail}</span>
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
                        onClick={() => salvarAtual(email)}
                        className="truncate max-w-[180px]"
                        title={`Enviar para ${email}`}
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

          <div className="bg-[#0B1730] border border-white/10 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#8CA0BD]">
              <span className="font-semibold uppercase tracking-wider">Link do Telão</span>
              <button
                type="button"
                onClick={handleCopiarSomenteLink}
                className="inline-flex items-center gap-1 text-[#00BFA6] font-semibold hover:underline"
              >
                {copiado ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiado ? 'Copiado!' : 'Copiar só o link'}</span>
              </button>
            </div>
            <div className="text-[11px] font-mono text-white/80 break-all select-all leading-relaxed">
              {publicLink}
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <a
              href={gmailUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleGmailClick}
              className="w-full py-3.5 px-4 rounded-xl bg-[#00BFA6] text-[#02081a] font-bold text-sm flex items-center justify-between transition-all shadow-lg hover:opacity-95"
            >
              <span className="flex items-center gap-2">
                <Send className="w-4 h-4" />
                <span>Enviar pelo Gmail</span>
              </span>
              <ExternalLink className="w-4 h-4" />
            </a>

            {supportsNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="w-full py-3 px-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 hover:bg-emerald-500/25 text-emerald-300 font-semibold text-xs flex items-center justify-between transition-all"
              >
                <span className="flex items-center gap-2">
                  <Share2 className="w-4 h-4" />
                  <span>Compartilhar direto no App Gmail (Celular)</span>
                </span>
                <ExternalLink className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleCopiar}
              className="w-full py-3 px-4 rounded-xl bg-white/10 border border-white/10 hover:bg-white/15 text-white font-semibold text-xs flex items-center justify-between transition-all"
            >
              <span>Copiar link e instruções</span>
              <Copy className="w-4 h-4 text-[#00BFA6]" />
            </button>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <a
                href={mailtoUrl}
                onClick={handleSecondarySend}
                className="py-2.5 px-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-[#8CA0BD] hover:text-white font-semibold text-[11px] flex items-center justify-center gap-1.5 transition-all"
              >
                <Mail className="w-3.5 h-3.5 text-[#00BFA6]" />
                <span>App de E-mail</span>
              </a>
              <a
                href={outlookUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleSecondarySend}
                className="py-2.5 px-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-[#8CA0BD] hover:text-white font-semibold text-[11px] flex items-center justify-center gap-1.5 transition-all"
              >
                <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
                <span>Outlook Web</span>
              </a>
            </div>
          </div>

          <p className="text-[11px] text-[#8CA0BD] text-center leading-relaxed">
            Ao abrir o Gmail, o destinatário, assunto e link já vão preenchidos — basta tocar em <b className="text-white">Enviar</b>. O link também é copiado automaticamente por segurança.
          </p>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useMemo } from 'react';
import { Mail, Copy, ExternalLink, X, Send, Check, AlertCircle, Loader2, CheckCircle2 } from 'lucide-react';
import { Chamada } from '../types/db';
import { useToast } from './ToastProvider';
import {
  buildGmailWebUrl,
  buildMailtoUrl,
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
  const [directConfigured, setDirectConfigured] = useState(false);
  const [sendingDirect, setSendingDirect] = useState(false);
  const [sentTo, setSentTo] = useState<string[] | null>(null);

  useEffect(() => {
    if (isOpen) {
      setEmailDestino(getSavedEmail(currentEmail));
      setRecentes(getRecentEmails(currentEmail));
      setCopiado(false);
      setSentTo(null);
      checkDirectEmailConfigured().then(setDirectConfigured);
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

  const recipients = parseRecipients(emailDestino);
  const invalidEmail = emailDestino.trim() ? findInvalidEmail(emailDestino) : null;
  const gmailUrl = buildGmailWebUrl(emailDestino, assunto, corpo);
  const mailtoUrl = buildMailtoUrl(emailDestino, assunto, corpo);
  const mobile = isMobileDevice();

  const salvarAtual = (valor: string) => {
    setEmailDestino(valor);
    setSentTo(null);
  };

  const persistirECopiar = () => {
    const atualizados = saveEmailDestination(emailDestino);
    setRecentes(atualizados);
    void copyToClipboardSafe(corpo);
  };

  const handleDirectSend = async () => {
    if (recipients.length === 0) {
      toast('warning', 'Informe o Gmail', 'Digite o e-mail do Gmail de destino antes de enviar.');
      return;
    }
    if (invalidEmail) {
      toast('warning', 'E-mail inválido', `Verifique o endereço "${invalidEmail}".`);
      return;
    }

    setSendingDirect(true);
    setRecentes(saveEmailDestination(emailDestino));
    const result = await sendDirectEmail({
      to: emailDestino,
      subject: assunto,
      text: corpo,
      link: publicLink,
      turmaNome,
      disciplinaNome,
    });
    setSendingDirect(false);

    if (result.success) {
      const lista = result.recipients || recipients;
      setSentTo(lista);
      void copyToClipboardSafe(publicLink);
      toast('success', 'E-mail enviado para o Gmail!', `Entregue para ${lista.join(', ')}.`);
      return;
    }

    if (result.notConfigured) {
      setDirectConfigured(false);
    }
    toast('error', 'Falha no envio direto', result.error || 'Use o botão do Gmail abaixo.');
  };

  const handleGmailWebClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (invalidEmail) {
      e.preventDefault();
      toast('warning', 'E-mail inválido', `Verifique o endereço "${invalidEmail}".`);
      return;
    }
    persistirECopiar();
    toast(
      'success',
      'E-mail aberto e mensagem copiada!',
      'O rascunho abriu com assunto e link prontos para enviar.'
    );
    setTimeout(() => onClose(), 300);
  };

  const handleCopiar = async () => {
    setRecentes(saveEmailDestination(emailDestino));
    const ok = await copyToClipboardSafe(corpo);
    if (ok) {
      setCopiado(true);
      toast('success', 'Link Copiado', 'Link do telão copiado para a área de transferência.');
      setTimeout(() => onClose(), 400);
    } else {
      toast('info', 'Copiar Link', 'Não foi possível copiar automaticamente.');
    }
  };

  const handleCopiarSomenteLink = async () => {
    const ok = await copyToClipboardSafe(publicLink);
    if (ok) {
      setCopiado(true);
      toast('success', 'Link direto copiado', 'Cole no Gmail do computador da sala.');
      setTimeout(() => setCopiado(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl text-[#E6EDF7] space-y-5 relative">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/15 text-red-400 flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Enviar para o Gmail</h2>
              <p className="text-xs text-[#8CA0BD]">Link do Telão para projetar na sala</p>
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
                Gmail de Destino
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
              placeholder="ex: professor@gmail.com"
              className={`w-full bg-[#0B1730] border rounded-xl px-4 py-3 text-sm text-white placeholder-[#8CA0BD]/50 focus:outline-none ${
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

          {sentTo && (
            <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-xl p-3 flex items-start gap-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-emerald-300">Enviado com sucesso para o Gmail!</div>
                <div className="mt-0.5">Destinatário: {sentTo.join(', ')}.</div>
              </div>
            </div>
          )}

          <div className="bg-[#0B1730] border border-white/10 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#8CA0BD]">
              <span className="font-semibold uppercase tracking-wider">Link do Telão</span>
              <button
                type="button"
                onClick={handleCopiarSomenteLink}
                className="inline-flex items-center gap-1 text-[#00BFA6] font-semibold hover:underline"
              >
                {copiado ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiado ? 'Copiado!' : 'Copiar link'}</span>
              </button>
            </div>
            <div className="text-[11px] font-mono text-white/80 break-all select-all leading-relaxed">
              {publicLink}
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            {directConfigured && (
              <button
                type="button"
                onClick={handleDirectSend}
                disabled={sendingDirect}
                className="w-full py-3.5 px-4 rounded-xl bg-[#00BFA6] text-[#02081a] font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-lg hover:opacity-95 disabled:opacity-60"
              >
                {sendingDirect ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{sendingDirect ? 'Enviando...' : 'Enviar para o Gmail (Direto)'}</span>
              </button>
            )}

            <a
              href={mailtoUrl}
              onClick={handleGmailWebClick}
              className="w-full py-3.5 px-4 rounded-xl bg-red-600 text-white font-bold text-sm flex items-center justify-between transition-all shadow-lg hover:bg-red-500"
            >
              <span className="flex items-center gap-2">
                <Mail className="w-4 h-4" />
                <span>Abrir no App de E-mail do Aparelho (Gmail / App)</span>
              </span>
              <ExternalLink className="w-4 h-4" />
            </a>

            <a
              href={gmailUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleGmailWebClick}
              className="w-full py-3 px-4 rounded-xl bg-white/10 border border-white/10 hover:bg-white/15 text-white font-semibold text-xs flex items-center justify-between transition-all"
            >
              <span className="flex items-center gap-2">
                <ExternalLink className="w-4 h-4 text-[#00BFA6]" />
                <span>Abrir no Gmail (Navegador Web)</span>
              </span>
              <ExternalLink className="w-4 h-4" />
            </a>

            <button
              type="button"
              onClick={handleCopiar}
              className="w-full py-3 px-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white font-semibold text-xs flex items-center justify-between transition-all"
            >
              <span>Copiar link e instruções</span>
              <Copy className="w-4 h-4 text-[#00BFA6]" />
            </button>
          </div>

          {!directConfigured && (
            <div className="text-[11px] text-[#8CA0BD] text-center leading-relaxed">
              Ao clicar em <b>Abrir no Gmail</b>, o rascunho com o link do telão abre pronto — basta clicar em <b className="text-white">Enviar</b>.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

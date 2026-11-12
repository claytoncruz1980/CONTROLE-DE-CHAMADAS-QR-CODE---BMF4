import React, { useState, useEffect } from 'react';
import { Mail, Copy, ExternalLink, X } from 'lucide-react';
import { Chamada } from '../types/db';
import { useToast } from './ToastProvider';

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

  useEffect(() => {
    if (isOpen) {
      const saved = localStorage.getItem('bmf4_email_destino');
      setEmailDestino(saved || currentEmail || '');
    }
  }, [isOpen, currentEmail]);

  if (!isOpen) return null;

  const salvarEmail = (val: string) => {
    setEmailDestino(val);
    try {
      localStorage.setItem('bmf4_email_destino', val);
    } catch (e) {}
  };

  const publicLink = `${window.location.origin}/telao/${chamada.id}?k=${chamada.telao_key}&p=${periodo}`;
  const assunto = `Telão BMF4 – ${disciplinaNome || 'Aula'} – ${turmaNome || 'Turma'}`;
  const corpo = `Acesse o link do telão público para registrar presença:\n\n${publicLink}\n\n1) Abra este link no computador da sala.\n2) Aperte F11 para tela cheia.\n3) Alunos escaneiam o QR ou usam o código e a senha.`;

  const handleGmail = () => {
    const url = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(emailDestino)}&su=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
    window.open(url, '_blank');
    onClose();
  };

  const handleOutlook = () => {
    const url = `https://outlook.office.com/mail/deeplink/compose?to=${encodeURIComponent(emailDestino)}&subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
    window.open(url, '_blank');
    onClose();
  };

  const handleMailto = () => {
    const url = `mailto:${encodeURIComponent(emailDestino)}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
    window.location.href = url;
    onClose();
  };

  const handleCopiar = async () => {
    try {
      await navigator.clipboard.writeText(`${corpo}\n\nLink direto: ${publicLink}`);
      toast('success', 'Link Copiado', 'Link e instruções copiados para a área de transferência.');
    } catch {
      toast('info', 'Copiar Link', 'Selecione e copie o link manualmente.');
    }
    onClose();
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
              <h2 className="text-lg font-bold">Enviar Link por E-mail</h2>
              <p className="text-xs text-[#8CA0BD]">Para projetar no computador da sala de aula</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-[#8CA0BD] hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-1.5">
              E-mail de Destino
            </label>
            <input
              type="email"
              value={emailDestino}
              onChange={(e) => salvarEmail(e.target.value)}
              placeholder="professor@uninove.br"
              className="w-full bg-[#0B1730] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-[#8CA0BD]/50 focus:outline-none focus:border-[#00BFA6]"
            />
          </div>

          <div className="bg-amber-500/10 border border-amber-500/30 p-3 rounded-xl text-xs text-amber-300 space-y-1">
            <div className="font-bold">⚠️ Importante:</div>
            <div>"Abrir no Gmail" cria o rascunho com o link. Você deve clicar em <b>Enviar</b> na aba do Gmail que abrir para que o e-mail seja entregue! Se preferir, use <b>Copiar link</b>.</div>
          </div>

          <div className="grid grid-cols-1 gap-2 pt-2">
            <button
              onClick={handleGmail}
              className="w-full py-3 px-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white font-semibold text-xs flex items-center justify-between transition-all"
            >
              <span>Abrir no Gmail (Lembre-se de clicar em Enviar)</span>
              <ExternalLink className="w-4 h-4 text-[#00BFA6]" />
            </button>
            <button
              onClick={handleOutlook}
              className="w-full py-3 px-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white font-semibold text-xs flex items-center justify-between transition-all"
            >
              <span>Abrir no Outlook</span>
              <ExternalLink className="w-4 h-4 text-[#00BFA6]" />
            </button>
            <button
              onClick={handleMailto}
              className="w-full py-3 px-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white font-semibold text-xs flex items-center justify-between transition-all"
            >
              <span>Programa de e-mail do computador</span>
              <ExternalLink className="w-4 h-4 text-[#00BFA6]" />
            </button>
            <button
              onClick={handleCopiar}
              className="w-full py-3 px-4 rounded-xl bg-[#00BFA6] text-[#02081a] font-bold text-xs flex items-center justify-between transition-all shadow-lg hover:opacity-95"
            >
              <span>Copiar link e instruções (Recomendado)</span>
              <Copy className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

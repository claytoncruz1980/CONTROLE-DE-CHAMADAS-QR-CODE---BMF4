import React, { useState } from 'react';
import { Download, Smartphone, Monitor, CheckCircle, Share, MoreVertical } from 'lucide-react';
import { useInstalacao } from '../lib/pwa';

/** Botão pequeno para o cabeçalho: só aparece quando o navegador oferece instalar (Android, Chrome/Edge no PC). */
export const BotaoInstalarCabecalho: React.FC = () => {
  const { instalado, podeInstalar, instalar } = useInstalacao();
  if (instalado || !podeInstalar) return null;
  return (
    <button
      onClick={() => { void instalar(); }}
      className="p-2 rounded-xl bg-[var(--color-primary)]/15 border border-[var(--color-primary)]/40 text-[var(--color-primary)] hover:bg-[var(--color-primary)]/25 transition-colors flex items-center gap-1.5"
      title="Instalar o app neste aparelho"
    >
      <Download className="w-4 h-4" />
      <span className="hidden md:inline text-xs font-semibold">Instalar</span>
    </button>
  );
};

/** Cartão completo (Ajustes): botão de instalar + passo a passo para cada tipo de aparelho. */
export const CartaoInstalarApp: React.FC = () => {
  const { instalado, podeInstalar, ios, instalar } = useInstalacao();
  const [msg, setMsg] = useState<string | null>(null);

  const clicar = async () => {
    const ok = await instalar();
    setMsg(ok ? 'Instalando… procure o ícone BMF4 na tela inicial.' : 'Instalação cancelada. Você pode tentar de novo quando quiser.');
  };

  return (
    <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center">
          <Smartphone className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold">Instalar o app</h2>
          <p className="text-xs text-[#8CA0BD]">Abre em tela cheia, com ícone próprio, como um aplicativo.</p>
        </div>
      </div>

      {instalado ? (
        <div className="flex items-center gap-2 text-emerald-400 text-sm bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-3">
          <CheckCircle className="w-5 h-5 shrink-0" />
          <span>Este aparelho já está usando o app instalado.</span>
        </div>
      ) : podeInstalar ? (
        <button
          onClick={clicar}
          className="w-full sm:w-auto py-3 px-6 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold text-sm shadow-lg flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4" />
          Instalar BMF4 neste aparelho
        </button>
      ) : (
        <div className="text-xs text-[#8CA0BD] bg-[var(--color-bg-header)] border border-white/5 rounded-2xl p-3">
          Se o botão de instalar não apareceu, siga o passo a passo do seu aparelho abaixo.
        </div>
      )}
      {msg && <div className="text-xs text-[var(--color-primary)]">{msg}</div>}

      <div className="grid gap-3 md:grid-cols-3 text-xs text-[#C5D2E6]">
        <div className={`rounded-2xl border p-4 space-y-2 ${ios ? 'border-[var(--color-primary)]/50 bg-[var(--color-primary)]/5' : 'border-white/10 bg-[var(--color-bg-header)]'}`}>
          <div className="font-bold text-white flex items-center gap-2"><Smartphone className="w-4 h-4" /> iPhone / iPad</div>
          <ol className="list-decimal pl-4 space-y-1">
            <li>Abra este endereço no <b>Safari</b>.</li>
            <li>Toque em <Share className="inline w-3.5 h-3.5 -mt-0.5" /> <b>Compartilhar</b>.</li>
            <li>Escolha <b>Adicionar à Tela de Início</b> e toque em <b>Adicionar</b>.</li>
          </ol>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[var(--color-bg-header)] p-4 space-y-2">
          <div className="font-bold text-white flex items-center gap-2"><Smartphone className="w-4 h-4" /> Android</div>
          <ol className="list-decimal pl-4 space-y-1">
            <li>Abra no <b>Chrome</b>.</li>
            <li>Toque no menu <MoreVertical className="inline w-3.5 h-3.5 -mt-0.5" />.</li>
            <li>Escolha <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).</li>
          </ol>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[var(--color-bg-header)] p-4 space-y-2">
          <div className="font-bold text-white flex items-center gap-2"><Monitor className="w-4 h-4" /> Computador</div>
          <ol className="list-decimal pl-4 space-y-1">
            <li>Abra no <b>Chrome</b> ou <b>Edge</b>.</li>
            <li>Clique no ícone de instalar na barra de endereço (à direita).</li>
            <li>Confirme em <b>Instalar</b>.</li>
          </ol>
        </div>
      </div>
      <p className="text-[11px] text-[#8CA0BD]">
        O app precisa de internet para mostrar e gravar os dados. Ele nunca guarda chamadas, alunos ou notas no aparelho, então tudo continua sincronizado na nuvem.
      </p>
    </div>
  );
};

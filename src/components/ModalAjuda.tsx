import React, { useState } from 'react';
import {
  HelpCircle,
  X,
  Smartphone,
  Monitor,
  Apple,
  Chrome,
  Play,
  Tv,
  CheckCircle,
  FileSpreadsheet,
  Lock,
  WifiOff,
  ShieldCheck,
  AlertTriangle,
  FileText,
  Users
} from 'lucide-react';

interface ModalAjudaProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'pwa' | 'chamada' | 'boas_praticas';
}

export const ModalAjuda: React.FC<ModalAjudaProps> = ({
  isOpen,
  onClose,
  initialTab = 'pwa',
}) => {
  const [activeTab, setActiveTab] = useState<'pwa' | 'chamada' | 'boas_praticas'>(initialTab);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[90] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl text-[#E6EDF7] my-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-5 sm:p-6 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)]/15 text-[var(--color-primary)] flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">Guia de Primeiro Acesso & Ajuda</h2>
              <p className="text-xs text-[#8CA0BD]">Instruções práticas para novos docentes • BMF4 Medicina</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#8CA0BD] hover:text-white rounded-lg transition-colors"
            aria-label="Fechar Guia"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="p-3 sm:px-6 bg-[#0B1730] border-b border-white/10 shrink-0">
          <div className="flex gap-1.5 p-1 rounded-2xl bg-white/5 overflow-x-auto">
            <button
              onClick={() => setActiveTab('pwa')}
              className={`flex-1 min-w-[140px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                activeTab === 'pwa'
                  ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] shadow-md'
                  : 'text-[#8CA0BD] hover:text-white hover:bg-white/5'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>1. Instalar App (PWA)</span>
            </button>

            <button
              onClick={() => setActiveTab('chamada')}
              className={`flex-1 min-w-[140px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                activeTab === 'chamada'
                  ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] shadow-md'
                  : 'text-[#8CA0BD] hover:text-white hover:bg-white/5'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>2. Chamada & Telão</span>
            </button>

            <button
              onClick={() => setActiveTab('boas_praticas')}
              className={`flex-1 min-w-[140px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                activeTab === 'boas_praticas'
                  ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] shadow-md'
                  : 'text-[#8CA0BD] hover:text-white hover:bg-white/5'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>3. Boas Práticas & Backup</span>
            </button>
          </div>
        </div>

        {/* Tab Content */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 text-xs sm:text-sm text-[#8CA0BD] leading-relaxed space-y-4">
          
          {/* ABA 1: Como Instalar no Celular e PC (PWA) */}
          {activeTab === 'pwa' && (
            <div className="space-y-4">
              <div className="bg-[#0B1730] border border-white/10 rounded-2xl p-4">
                <div className="flex items-center gap-2.5 text-white font-bold text-sm mb-1.5">
                  <Smartphone className="w-4 h-4 text-[var(--color-primary)]" />
                  <span>Aplicativo Web Progressivo (PWA)</span>
                </div>
                <p className="text-xs text-[#8CA0BD]">
                  O BMF4 Neuro pode ser instalado diretamente no seu celular ou computador sem precisar de loja de aplicativos. Ele funciona em tela cheia, abre rápido e economiza bateria.
                </p>
              </div>

              {/* Android */}
              <div className="bg-[#0B1730] border border-white/10 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-white text-xs sm:text-sm">
                  <Chrome className="w-4 h-4 text-emerald-400" />
                  <span>Android (Google Chrome)</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#8CA0BD]">
                  <li>Abra o link do sistema no <b>Google Chrome</b> do celular.</li>
                  <li>Toque no menu de três pontinhos (<b className="text-white">⋮</b>) no canto superior direito.</li>
                  <li>Selecione <b className="text-white">"Adicionar à tela inicial"</b> ou <b className="text-white">"Instalar aplicativo"</b>.</li>
                  <li>Confirme o nome e toque em <b className="text-white">Instalar</b>. O ícone aparecerá junto aos seus outros apps.</li>
                </ol>
              </div>

              {/* iPhone / iPad */}
              <div className="bg-[#0B1730] border border-white/10 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-white text-xs sm:text-sm">
                  <Apple className="w-4 h-4 text-sky-400" />
                  <span>iPhone & iPad (Apple Safari)</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#8CA0BD]">
                  <li>Abra o link do sistema no navegador <b>Safari</b>.</li>
                  <li>Toque no botão de <b className="text-white">Compartilhar</b> (ícone de quadrado com seta para cima ⎋ na barra inferior).</li>
                  <li>Role a lista de opções para baixo e toque em <b className="text-white">"Adicionar à Tela de Início"</b> (+).</li>
                  <li>Toque em <b className="text-white">Adicionar</b> no canto superior direito.</li>
                </ol>
              </div>

              {/* Computador / Notebook */}
              <div className="bg-[#0B1730] border border-white/10 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-white text-xs sm:text-sm">
                  <Monitor className="w-4 h-4 text-indigo-400" />
                  <span>Computador / Notebook (Chrome ou Edge)</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#8CA0BD]">
                  <li>Abra o sistema no <b>Google Chrome</b> ou <b>Microsoft Edge</b>.</li>
                  <li>Clique no ícone de instalação (computador com seta para baixo ou botão de instalar) na barra de endereços, ao lado da estrela de favoritos.</li>
                  <li>Ou clique no menu do navegador (<b className="text-white">⋮</b>) → <b className="text-white">"Instalar BMF4 Neuro"</b>.</li>
                  <li>O aplicativo será aberto em uma janela própria, livre das abas e barra do navegador.</li>
                </ol>
              </div>
            </div>
          )}

          {/* ABA 2: Como Abrir e Gerenciar uma Chamada */}
          {activeTab === 'chamada' && (
            <div className="space-y-4">
              <div className="bg-[#0B1730] border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2 font-bold text-white text-xs sm:text-sm">
                  <Play className="w-4 h-4 text-[var(--color-primary)]" />
                  <span>Passo a Passo da Chamada</span>
                </div>
                
                <div className="space-y-3 text-xs">
                  <div className="border-l-2 border-[var(--color-primary)] pl-3 space-y-0.5">
                    <b className="text-white block">1. Selecione a Turma</b>
                    <span>No cabeçalho do painel, escolha a turma que terá aula. Todas as chamadas, listas de alunos e notas se adaptam à turma selecionada.</span>
                  </div>

                  <div className="border-l-2 border-[var(--color-primary)] pl-3 space-y-0.5">
                    <b className="text-white block">2. Iniciar a Aula</b>
                    <span>Clique em <b className="text-[var(--color-primary)]">"Abrir aula"</b> no topo ou na aba Chamada. Defina se a aula é Teórica ou Prática, o laboratório/tema e se o formato é 1ª/2ª Aula ou Integral.</span>
                  </div>

                  <div className="border-l-2 border-[var(--color-primary)] pl-3 space-y-0.5">
                    <b className="text-white block">3. Projetar no Telão (QR Code Dinâmico)</b>
                    <span>Acesse a aba <b>Telão/QR</b> ou abra o link público em outra tela. O QR Code e a senha de 6 dígitos mudam a cada 60 segundos automaticamente. Alunos escaneiam o QR ou entram com RA + código da aula.</span>
                  </div>

                  <div className="border-l-2 border-[var(--color-primary)] pl-3 space-y-0.5">
                    <b className="text-white block">4. Contador ao Vivo & Avisos de Presença</b>
                    <span>O telão exibe o contador com porcentagem em tempo real e avisa no topo quando cada aluno confirma a presença.</span>
                  </div>

                  <div className="border-l-2 border-[var(--color-primary)] pl-3 space-y-0.5">
                    <b className="text-white block">5. Pausar ou Encerrar</b>
                    <span>Durante o intervalo, você pode pausar a chamada pelo botão "Pausar". Ao finalizar a aula, clique em "Encerrar". Alunos ausentes recebem falta automaticamente, a menos que tenham atestado homologado.</span>
                  </div>

                  <div className="border-l-2 border-[var(--color-primary)] pl-3 space-y-0.5">
                    <b className="text-white block">6. Modo Offline em Caso de Queda de Sinal</b>
                    <span>Se a internet da sala oscilar enquanto você faz marcações manuais, o app salva tudo na fila local do seu dispositivo e sincroniza automaticamente assim que a conexão retornar.</span>
                  </div>
                </div>
              </div>

              {/* Dica sobre atestados */}
              <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-2xl p-4 flex items-start gap-3">
                <FileText className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <b className="text-emerald-300 block mb-0.5">Homologação de Atestados Médicos</b>
                  <span>Na aba <b>Docentes → Atestados</b>, envie o anexo (PDF ou foto até 5MB). Ao aprovar um atestado, as faltas do aluno nas aulas daquele período viram "justificada" automaticamente.</span>
                </div>
              </div>
            </div>
          )}

          {/* ABA 3: Boas Práticas e Backup */}
          {activeTab === 'boas_praticas' && (
            <div className="space-y-4">
              {/* Segurança do PIN */}
              <div className="bg-[#0B1730] border border-white/10 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 font-bold text-white text-xs sm:text-sm">
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span>Segurança do PIN e Acesso Docente</span>
                </div>
                <p className="text-xs text-[#8CA0BD]">
                  Seu PIN de 6 dígitos é pessoal e intransferível. O sistema possui proteção contra força bruta: 5 tentativas erradas bloqueiam temporariamente o login por 15 minutos para proteger os dados acadêmicos.
                </p>
              </div>

              {/* Trabalho em Equipe */}
              <div className="bg-[#0B1730] border border-white/10 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 font-bold text-white text-xs sm:text-sm">
                  <Users className="w-4 h-4 text-[var(--color-primary)]" />
                  <span>Trabalho em Equipe Docente</span>
                </div>
                <p className="text-xs text-[#8CA0BD]">
                  Todos os professores cadastrados e ativos compartilham o acesso às turmas, chamadas, atestados e avaliações. Isso permite substituições rápidas e acompanhamento conjunto da disciplina.
                </p>
              </div>

              {/* Alertas Acadêmicos */}
              <div className="bg-[#0B1730] border border-white/10 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 font-bold text-white text-xs sm:text-sm">
                  <AlertTriangle className="w-4 h-4 text-red-400" />
                  <span>Acompanhamento de Alunos em Risco (&lt; 75%)</span>
                </div>
                <p className="text-xs text-[#8CA0BD]">
                  Na lista de alunos e na aba de relatórios, utilize o filtro rápido <b>"Frequência &lt; 75%"</b> para identificar estudantes em risco de reprovação e gerar o <b>Relatório Individual em PDF</b> para orientação prévia.
                </p>
              </div>

              {/* Backup Mensal */}
              <div className="bg-[#0B1730] border border-emerald-500/20 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 font-bold text-white text-xs sm:text-sm">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  <span>Rotina Mensal de Backup em Excel (Administrador)</span>
                </div>
                <p className="text-xs text-[#8CA0BD]">
                  O Administrador Geral pode acessar a aba <b className="text-white">Ajustes</b> e clicar em <b className="text-emerald-400">"Exportar Dados do Sistema"</b> para baixar todas as tabelas em um único arquivo Excel (.xlsx) contendo Alunos, Turmas, Chamadas, Presenças, Notas, Atestados e o Log de Auditoria.
                </p>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-white/10 bg-[#0B1730] rounded-b-3xl shrink-0 flex items-center justify-between gap-3">
          <span className="text-[11px] text-[#8CA0BD]">
            BMF4 Neuro • Medicina Uninove
          </span>
          <button
            onClick={onClose}
            className="py-2.5 px-5 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs hover:opacity-95 transition-opacity shadow-md"
          >
            Entendido, Fechar Guia
          </button>
        </div>
      </div>
    </div>
  );
};

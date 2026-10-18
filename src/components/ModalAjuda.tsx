import React from 'react';
import { HelpCircle, X, CheckSquare, Tv, FileText, Users, Shield } from 'lucide-react';

interface ModalAjudaProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ModalAjuda: React.FC<ModalAjudaProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl text-[#E6EDF7]">
        <div className="flex items-center justify-between p-6 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#00BFA6]/10 text-[#00BFA6] flex items-center justify-center">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Guia Rápido • BMF4 Medicina</h2>
              <p className="text-xs text-[#8CA0BD]">Manual de operação do sistema</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-[#8CA0BD] hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto flex-1 text-xs sm:text-sm text-[#8CA0BD] leading-relaxed">
          <div className="space-y-2">
            <div className="font-bold text-white flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-[#00BFA6]" />
              1. Chamada e QR Code Dinâmico
            </div>
            <p>
              Abra uma aula teórica ou prática pelo botão <code className="text-[#00BFA6]">Configurar & Abrir Nova Aula</code>. O sistema gera um QR Code rotativo anti-fraude. Os alunos escaneiam com a câmera do celular e registram a presença informando o RA.
            </p>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-white flex items-center gap-2">
              <Tv className="w-4 h-4 text-[#00BFA6]" />
              2. Modo Telão (Projetor na Sala)
            </div>
            <p>
              Projete a aba <b>Telão/QR</b> ou abra o link público em outra tela/TV. O QR Code atualiza automaticamente a cada intervalo configurado, impedindo que fotos sejam compartilhadas remotamente.
            </p>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#00BFA6]" />
              3. Notas e Avaliações Práticas
            </div>
            <p>
              Cadastre atividades em Ajustes ou na aba Notas. Insira as notas diretamente na tabela inline; o salvamento é automático por aluno.
            </p>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#00BFA6]" />
              4. Gestão de Alunos e Atestados
            </div>
            <p>
              Importe listas de alunos em massa (Word, PDF, Excel/CSV ou colar texto). Atestados aprovados abonam automaticamente as faltas correspondentes, recalculando a frequência.
            </p>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#00BFA6]" />
              5. Confiabilidade de Dados (Supabase)
            </div>
            <p>
              Todas as operações são gravadas em tempo real na nuvem do Supabase. O indicador verde no topo garante que os dados estão sincronizados entre todos os aparelhos.
            </p>
          </div>
        </div>

        <div className="p-6 border-t border-white/10 bg-[#0B1730] rounded-b-3xl shrink-0 text-center">
          <button
            onClick={onClose}
            className="py-3 px-6 rounded-xl bg-[#00BFA6] text-[#050B1E] font-bold text-sm hover:opacity-95 transition-opacity"
          >
            Entendido, Fechar Guia
          </button>
        </div>
      </div>
    </div>
  );
};

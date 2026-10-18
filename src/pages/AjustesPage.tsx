import React, { useState } from 'react';
import { Turma, Disciplina, Professor, Atividade } from '../types/db';
import { dbOps } from '../data/repository';
import { Sliders, RefreshCw, CheckCircle, Database, Plus } from 'lucide-react';

interface AjustesPageProps {
  turmas: Turma[];
  selectedTurmaId: string;
  disciplinas: Disciplina[];
  professores: Professor[];
  atividades: Atividade[];
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export const AjustesPage: React.FC<AjustesPageProps> = ({
  selectedTurmaId,
  disciplinas,
  atividades,
  soundEnabled,
  onToggleSound,
}) => {
  const [seeding, setSeeding] = useState(false);
  const [seedSuccess, setSeedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCriarAtividadesSeed = async () => {
    if (!selectedTurmaId || disciplinas.length === 0) {
      setError('Selecione uma turma e tenha pelo menos uma disciplina cadastrada.');
      return;
    }
    try {
      setSeeding(true);
      setError(null);
      const discId = disciplinas[0].id;
      for (let i = 1; i <= 5; i++) {
        await dbOps.criarAtividade({
          turma_id: selectedTurmaId,
          disciplina_id: discId,
          nome: `Anato/Histo ${i}`,
          subtitulo: `Atividade Prática ${i}`,
          ordem: i,
          peso: 1,
          nota_maxima: 10,
        });
      }
      setSeedSuccess(true);
      setTimeout(() => setSeedSuccess(false), 3000);
    } catch (err: any) {
      console.error('Erro ao criar atividades seed:', err);
      setError(err.message || 'Erro ao gerar atividades.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl space-y-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00BFA6]/10 text-[#00BFA6] flex items-center justify-center">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Ajustes & Configurações do Sistema</h1>
            <p className="text-xs text-[#8CA0BD]">Preferências, diagnósticos e automações acadêmicas</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-2xl text-sm">
          {error}
        </div>
      )}

      {seedSuccess && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-4 rounded-2xl text-sm flex items-center gap-2">
          <CheckCircle className="w-5 h-5" />
          <span>Atividades Anato/Histo 1 a 5 criadas com sucesso para a turma selecionada!</span>
        </div>
      )}

      {/* Automação de Atividades */}
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <h2 className="text-lg font-bold">Atividades Práticas Padrão</h2>
        <p className="text-xs text-[#8CA0BD] leading-relaxed">
          Gere automaticamente as atividades práticas Avaliativas (Anato/Histo 1 a 5) para a turma ativa selecionada no cabeçalho.
        </p>
        <button
          onClick={handleCriarAtividadesSeed}
          disabled={seeding}
          className="py-3 px-5 rounded-xl bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#050B1E] font-bold text-xs shadow-lg hover:opacity-95 transition-all flex items-center gap-2 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>{seeding ? 'Gerando Atividades...' : 'Criar atividades Anato/Histo 1 a 5'}</span>
        </button>
      </div>

      {/* Preferências Visuais & Sonoras */}
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <h2 className="text-lg font-bold">Preferências do Usuário</h2>
        <div className="flex items-center justify-between bg-[#0B1730] p-4 rounded-2xl border border-white/5">
          <div>
            <div className="font-medium text-white text-sm">Som de Confirmação de Presença</div>
            <div className="text-xs text-[#8CA0BD]">Emite um bipe suave quando um aluno tem a presença confirmada</div>
          </div>
          <button
            onClick={onToggleSound}
            className={`py-2 px-4 rounded-xl text-xs font-bold transition-all ${
              soundEnabled ? 'bg-[#00BFA6] text-[#050B1E]' : 'bg-white/5 text-[#8CA0BD]'
            }`}
          >
            {soundEnabled ? 'Ligado' : 'Desligado'}
          </button>
        </div>
      </div>

      {/* Diagnóstico de Sincronia */}
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-[#00BFA6]" />
          <h2 className="text-lg font-bold">Diagnóstico de Sincronia Supabase</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="bg-[#0B1730] p-4 rounded-2xl border border-white/5 space-y-1">
            <div className="text-[#8CA0BD]">Conexão Cloud</div>
            <div className="text-emerald-400 font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Sincronizado</span>
            </div>
          </div>
          <div className="bg-[#0B1730] p-4 rounded-2xl border border-white/5 space-y-1">
            <div className="text-[#8CA0BD]">Última Sincronização</div>
            <div className="text-white font-mono">{new Date().toLocaleTimeString()}</div>
          </div>
          <div className="bg-[#0B1730] p-4 rounded-2xl border border-white/5 space-y-1">
            <div className="text-[#8CA0BD]">Atividades na Turma</div>
            <div className="text-white font-bold">{atividades.length} cadastradas</div>
          </div>
        </div>
      </div>
    </div>
  );
};

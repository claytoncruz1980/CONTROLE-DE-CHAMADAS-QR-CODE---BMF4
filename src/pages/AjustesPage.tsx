import React, { useState, useEffect } from 'react';
import { Turma, Disciplina, Professor, Atividade, Aluno, Chamada, Presenca, Nota, Atestado } from '../types/db';
import { dbOps } from '../data/repository';
import { Sliders, Database, CheckCircle, Plus, Trash2, Shield } from 'lucide-react';

interface AjustesPageProps {
  turmas: Turma[];
  selectedTurmaId: string;
  disciplinas: Disciplina[];
  professores: Professor[];
  atividades: Atividade[];
  alunos: Aluno[];
  chamadas: Chamada[];
  presencas: Presenca[];
  notas: Nota[];
  atestados: Atestado[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  currentProfessor: Professor | null;
}

export const AjustesPage: React.FC<AjustesPageProps> = ({
  turmas,
  selectedTurmaId,
  disciplinas,
  professores,
  atividades,
  alunos,
  chamadas,
  presencas,
  notas,
  atestados,
  soundEnabled,
  onToggleSound,
  currentProfessor,
}) => {
  const [selectedDiscId, setSelectedDiscId] = useState(disciplinas[0]?.id || '');
  const [seeding, setSeeding] = useState(false);
  const [seedSuccess, setSeedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [lastLoadTime, setLastLoadTime] = useState(new Date().toLocaleTimeString('pt-BR'));

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setLastLoadTime(new Date().toLocaleTimeString('pt-BR'));
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const isAdmin = currentProfessor?.papel === 'admin';

  const handleCriarAtividadesSeed = async () => {
    if (!isAdmin) {
      setError('Apenas administradores podem gerar atividades em lote.');
      return;
    }
    if (!selectedTurmaId || !selectedDiscId) {
      setError('Selecione uma turma e uma disciplina.');
      return;
    }
    try {
      setSeeding(true);
      setError(null);
      const existingNames = new Set(atividades.filter(a => a.turma_id === selectedTurmaId && a.disciplina_id === selectedDiscId).map(a => a.nome));

      for (let i = 1; i <= 5; i++) {
        const nomeAtiv = `Anato/Histo ${i}`;
        if (!existingNames.has(nomeAtiv)) {
          await dbOps.criarAtividade({
            turma_id: selectedTurmaId,
            disciplina_id: selectedDiscId,
            nome: nomeAtiv,
            subtitulo: `Atividade Prática ${i}`,
            ordem: i,
            peso: 1,
            nota_maxima: 10,
          });
        }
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

  const handleExcluirTurma = async (turmaId: string) => {
    if (!window.confirm('Excluir esta turma removerá permanentemente todos os seus dados e vínculos associados.')) return;
    try {
      setError(null);
      await dbOps.excluirTurma(turmaId);
    } catch (err: any) {
      console.error('Erro ao excluir turma:', err);
      setError(err.message || 'Erro ao excluir turma.');
    }
  };

  return (
    <div className="space-y-6 pb-24">
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Ajustes & Configurações do Sistema</h1>
            <p className="text-xs text-[#8CA0BD]">Preferências, diagnósticos em tempo real e gerenciamento acadêmico</p>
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
          <span>Atividades Anato/Histo 1 a 5 geradas com sucesso!</span>
        </div>
      )}

      {/* Gerenciamento de Turmas */}
      {isAdmin && (
        <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <h2 className="text-lg font-bold">Gerenciamento de Turmas</h2>
          <div className="space-y-2">
            {turmas.map(t => (
              <div key={t.id} className="flex items-center justify-between bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5">
                <span className="text-sm font-medium text-white">{t.nome} ({t.semestre})</span>
                <button
                  onClick={() => handleExcluirTurma(t.id)}
                  className="px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/25 text-xs font-medium flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Excluir</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Automação de Atividades */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <h2 className="text-lg font-bold">Atividades Práticas Padrão</h2>
        <p className="text-xs text-[#8CA0BD] leading-relaxed">
          Gere automaticamente as atividades práticas Avaliativas (Anato/Histo 1 a 5) para a disciplina e turma selecionada.
        </p>
        <div className="flex flex-col sm:flex-row items-center gap-3 max-w-md">
          <select
            value={selectedDiscId}
            onChange={(e) => setSelectedDiscId(e.target.value)}
            className="w-full bg-[var(--color-bg-header)] border border-white/10 text-white text-xs font-medium rounded-xl px-3 py-3 focus:outline-none focus:border-[var(--color-primary)]"
          >
            {disciplinas.map(d => (
              <option key={d.id} value={d.id}>{d.nome}</option>
            ))}
          </select>
          <button
            onClick={handleCriarAtividadesSeed}
            disabled={seeding || !isAdmin}
            className="w-full sm:w-auto py-3 px-5 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold text-xs shadow-lg hover:opacity-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{seeding ? 'Gerando...' : 'Criar Anato/Histo 1 a 5'}</span>
          </button>
        </div>
      </div>

      {/* Preferências Visuais & Sonoras */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <h2 className="text-lg font-bold">Preferências do Usuário</h2>
        <div className="flex items-center justify-between bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5">
          <div>
            <div className="font-medium text-white text-sm">Som de Confirmação de Presença</div>
            <div className="text-xs text-[#8CA0BD]">Emite um bipe suave quando um aluno tem a presença confirmada</div>
          </div>
          <button
            onClick={onToggleSound}
            className={`py-2 px-4 rounded-xl text-xs font-bold transition-all ${
              soundEnabled ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)]' : 'bg-white/5 text-[#8CA0BD]'
            }`}
          >
            {soundEnabled ? 'Ligado' : 'Desligado'}
          </button>
        </div>
      </div>

      {/* Diagnóstico em Tempo Real */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-[var(--color-primary)]" />
          <h2 className="text-lg font-bold">Diagnóstico em Tempo Real (Supabase)</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5 space-y-1">
            <div className="text-[#8CA0BD]">Conexão Cloud</div>
            <div className={`font-bold flex items-center gap-1.5 ${isOnline ? 'text-emerald-400' : 'text-red-400'}`}>
              <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`} />
              <span>{isOnline ? 'Sincronizado (Realtime)' : 'Desconectado'}</span>
            </div>
          </div>
          <div className="bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5 space-y-1">
            <div className="text-[#8CA0BD]">Última Carga Bem-Sucedida</div>
            <div className="text-white font-mono">{lastLoadTime}</div>
          </div>
          <div className="bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5 space-y-1">
            <div className="text-[#8CA0BD]">Versão do Aplicativo</div>
            <div className="text-white font-mono font-bold">v2.0.0 (BMF4 Medicina)</div>
          </div>
          <div className="bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5 space-y-1">
            <div className="text-[#8CA0BD]">Registros Carregados</div>
            <div className="text-white font-bold">
              {turmas.length} turmas, {alunos.length} alunos, {chamadas.length} chamadas, {presencas.length} presenças
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

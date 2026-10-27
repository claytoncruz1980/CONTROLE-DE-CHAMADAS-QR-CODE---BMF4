import React, { useState, useEffect } from 'react';
import { Turma, Disciplina, Professor, Atividade } from '../types/db';
import { dbOps } from '../data/repository';
import { CartaoInstalarApp } from '../components/InstalarApp';
import { Sliders, RefreshCw, CheckCircle, Database, Plus, AlertCircle, Image as ImageIcon } from 'lucide-react';
import { FUNDOS_ROTATIVOS, alternarProximoFundo, selecionarFundoPorIndex, alternarRotacaoFundo } from '../components/FundoSorteado';

interface AjustesPageProps {
  turmas: Turma[];
  selectedTurmaId: string;
  disciplinas: Disciplina[];
  professores: Professor[];
  atividades: Atividade[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  currentProfessor: Professor | null;
}

export const AjustesPage: React.FC<AjustesPageProps> = ({
  selectedTurmaId,
  disciplinas,
  atividades,
  soundEnabled,
  onToggleSound,
  currentProfessor,
}) => {
  const [selectedDiscId, setSelectedDiscId] = useState(disciplinas[0]?.id || '');
  const [seeding, setSeeding] = useState(false);
  const [seedSuccess, setSeedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // Fundo Rotativo State
  const [rotacaoAtiva, setRotacaoAtiva] = useState(() => {
    try {
      return localStorage.getItem('bmf4_fundo_rotativo_ativo') !== 'false';
    } catch {
      return true;
    }
  });

  const [fAtualIdx, setFAtualIdx] = useState(() => {
    try {
      const s = localStorage.getItem('bmf4_fundo_index');
      return s ? parseInt(s, 10) : 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    const handleSet = (e: any) => {
      if (typeof e.detail === 'number') setFAtualIdx(e.detail);
    };
    window.addEventListener('bmf4:set-fundo', handleSet);
    return () => window.removeEventListener('bmf4:set-fundo', handleSet);
  }, []);

  const handleAlternarRotacao = () => {
    alternarRotacaoFundo();
    setRotacaoAtiva(prev => !prev);
  };

  const handleProximoFundo = () => {
    alternarProximoFundo();
    setFAtualIdx(prev => (prev + 1) % FUNDOS_ROTATIVOS.length);
  };

  const handleEscolherFundo = (idx: number) => {
    selecionarFundoPorIndex(idx);
    setFAtualIdx(idx);
  };

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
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

  return (
    <div className="space-y-6 pb-20">
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center">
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
          <span>Atividades Anato/Histo 1 a 5 geradas com sucesso!</span>
        </div>
      )}

      <CartaoInstalarApp />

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
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-5">
        <h2 className="text-lg font-bold">Preferências Visuais & Sonoras</h2>

        {/* Som de Presença */}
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

        {/* Fundo Rotativo do App */}
        <div className="bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="font-medium text-white text-sm flex items-center gap-2">
                <span>Fundo Rotativo do Aplicativo</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                  {rotacaoAtiva ? 'Rotação Ativa' : 'Fixo'}
                </span>
              </div>
              <div className="text-xs text-[#8CA0BD]">
                Alterna automaticamente entre papéis de parede temáticos de Medicina e Neurociência a cada 25 segundos
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleAlternarRotacao}
                className={`py-2 px-3.5 rounded-xl text-xs font-bold transition-all border ${
                  rotacaoAtiva
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : 'bg-white/5 text-[#8CA0BD] border-white/10'
                }`}
              >
                {rotacaoAtiva ? 'Pausar Rotação' : 'Ativar Rotação'}
              </button>

              <button
                onClick={handleProximoFundo}
                className="py-2 px-3.5 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold text-xs shadow-md hover:opacity-95 transition-all flex items-center gap-1.5"
                title="Avançar para o próximo papel de parede agora"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Próximo Fundo</span>
              </button>
            </div>
          </div>

          {/* Galeria de Miniaturas para Escolha Direta */}
          <div className="space-y-2 pt-1">
            <div className="text-[11px] font-semibold text-[#8CA0BD] uppercase tracking-wider">
              Escolher Fundo Imediatamente ({FUNDOS_ROTATIVOS.length} opções):
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
              {FUNDOS_ROTATIVOS.map((f, idx) => {
                const isSelected = fAtualIdx === idx;
                return (
                  <button
                    key={f.id}
                    onClick={() => handleEscolherFundo(idx)}
                    className={`relative rounded-xl overflow-hidden aspect-video border transition-all group ${
                      isSelected
                        ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/40 scale-102'
                        : 'border-white/10 opacity-70 hover:opacity-100 hover:border-white/30'
                    }`}
                    title={f.nome}
                  >
                    <img
                      src={f.path}
                      alt={f.nome}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/30 group-hover:bg-black/10 transition-colors" />
                    <div className="absolute bottom-1 left-1 right-1 text-[9px] font-bold text-white bg-black/60 rounded px-1 py-0.5 truncate text-center">
                      #{idx + 1}
                    </div>
                    {isSelected && (
                      <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[var(--color-primary)] text-[var(--color-bg-app)] flex items-center justify-center shadow">
                        <CheckCircle className="w-3 h-3" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Diagnóstico de Sincronia */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-[var(--color-primary)]" />
          <h2 className="text-lg font-bold">Diagnóstico de Sincronia Supabase</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5 space-y-1">
            <div className="text-[#8CA0BD]">Conexão Cloud</div>
            <div className={`font-bold flex items-center gap-1.5 ${isOnline ? 'text-emerald-400' : 'text-red-400'}`}>
              <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`} />
              <span>{isOnline ? 'Sincronizado' : 'Sem conexão de rede'}</span>
            </div>
          </div>
          <div className="bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5 space-y-1">
            <div className="text-[#8CA0BD]">Última Sincronização</div>
            <div className="text-white font-mono">{new Date().toLocaleTimeString('pt-BR')}</div>
          </div>
          <div className="bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5 space-y-1">
            <div className="text-[#8CA0BD]">Atividades na Turma</div>
            <div className="text-white font-bold">{atividades.length} cadastradas</div>
          </div>
        </div>
      </div>
    </div>
  );
};

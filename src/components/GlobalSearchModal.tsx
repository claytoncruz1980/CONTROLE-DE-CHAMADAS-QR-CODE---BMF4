import React, { useState, useMemo } from 'react';
import { Search, X, Users, GraduationCap, Shield, ChevronRight, User } from 'lucide-react';
import { Aluno, Turma, Professor } from '../types/db';
import { TabType } from './BottomNav';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  alunos: Aluno[];
  turmas: Turma[];
  professores: Professor[];
  turmaAlunos: { turma_id: string; aluno_id: string }[];
  onSelectTurma: (turmaId: string) => void;
  onSelectTab: (tab: TabType) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  alunos,
  turmas,
  professores,
  turmaAlunos,
  onSelectTurma,
  onSelectTab,
}) => {
  const [query, setQuery] = useState('');

  const turmasMap = useMemo(() => new Map(turmas.map(t => [t.id, t])), [turmas]);
  const alunoTurmasMap = useMemo(() => {
    const map = new Map<string, string[]>();
    turmaAlunos.forEach(ta => {
      const list = map.get(ta.aluno_id) || [];
      const turma = turmasMap.get(ta.turma_id);
      if (turma) list.push(turma.nome);
      map.set(ta.aluno_id, list);
    });
    return map;
  }, [turmaAlunos, turmasMap]);

  const resultados = useMemo(() => {
    if (!query.trim() || query.trim().length < 2) {
      return { turmas: [], alunos: [], professores: [] };
    }
    const q = query.toLowerCase().trim();

    const matchedTurmas = turmas.filter(
      t => t.nome.toLowerCase().includes(q) || t.semestre.toLowerCase().includes(q)
    ).slice(0, 5);

    const matchedAlunos = alunos.filter(
      a => a.nome.toLowerCase().includes(q) || a.ra.toLowerCase().includes(q) || (a.email && a.email.toLowerCase().includes(q))
    ).slice(0, 8);

    const matchedProfessores = professores.filter(
      p => p.nome.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)
    ).slice(0, 5);

    return {
      turmas: matchedTurmas,
      alunos: matchedAlunos,
      professores: matchedProfessores,
    };
  }, [query, turmas, alunos, professores]);

  if (!isOpen) return null;

  const totalResultados = resultados.turmas.length + resultados.alunos.length + resultados.professores.length;

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-start justify-center p-4 pt-16 sm:pt-24">
      <div className="bg-[var(--color-surface)] border border-white/15 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[80vh] text-[#E6EDF7] animate-in fade-in zoom-in-95">
        
        {/* Search Input Bar */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center gap-3 bg-[var(--color-bg-header)]">
          <Search className="w-5 h-5 text-[var(--color-primary)] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Digite o nome do aluno, RA, turma ou professor..."
            className="w-full bg-transparent text-white text-sm sm:text-base font-medium placeholder-[#8CA0BD] focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1.5 rounded-lg text-[#8CA0BD] hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-[#8CA0BD] hover:text-white"
          >
            ESC
          </button>
        </div>

        {/* Results Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-6">
          {!query.trim() || query.trim().length < 2 ? (
            <div className="text-center py-12 text-xs text-[#8CA0BD]">
              Digite pelo menos 2 caracteres para pesquisar em tempo real em turmas, alunos e professores.
            </div>
          ) : totalResultados === 0 ? (
            <div className="text-center py-12 text-xs text-[#8CA0BD]">
              Nenhum resultado encontrado para "<strong className="text-white">{query}</strong>".
            </div>
          ) : (
            <>
              {/* Turmas */}
              {resultados.turmas.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-[#8CA0BD] uppercase tracking-wider px-2">Turmas ({resultados.turmas.length})</div>
                  <div className="space-y-1.5">
                    {resultados.turmas.map(t => (
                      <div
                        key={t.id}
                        onClick={() => {
                          onSelectTurma(t.id);
                          onSelectTab('visao_geral');
                          onClose();
                        }}
                        className="flex items-center justify-between p-3 rounded-2xl bg-[var(--color-bg-header)] border border-white/5 hover:border-[var(--color-primary)] cursor-pointer transition-all group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-[var(--color-primary)]/15 text-[var(--color-primary)] flex items-center justify-center font-bold">
                            <Users className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-bold text-white text-xs group-hover:text-[var(--color-primary)] transition-colors">{t.nome}</div>
                            <div className="text-[11px] text-[#8CA0BD]">Semestre: {t.semestre}</div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#8CA0BD] group-hover:text-[var(--color-primary)] transition-colors" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Alunos */}
              {resultados.alunos.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-[#8CA0BD] uppercase tracking-wider px-2">Alunos ({resultados.alunos.length})</div>
                  <div className="space-y-1.5">
                    {resultados.alunos.map(aluno => {
                      const turmasAluno = alunoTurmasMap.get(aluno.id) || [];
                      return (
                        <div
                          key={aluno.id}
                          onClick={() => {
                            if (turmaAlunos.find(ta => ta.aluno_id === aluno.id)) {
                              const ta = turmaAlunos.find(ta => ta.aluno_id === aluno.id);
                              if (ta) onSelectTurma(ta.turma_id);
                            }
                            onSelectTab('chamada');
                            onClose();
                          }}
                          className="flex items-center justify-between p-3 rounded-2xl bg-[var(--color-bg-header)] border border-white/5 hover:border-[var(--color-primary)] cursor-pointer transition-all group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                              <GraduationCap className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-white text-xs truncate group-hover:text-[var(--color-primary)] transition-colors">
                                {aluno.nome} <span className="font-mono text-[var(--color-primary)]">({aluno.ra})</span>
                              </div>
                              <div className="text-[11px] text-[#8CA0BD] truncate">
                                {turmasAluno.length > 0 ? `Turma(s): ${turmasAluno.join(', ')}` : 'Sem turma vinculada'}
                              </div>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[#8CA0BD] group-hover:text-[var(--color-primary)] transition-colors shrink-0 ml-2" />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Professores */}
              {resultados.professores.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-[#8CA0BD] uppercase tracking-wider px-2">Professores ({resultados.professores.length})</div>
                  <div className="space-y-1.5">
                    {resultados.professores.map(prof => (
                      <div
                        key={prof.id}
                        onClick={() => {
                          onSelectTab('docentes');
                          onClose();
                        }}
                        className="flex items-center justify-between p-3 rounded-2xl bg-[var(--color-bg-header)] border border-white/5 hover:border-[var(--color-primary)] cursor-pointer transition-all group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center font-bold">
                            <Shield className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-bold text-white text-xs group-hover:text-[var(--color-primary)] transition-colors">
                              {prof.nome} {prof.papel === 'admin' && <span className="text-amber-300 font-semibold text-[10px] ml-1">★ Admin</span>}
                            </div>
                            <div className="text-[11px] text-[#8CA0BD]">{prof.email}</div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#8CA0BD] group-hover:text-[var(--color-primary)] transition-colors" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-white/10 bg-[var(--color-bg-header)] text-[11px] text-[#8CA0BD] text-center">
          Pressione ESC para fechar a busca global
        </div>
      </div>
    </div>
  );
};

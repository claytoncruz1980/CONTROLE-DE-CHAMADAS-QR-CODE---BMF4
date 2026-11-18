import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle, AlertTriangle, FileText, GraduationCap, UserCheck, Users, X } from 'lucide-react';
import { Aluno, Atestado, Chamada, Disciplina, Presenca, Professor, Turma, TurmaAluno, Vinculo } from '../types/db';
import { Notify } from '../components/docentes/ui';
import { playDeleteSound, playDenialSound, playPositiveSound } from '../lib/sound';
import { ProfessoresTab } from '../components/docentes/ProfessoresTab';
import { AlunosTab } from '../components/docentes/AlunosTab';
import { TurmasTab } from '../components/docentes/TurmasTab';
import { AtestadosTab } from '../components/docentes/AtestadosTab';

interface DocentesPageProps {
  professores: Professor[];
  alunos: Aluno[];
  turmas: Turma[];
  disciplinas: Disciplina[];
  vinculos: Vinculo[];
  turmaAlunos: TurmaAluno[];
  atestados: Atestado[];
  presencas: Presenca[];
  chamadas: Chamada[];
  notas: any[];
  atividades: any[];
  currentProfessor: Professor | null;
  selectedTurmaId: string;
  onSelectTurma: (id: string) => void;
}

type SubTab = 'professores' | 'alunos' | 'turmas' | 'atestados';

export const DocentesPage: React.FC<DocentesPageProps> = ({
  professores, alunos, turmas, disciplinas, vinculos, turmaAlunos, atestados, presencas, chamadas, notas, atividades,
  currentProfessor, selectedTurmaId, onSelectTurma,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('alunos');
  const [aviso, setAviso] = useState<{ msg: string; tipo: 'ok' | 'erro' | 'exclusao' } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const isAdmin = currentProfessor?.papel === 'admin';

  const notify: Notify = useCallback((msg, tipo = 'ok') => {
    if (tipo === 'erro') playDenialSound();
    else if (tipo === 'exclusao') playDeleteSound();
    else playPositiveSound();

    setAviso({ msg, tipo });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAviso(null), tipo === 'erro' ? 9000 : 7000);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const ABAS: { id: SubTab; nome: string; icon: React.ReactNode; n: number }[] = [
    { id: 'professores', nome: 'Professores', icon: <UserCheck className="w-4 h-4" />, n: professores.length },
    { id: 'alunos', nome: 'Alunos', icon: <Users className="w-4 h-4" />, n: turmaAlunos.filter(t => t.turma_id === selectedTurmaId).length },
    { id: 'turmas', nome: 'Turmas', icon: <GraduationCap className="w-4 h-4" />, n: turmas.length },
    { id: 'atestados', nome: 'Atestados', icon: <FileText className="w-4 h-4" />, n: atestados.length },
  ];

  return (
    <div className="space-y-6 pb-24 lg:pb-8">
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Gestão de Docentes & Estrutura Acadêmica</h1>
            <p className="text-xs text-[#8CA0BD]">Professores, alunos, turmas, disciplinas e atestados médicos</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 bg-[var(--color-bg-header)] p-1.5 rounded-2xl overflow-x-auto">
          {ABAS.map(a => (
            <button
              key={a.id}
              onClick={() => setSubTab(a.id)}
              className={`flex-1 whitespace-nowrap flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all ${
                subTab === a.id ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)] shadow-md' : 'text-[#8CA0BD] hover:text-white'
              }`}
            >
              {a.icon} {a.nome} ({a.n})
            </button>
          ))}
        </div>
      </div>

      {aviso && (
        <div
          role="status"
          className={`rounded-2xl p-4 text-sm flex items-start gap-3 border ${
            aviso.tipo !== 'erro' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          {aviso.tipo !== 'erro' ? <CheckCircle className="w-5 h-5 shrink-0" /> : <AlertTriangle className="w-5 h-5 shrink-0" />}
          <span className="flex-1">{aviso.msg}</span>
          <button onClick={() => setAviso(null)} aria-label="Fechar aviso"><X className="w-4 h-4" /></button>
        </div>
      )}

      {subTab === 'professores' && <ProfessoresTab professores={professores} currentProfessor={currentProfessor} notify={notify} />}
      {subTab === 'alunos' && (
        <AlunosTab
          alunos={alunos}
          turmas={turmas}
          turmaAlunos={turmaAlunos}
          presencas={presencas}
          chamadas={chamadas}
          notas={notas}
          atividades={atividades}
          professores={professores}
          selectedTurmaId={selectedTurmaId}
          isAdmin={isAdmin}
          notify={notify}
          onSelectTurma={onSelectTurma}
          onIrParaTurmas={() => setSubTab('turmas')}
        />
      )}
      {subTab === 'turmas' && (
        <TurmasTab
          turmas={turmas}
          disciplinas={disciplinas}
          vinculos={vinculos}
          turmaAlunos={turmaAlunos}
          chamadas={chamadas}
          selectedTurmaId={selectedTurmaId}
          currentProfessor={currentProfessor}
          isAdmin={isAdmin}
          notify={notify}
          onSelectTurma={onSelectTurma}
        />
      )}
      {subTab === 'atestados' && (
        <AtestadosTab
          atestados={atestados}
          alunos={alunos}
          turmaAlunos={turmaAlunos}
          chamadas={chamadas}
          selectedTurmaId={selectedTurmaId}
          currentProfessor={currentProfessor}
          notify={notify}
        />
      )}
    </div>
  );
};

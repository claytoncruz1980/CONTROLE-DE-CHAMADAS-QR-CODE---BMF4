import React from 'react';
import { Turma, Aluno, Presenca, Chamada, Nota, Atividade } from '../types/db';
import { LayoutDashboard, CheckSquare, AlertTriangle, TrendingUp, Users, Award, Calendar, Play, ChevronRight } from 'lucide-react';

interface VisaoGeralPageProps {
  turmas: Turma[];
  selectedTurmaId: string;
  alunos: Aluno[];
  turmaAlunos: { turma_id: string; aluno_id: string }[];
  chamadas: Chamada[];
  presencas: Presenca[];
  notas: Nota[];
  atividades: Atividade[];
  onSelectTab: (tab: any) => void;
  onOpenModalNovaAula?: () => void;
}

const RISCO_FALTAS = 75; // frequency below 75%
const RISCO_NOTA = 6.0;  // average grade below 6.0

export const VisaoGeralPage: React.FC<VisaoGeralPageProps> = ({
  turmas,
  selectedTurmaId,
  alunos,
  turmaAlunos,
  chamadas,
  presencas,
  notas,
  atividades,
  onSelectTab,
  onOpenModalNovaAula,
}) => {
  const turmaObj = turmas.find(t => t.id === selectedTurmaId);
  const alunoIdsInTurma = new Set(turmaAlunos.filter(ta => ta.turma_id === selectedTurmaId).map(ta => ta.aluno_id));
  const turmaAlunosList = alunos.filter(a => alunoIdsInTurma.has(a.id));

  const turmaChamadasEncerradas = chamadas
    .filter(c => c.turma_id === selectedTurmaId && c.status === 'encerrada')
    .sort((a, b) => {
      const d = (b.data_aula || '').localeCompare(a.data_aula || '');
      return d !== 0 ? d : (b.created_at || '').localeCompare(a.created_at || '');
    });
  const turmaAtividades = atividades.filter(a => a.turma_id === selectedTurmaId);
  const turmaAtividadesIds = new Set(turmaAtividades.map(a => a.id));
  const notasTurma = notas.filter(n => turmaAtividadesIds.has(n.atividade_id));
  const notasValidas = notasTurma.map(n => Number(n.valor)).filter(v => !isNaN(v));

  const hasEncerradas = turmaChamadasEncerradas.length > 0;
  const hasNotasTurma = notasTurma.length > 0;

  // 1. Presença média
  let totalPeriodosPossiveis = 0;
  let totalPeriodosPresentes = 0;

  if (hasEncerradas) {
    turmaChamadasEncerradas.forEach(c => {
      const presencasAula = presencas.filter(p => p.chamada_id === c.id);
      turmaAlunosList.forEach(aluno => {
        ['1a', '2a'].forEach(periodo => {
          totalPeriodosPossiveis++;
          const p = presencasAula.find(item => item.aluno_id === aluno.id && item.periodo === periodo);
          if (p && (p.status === 'presente' || p.status === 'justificada')) {
            totalPeriodosPresentes++;
          }
        });
      });
    });
  }

  const frequenciaMediaTurma = totalPeriodosPossiveis > 0 ? (totalPeriodosPresentes / totalPeriodosPossiveis) * 100 : 0;

  // Última aula info
  const ultimaAula = turmaChamadasEncerradas[0];
  let ultimaAulaTexto = hasEncerradas ? 'Nenhuma aula anterior' : 'Sem aulas encerradas ainda';
  if (hasEncerradas && ultimaAula && ultimaAula.data_aula) {
    const [ano, mes, dia] = ultimaAula.data_aula.split('-');
    const dataFmt = dia && mes ? `${dia}/${mes}` : '';
    const presencasUltima = presencas.filter(p => p.chamada_id === ultimaAula.id);
    const presentesCount = new Set(
      presencasUltima.filter(p => p.status === 'presente' || p.status === 'justificada').map(p => p.aluno_id)
    ).size;
    if (dataFmt) {
      ultimaAulaTexto = `Última aula: ${dataFmt} · ${presentesCount} de ${turmaAlunosList.length} presentes`;
    }
  }

  // Cor do indicador de presença média
  let corPresenca = 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30';
  let barraPresenca = 'bg-emerald-400';
  if (hasEncerradas) {
    if (frequenciaMediaTurma < 60) {
      corPresenca = 'text-red-400 bg-red-500/15 border-red-500/30';
      barraPresenca = 'bg-red-400';
    } else if (frequenciaMediaTurma < 75) {
      corPresenca = 'text-amber-400 bg-amber-500/15 border-amber-500/30';
      barraPresenca = 'bg-amber-400';
    }
  } else {
    corPresenca = 'text-[#8CA0BD] bg-white/5 border-white/10';
  }

  // 2. Média da turma (notas)
  const mediaTurmaGeral = hasNotasTurma ? notasValidas.reduce((a, b) => a + b, 0) / notasValidas.length : null;

  // 3. Alunos em risco
  const alunosEmRisco = turmaAlunosList.map(aluno => {
    let alunoPeriodosPossiveis = 0;
    let alunoPeriodosPresentes = 0;
    if (hasEncerradas) {
      turmaChamadasEncerradas.forEach(c => {
        const presencasAula = presencas.filter(p => p.chamada_id === c.id && p.aluno_id === aluno.id);
        ['1a', '2a'].forEach(periodo => {
          alunoPeriodosPossiveis++;
          const p = presencasAula.find(item => item.periodo === periodo);
          if (p && (p.status === 'presente' || p.status === 'justificada')) {
            alunoPeriodosPresentes++;
          }
        });
      });
    }
    const freqAluno = alunoPeriodosPossiveis > 0 ? (alunoPeriodosPresentes / alunoPeriodosPossiveis) * 100 : 100;
    const faltasPercent = 100 - freqAluno;

    const notasAluno = notas.filter(n => n.aluno_id === aluno.id);
    const valoresNotas = notasAluno.map(n => Number(n.valor)).filter(v => !isNaN(v));
    const mediaAluno = valoresNotas.length > 0 ? valoresNotas.reduce((a, b) => a + b, 0) / valoresNotas.length : null;

    const emRiscoFaltas = hasEncerradas && freqAluno < RISCO_FALTAS;
    const emRiscoNota = mediaAluno !== null && mediaAluno < RISCO_NOTA;

    const motivos: string[] = [];
    if (emRiscoFaltas) motivos.push(`Faltas: ${faltasPercent.toFixed(0)}%`);
    if (emRiscoNota) motivos.push(`Média: ${mediaAluno?.toFixed(1)}`);

    let severidade = 0;
    if (emRiscoFaltas) severidade += (RISCO_FALTAS - freqAluno);
    if (emRiscoNota) severidade += (RISCO_NOTA - (mediaAluno || 0)) * 10;

    return {
      aluno,
      freq: freqAluno,
      faltasPercent,
      media: mediaAluno,
      emRisco: emRiscoFaltas || emRiscoNota,
      motivos,
      severidade,
    };
  })
  .filter(item => item.emRisco)
  .sort((a, b) => b.severidade - a.severidade);

  // ... [REPLACE JSX WITH UPDATED STYLES AND LOGIC] ...

  // 4. Gráfico "Presença por aula" (últimas 10 aulas encerradas)
  const ultimas10Aulas = turmaChamadasEncerradas.slice(0, 10).reverse();
  const dadosGrafico = ultimas10Aulas.map(c => {
    const presencasAula = presencas.filter(p => p.chamada_id === c.id);
    let poss = 0;
    let pres = 0;
    turmaAlunosList.forEach(aluno => {
      ['1a', '2a'].forEach(periodo => {
        poss++;
        const p = presencasAula.find(item => item.aluno_id === aluno.id && item.periodo === periodo);
        if (p && (p.status === 'presente' || p.status === 'justificada')) {
          pres++;
        }
      });
    });
    const taxa = poss > 0 ? (pres / poss) * 100 : 0;
    const [ano, mes, dia] = (c.data_aula || '').split('-');
    const dataLabel = dia && mes ? `${dia}/${mes}` : 'Aula';
    return {
      label: dataLabel,
      titulo: c.titulo || 'Aula',
      taxa: Number(taxa.toFixed(1)),
    };
  });

  return (
    <div className="space-y-6 pb-24">
      {/* Header with Desktop Shortcut */}
      <div className="bg-[#0F1B33] border border-white/10 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary)]/15 text-[var(--color-primary)] flex items-center justify-center shrink-0">
            <LayoutDashboard className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Visão Geral da Turma</h1>
            <p className="text-xs text-[#8CA0BD]">
              {turmaObj ? `${turmaObj.nome} (${turmaObj.semestre})` : 'Selecione uma turma'} · Dashboard de desempenho
            </p>
          </div>
        </div>

        {/* Desktop Shortcut button */}
        <button
          onClick={() => {
            onSelectTab('chamada');
            if (onOpenModalNovaAula) onOpenModalNovaAula();
          }}
          className="hidden sm:inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#0b1329] font-bold text-xs shadow-lg hover:opacity-95 transition-all min-h-[44px]"
        >
          <Play className="w-4 h-4" />
          <span>Abrir nova aula</span>
        </button>
      </div>

      {/* Top 4 Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* Card 1: Presença média */}
        <div className="bg-[#0A1530] border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#8CA0BD] lg:text-[#A9BAD3] uppercase tracking-wider">Presença Média</span>
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${corPresenca}`}>
              {hasEncerradas ? `${frequenciaMediaTurma.toFixed(1)}%` : '—'}
            </span>
          </div>
          <div className="space-y-2">
            <div className="w-full bg-white/5 rounded-full h-2 overflow-hidden border border-white/5">
              <div className={`h-full rounded-full transition-all duration-500 ${barraPresenca}`} style={{ width: hasEncerradas ? `${Math.min(frequenciaMediaTurma, 100)}%` : '0%' }} />
            </div>
            <div className="text-[11px] text-[#8CA0BD] lg:text-[13px] lg:text-[#A9BAD3]">
              {ultimaAulaTexto}
            </div>
          </div>
        </div>

        {/* Card 2: Média da turma */}
        <div className="bg-[#0A1530] border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#8CA0BD] lg:text-[#A9BAD3] uppercase tracking-wider">Média da Turma</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-white">
              {mediaTurmaGeral !== null ? mediaTurmaGeral.toFixed(1) : '—'}
            </div>
            <div className="text-[11px] text-[#8CA0BD] mt-1 lg:text-[13px] lg:text-[#A9BAD3]">
              {mediaTurmaGeral !== null ? 'Baseado em lançamentos do semestre' : 'Sem notas lançadas ainda'}
            </div>
          </div>
        </div>

        {/* Card 3: Histórico de Chamadas */}
        <div 
          onClick={() => onSelectTab('relatorios')}
          className="bg-[#0A1530] border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col justify-between space-y-4 cursor-pointer hover:border-[var(--color-primary)] transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#8CA0BD] lg:text-[#A9BAD3] uppercase tracking-wider">Histórico</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-sm font-bold text-white group-hover:text-[var(--color-primary)] transition-colors">
              Ver Chamadas Passadas
            </div>
            <div className="text-[11px] text-[#8CA0BD] mt-1 lg:text-[13px] lg:text-[#A9BAD3]">
              Gerencie presenças anteriores
            </div>
          </div>
        </div>

        {/* Card 4: Alunos em risco */}
        <div className="bg-[#0A1530] border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col justify-between space-y-4 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#8CA0BD] lg:text-[#A9BAD3] uppercase tracking-wider">Alunos em Risco</span>
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${alunosEmRisco.length > 0 ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'}`}>
              {alunosEmRisco.length} {alunosEmRisco.length === 1 ? 'aluno' : 'alunos'}
            </span>
          </div>
          <div>
            <div className="text-xs text-[#8CA0BD] lg:text-[13px] lg:text-[#A9BAD3]">
              {alunosEmRisco.length === 0 ? 'Nenhum aluno em situação de risco acadêmico.' : 'Frequência < 75% ou Média < 6.0'}
            </div>
          </div>
        </div>

      </div>

      {/* Main section: Chart left, Risk list right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Gráfico "Presença por aula" */}
        <div className="lg:col-span-7 bg-[#0A1530] border border-white/10 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[var(--color-primary)]" />
              <h2 className="text-sm font-bold text-white lg:text-[15px]">Presença por Aula (Últimas Aulas)</h2>
            </div>
            <span className="text-xs text-[#8CA0BD] lg:text-xs lg:text-[#A9BAD3]">{ultimas10Aulas.length} aulas</span>
          </div>

          {dadosGrafico.length < 2 ? (
            <div className="py-12 text-center text-xs text-[#8CA0BD] lg:text-xs lg:text-[#A9BAD3] bg-[#0B1730]/40 rounded-xl border border-white/5">
              Dados insuficientes para o gráfico (mínimo de 2 aulas encerradas necessárias).
            </div>
          ) : (
            <div className="space-y-4 pt-2">
              <div className="h-48 w-full flex items-end gap-3 pt-6 px-2 bg-[#0B1730]/60 rounded-xl border border-white/5 overflow-x-auto">
                {dadosGrafico.map((d, idx) => {
                  const barHeight = `${Math.max(d.taxa, 5)}%`;
                  let barColor = 'bg-[var(--color-primary)]';
                  if (d.taxa < 60) barColor = 'bg-red-500';
                  else if (d.taxa < 75) barColor = 'bg-amber-500';

                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-2 min-w-[36px] group relative h-full justify-end">
                      <div className="absolute -top-8 bg-[#0b1329] border border-white/20 text-white text-[10px] px-2 py-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-20 shadow-xl pointer-events-none">
                        {d.titulo}: {d.taxa}%
                      </div>
                      <span className="text-[10px] font-mono text-[#8CA0BD] lg:text-xs lg:text-[#A9BAD3]">{d.taxa}%</span>
                      <div className="w-full max-w-[32px] bg-white/5 rounded-t-lg overflow-hidden h-full flex items-end">
                        <div className={`w-full rounded-t-lg transition-all ${barColor}`} style={{ height: barHeight }} />
                      </div>
                      <span className="text-[10px] font-mono text-[#8CA0BD] lg:text-xs lg:text-[#A9BAD3] truncate w-full text-center">{d.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Lista de alunos em risco */}
        <div className="lg:col-span-5 bg-[#0A1530] border border-white/10 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between max-lg:items-start max-lg:gap-2">
            <div className="flex items-center gap-2 max-lg:flex-1 max-lg:min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <h2 className="text-sm font-bold text-white lg:text-[15px]">Detalhamento de Alunos em Risco</h2>
            </div>
            <span className="text-xs text-[#8CA0BD] lg:text-xs lg:text-[#A9BAD3] max-lg:whitespace-nowrap max-lg:shrink-0">{alunosEmRisco.length} total</span>
          </div>

          {alunosEmRisco.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#8CA0BD] lg:text-xs lg:text-[#A9BAD3] bg-[#0B1730]/40 rounded-xl border border-white/5">
              Nenhum aluno em situação de risco acadêmico nesta turma.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
              {alunosEmRisco.map(({ aluno, motivos }) => (
                <div
                  key={aluno.id}
                  onClick={() => {
                    onSelectTab('relatorios');
                  }}
                  className="bg-[#0B1730]/70 border border-white/10 rounded-xl p-3.5 flex items-center justify-between hover:bg-white/5 transition-colors cursor-pointer group max-lg:flex-wrap"
                >
                  <div className="space-y-1 min-w-0 pr-2 max-lg:flex-1">
                    <div className="text-xs font-bold text-white truncate group-hover:text-[var(--color-primary)] transition-colors lg:whitespace-normal lg:break-words lg:overflow-visible lg:[text-overflow:clip] max-lg:whitespace-normal max-lg:break-words max-lg:overflow-visible max-lg:[text-overflow:clip]">
                      {aluno.nome}
                    </div>
                    <div className="text-[11px] font-mono text-[#8CA0BD] lg:text-xs lg:text-[#A9BAD3]">
                      RA: {aluno.ra}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 lg:flex-wrap max-lg:basis-full max-lg:mt-2">
                    <div className="flex items-center gap-1 flex-wrap">
                      {motivos.map((m, i) => (
                        <span key={i} className="px-2 py-0.5 rounded-md bg-red-500/15 text-red-400 border border-red-500/30 text-[10px] font-bold lg:text-xs">
                          {m}
                        </span>
                      ))}
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#8CA0BD] group-hover:text-white transition-colors max-lg:shrink-0 max-lg:self-center" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* Mobile Shortcut button */}
      <div className="sm:hidden pt-2">
        <button
          onClick={() => {
            onSelectTab('chamada');
            if (onOpenModalNovaAula) onOpenModalNovaAula();
          }}
          className="w-full min-h-[44px] py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#0b1329] font-bold text-xs shadow-lg hover:opacity-95 transition-all flex items-center justify-center gap-2"
        >
          <Play className="w-4 h-4" />
          <span>Abrir nova aula</span>
        </button>
      </div>

    </div>
  );
};

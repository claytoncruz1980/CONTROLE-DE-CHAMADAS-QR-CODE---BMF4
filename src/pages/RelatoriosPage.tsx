import React, { useState } from 'react';
import { Turma, Disciplina, Aluno, Presenca, Chamada, Nota, Atividade } from '../types/db';
import { BarChart2, Download, FileSpreadsheet, AlertTriangle } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

interface RelatoriosPageProps {
  turmas: Turma[];
  selectedTurmaId: string;
  disciplinas: Disciplina[];
  alunos: Aluno[];
  turmaAlunos: { turma_id: string; aluno_id: string }[];
  presencas: Presenca[];
  chamadas: Chamada[];
  notas: Nota[];
  atividades: Atividade[];
}

export const RelatoriosPage: React.FC<RelatoriosPageProps> = ({
  turmas,
  selectedTurmaId,
  disciplinas,
  alunos,
  turmaAlunos,
  presencas,
  chamadas,
  notas,
  atividades,
}) => {
  const [filtroAlerta, setFiltroAlerta] = useState(false);

  const turmaObj = turmas.find(t => t.id === selectedTurmaId);
  const alunoIdsInTurma = new Set(turmaAlunos.filter(ta => ta.turma_id === selectedTurmaId).map(ta => ta.aluno_id));
  const turmaAlunosList = alunos.filter(a => alunoIdsInTurma.has(a.id));
  const turmaChamadas = chamadas.filter(c => c.turma_id === selectedTurmaId);
  const totalPeriodos = turmaChamadas.length * 2; // 1a and 2a per class

  // Compute stats per student
  const studentStats = turmaAlunosList.map(aluno => {
    const studentPresencas = presencas.filter(p => p.aluno_id === aluno.id && turmaChamadas.some(c => c.id === p.chamada_id));
    const presentes = studentPresencas.filter(p => p.status === 'presente' || p.status === 'justificada').length;
    const faltas = studentPresencas.filter(p => p.status === 'falta').length;
    const frequencia = totalPeriodos > 0 ? (presentes / totalPeriodos) * 100 : 100;

    return {
      aluno,
      presentes,
      faltas,
      frequencia: Math.min(frequencia, 100),
    };
  });

  const filteredStats = filtroAlerta ? studentStats.filter(s => s.frequencia < 75) : studentStats;

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text(`Relatório de Frequência - Turma ${turmaObj?.nome || ''}`, 14, 20);
    autoTable(doc, {
      startY: 25,
      head: [['RA', 'Nome do Aluno', 'Presenças / Justificadas', 'Faltas', 'Frequência (%)']],
      body: studentStats.map(s => [
        s.aluno.ra,
        s.aluno.nome,
        s.presentes,
        s.faltas,
        `${s.frequencia.toFixed(1)}%`
      ]),
    });
    doc.save(`relatorio_frequencia_${turmaObj?.nome || 'turma'}.pdf`);
  };

  const exportExcel = () => {
    const wsData = studentStats.map(s => ({
      RA: s.aluno.ra,
      Nome: s.aluno.nome,
      'Presenças/Justificadas': s.presentes,
      Faltas: s.faltas,
      'Frequência (%)': Number(s.frequencia.toFixed(1)),
    }));
    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Frequência');
    XLSX.writeFile(wb, `relatorio_frequencia_${turmaObj?.nome || 'turma'}.xlsx`);
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-[#00BFA6]/10 text-[#00BFA6] flex items-center justify-center">
              <BarChart2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Relatórios & Frequência</h1>
              <p className="text-xs text-[#8CA0BD]">Acompanhamento de frequência e alertas acadêmicos</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => setFiltroAlerta(!filtroAlerta)}
            className={`py-2 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-all ${
              filtroAlerta ? 'bg-amber-500/20 text-amber-400 border-amber-500/40' : 'bg-[#0B1730] border-white/10 text-[#8CA0BD]'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Alerta &lt;75%</span>
          </button>

          <button
            onClick={exportPDF}
            className="py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 text-white font-medium text-xs hover:bg-white/10 transition-colors flex items-center gap-2"
          >
            <Download className="w-4 h-4 text-[#00BFA6]" />
            <span>Exportar PDF</span>
          </button>

          <button
            onClick={exportExcel}
            className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#050B1E] font-bold text-xs shadow-lg hover:opacity-95 transition-all flex items-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Exportar Excel</span>
          </button>
        </div>
      </div>

      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-white/10 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
              <th className="py-3 px-4">RA</th>
              <th className="py-3 px-4">Aluno</th>
              <th className="py-3 px-4 text-center">Presenças / Justificadas</th>
              <th className="py-3 px-4 text-center">Faltas</th>
              <th className="py-3 px-4 text-center">Frequência</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filteredStats.map(({ aluno, presentes, faltas, frequencia }) => {
              const isAlerta = frequencia < 75;
              return (
                <tr key={aluno.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-4 font-mono text-xs text-[#8CA0BD]">{aluno.ra}</td>
                  <td className="py-3 px-4 font-medium text-white flex items-center gap-2">
                    {aluno.nome}
                    {isAlerta && (
                      <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-400 text-[10px] font-bold">
                        Abaixo de 75%
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center text-emerald-400 font-semibold">{presentes}</td>
                  <td className="py-3 px-4 text-center text-red-400 font-semibold">{faltas}</td>
                  <td className={`py-3 px-4 text-center font-bold ${isAlerta ? 'text-red-400' : 'text-[#00BFA6]'}`}>
                    {frequencia.toFixed(1)}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

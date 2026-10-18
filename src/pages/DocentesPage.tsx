import React, { useState } from 'react';
import { Professor, Aluno, Turma, Atestado } from '../types/db';
import { dbOps } from '../data/repository';
import { Users, UserPlus, FileUp, Trash2, CheckCircle, XCircle, AlertTriangle, Shield, Mail } from 'lucide-react';
import * as XLSX from 'xlsx';

interface DocentesPageProps {
  professores: Professor[];
  alunos: Aluno[];
  turmas: Turma[];
  turmaAlunos: { turma_id: string; aluno_id: string }[];
  atestados: Atestado[];
  currentProfessor: Professor | null;
  selectedTurmaId: string;
}

export const DocentesPage: React.FC<DocentesPageProps> = ({
  professores,
  alunos,
  turmas,
  turmaAlunos,
  atestados,
  currentProfessor,
  selectedTurmaId,
}) => {
  const [subTab, setSubTab] = useState<'professores' | 'alunos' | 'turmas' | 'atestados'>('alunos');
  const [searchQuery, setSearchQuery] = useState('');
  const [showNovoAlunoModal, setShowNovoAlunoModal] = useState(false);
  const [novoRa, setNovoRa] = useState('');
  const [novoNome, setNovoNome] = useState('');
  const [novoEmail, setNovoEmail] = useState('');
  const [novoCurso, setNovoCurso] = useState('Medicina');
  const [error, setError] = useState<string | null>(null);

  const isAdmin = currentProfessor?.papel === 'admin';

  // Alunos list
  const alunoIdsInTurma = new Set(turmaAlunos.filter(ta => ta.turma_id === selectedTurmaId).map(ta => ta.aluno_id));
  const turmaAlunosList = alunos.filter(a => alunoIdsInTurma.has(a.id));
  const filteredAlunos = turmaAlunosList.filter(a =>
    a.nome.toLowerCase().includes(searchQuery.toLowerCase()) ||
    a.ra.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCriarAluno = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoRa || !novoNome) {
      setError('RA e Nome são obrigatórios.');
      return;
    }
    try {
      setError(null);
      const aluno = await dbOps.criarAluno({ ra: novoRa, nome: novoNome, email: novoEmail, curso: novoCurso });
      if (selectedTurmaId) {
        await dbOps.vincularAlunoTurma(selectedTurmaId, aluno.id);
      }
      setNovoRa('');
      setNovoNome('');
      setNovoEmail('');
      setShowNovoAlunoModal(false);
    } catch (err: any) {
      console.error('Erro ao criar aluno:', err);
      setError(err.message || 'Erro ao cadastrar aluno.');
    }
  };

  const handleLimparTurma = async () => {
    const turmaObj = turmas.find(t => t.id === selectedTurmaId);
    if (!turmaObj) return;
    const nomeDigitado = window.prompt(`Para confirmar a remoção de todos os vínculos da turma ${turmaObj.nome}, digite o nome da turma:`);
    if (nomeDigitado !== turmaObj.nome) {
      alert('Nome da turma incorreto. Operação cancelada.');
      return;
    }
    try {
      setError(null);
      await dbOps.limparTurmaAlunos(selectedTurmaId);
    } catch (err: any) {
      console.error('Erro ao limpar turma:', err);
      setError(err.message || 'Erro ao limpar turma.');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedTurmaId) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows: any[] = XLSX.utils.sheet_to_json(sheet);

      for (const row of rows) {
        const ra = String(row.RA || row.ra || row.Matricula || row.matricula || '').trim();
        const nome = String(row.Nome || row.nome || '').trim();
        if (ra && nome) {
          // Upsert aluno
          let aluno = alunos.find(a => a.ra === ra);
          if (!aluno) {
            aluno = await dbOps.criarAluno({ ra, nome, curso: 'Medicina' });
          }
          if (aluno?.id) {
            await dbOps.vincularAlunoTurma(selectedTurmaId, aluno.id);
          }
        }
      }
      alert('Importação realizada com sucesso!');
    } catch (err: any) {
      console.error('Erro ao importar arquivo:', err);
      setError('Erro ao processar arquivo Excel/CSV. Verifique o formato.');
    }
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00BFA6]/10 text-[#00BFA6] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Gestão de Docentes & Estrutura Acadêmica</h1>
            <p className="text-xs text-[#8CA0BD]">Gerenciamento de Professores, Alunos, Turmas e Atestados</p>
          </div>
        </div>

        {/* Subtabs */}
        <div className="flex items-center gap-2 border-b border-white/10 pb-2 overflow-x-auto">
          <button
            onClick={() => setSubTab('alunos')}
            className={`py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
              subTab === 'alunos' ? 'bg-[#00BFA6] text-[#050B1E] shadow-md' : 'text-[#8CA0BD] hover:text-white'
            }`}
          >
            Alunos ({turmaAlunosList.length})
          </button>
          <button
            onClick={() => setSubTab('professores')}
            className={`py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
              subTab === 'professores' ? 'bg-[#00BFA6] text-[#050B1E] shadow-md' : 'text-[#8CA0BD] hover:text-white'
            }`}
          >
            Professores ({professores.length})
          </button>
          <button
            onClick={() => setSubTab('turmas')}
            className={`py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
              subTab === 'turmas' ? 'bg-[#00BFA6] text-[#050B1E] shadow-md' : 'text-[#8CA0BD] hover:text-white'
            }`}
          >
            Turmas ({turmas.length})
          </button>
          <button
            onClick={() => setSubTab('atestados')}
            className={`py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
              subTab === 'atestados' ? 'bg-[#00BFA6] text-[#050B1E] shadow-md' : 'text-[#8CA0BD] hover:text-white'
            }`}
          >
            Atestados ({atestados.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-2xl text-sm">
          {error}
        </div>
      )}

      {/* Alunos SubTab */}
      {subTab === 'alunos' && (
        <div className="space-y-6">
          <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold">Gestão de Alunos & Matrículas BMF4</h2>
              <p className="text-xs text-[#8CA0BD]">Cadastre, edite dados e importe listas oficiais via Excel/CSV.</p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {isAdmin && (
                <>
                  <button
                    onClick={handleLimparTurma}
                    className="py-2 px-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium hover:bg-red-500/20"
                  >
                    Limpar Turma
                  </button>

                  <label className="py-2 px-3.5 rounded-xl bg-[#0B1730] border border-white/10 text-white text-xs font-medium hover:bg-white/5 cursor-pointer flex items-center gap-2">
                    <FileUp className="w-4 h-4 text-[#00BFA6]" />
                    <span>Importar Arquivo</span>
                    <input type="file" accept=".xlsx, .xls, .csv" onChange={handleFileUpload} className="hidden" />
                  </label>

                  <button
                    onClick={() => setShowNovoAlunoModal(true)}
                    className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#050B1E] font-bold text-xs shadow-lg"
                  >
                    + Novo Aluno
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Modal Novo Aluno */}
          {showNovoAlunoModal && (
            <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-[#0F1B33] border border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl text-white space-y-4">
                <h2 className="text-lg font-bold">Cadastrar Novo Aluno</h2>
                <form onSubmit={handleCriarAluno} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#8CA0BD] mb-1">RA / Matrícula *</label>
                    <input
                      type="text"
                      value={novoRa}
                      onChange={(e) => setNovoRa(e.target.value)}
                      placeholder="Ex: 20261023"
                      className="w-full bg-[#0B1730] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#8CA0BD] mb-1">Nome Completo *</label>
                    <input
                      type="text"
                      value={novoNome}
                      onChange={(e) => setNovoNome(e.target.value)}
                      placeholder="Ex: Ana Souza Lima"
                      className="w-full bg-[#0B1730] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#8CA0BD] mb-1">E-mail</label>
                    <input
                      type="email"
                      value={novoEmail}
                      onChange={(e) => setNovoEmail(e.target.value)}
                      placeholder="ana.lima@aluno.uninove.br"
                      className="w-full bg-[#0B1730] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowNovoAlunoModal(false)}
                      className="flex-1 py-2.5 rounded-xl bg-white/5 text-white text-xs font-medium"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded-xl bg-[#00BFA6] text-[#050B1E] text-xs font-bold"
                    >
                      Salvar Aluno
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
            <input
              type="text"
              placeholder="Buscar aluno por nome ou RA..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#0B1730] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-[#8CA0BD]"
            />

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                    <th className="py-3 px-4">RA</th>
                    <th className="py-3 px-4">Nome</th>
                    <th className="py-3 px-4">E-mail</th>
                    <th className="py-3 px-4">Curso</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredAlunos.map(aluno => (
                    <tr key={aluno.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-mono text-xs text-[#8CA0BD]">{aluno.ra}</td>
                      <td className="py-3 px-4 font-medium text-white">{aluno.nome}</td>
                      <td className="py-3 px-4 text-[#8CA0BD]">{aluno.email || '-'}</td>
                      <td className="py-3 px-4 text-[#8CA0BD]">{aluno.curso || 'Medicina'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Professores SubTab */}
      {subTab === 'professores' && (
        <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <h2 className="text-lg font-bold">Corpo Docente Cadastrado</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                  <th className="py-3 px-4">Nome</th>
                  <th className="py-3 px-4">E-mail</th>
                  <th className="py-3 px-4">Papel</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {professores.map(p => (
                  <tr key={p.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-medium text-white flex items-center gap-2">
                      {p.nome}
                      {p.papel === 'admin' && <span className="text-amber-400 text-xs">★ Admin</span>}
                    </td>
                    <td className="py-3 px-4 text-[#8CA0BD]">{p.email}</td>
                    <td className="py-3 px-4 uppercase text-xs font-bold text-[#00BFA6]">{p.papel}</td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${p.ativo ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                        {p.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Turmas SubTab */}
      {subTab === 'turmas' && (
        <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <h2 className="text-lg font-bold">Turmas de Medicina BMF4</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {turmas.map(t => (
              <div key={t.id} className="bg-[#0B1730] border border-white/15 p-5 rounded-2xl space-y-3">
                <div className="font-bold text-white text-base">{t.nome}</div>
                <div className="text-xs text-[#8CA0BD]">Semestre: {t.semestre}</div>
                <div className="text-xs text-emerald-400 font-semibold">{t.ativa ? 'Turma Ativa' : 'Arquivada'}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Atestados SubTab */}
      {subTab === 'atestados' && (
        <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <h2 className="text-lg font-bold">Atestados Médicos</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                  <th className="py-3 px-4">Aluno</th>
                  <th className="py-3 px-4">Período</th>
                  <th className="py-3 px-4">Motivo</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {atestados.map(at => {
                  const aluno = alunos.find(a => a.id === at.aluno_id);
                  return (
                    <tr key={at.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-medium text-white">{aluno?.nome || 'Aluno'}</td>
                      <td className="py-3 px-4 text-[#8CA0BD]">{at.data_inicio} até {at.data_fim}</td>
                      <td className="py-3 px-4 text-[#8CA0BD]">{at.motivo || '-'}</td>
                      <td className="py-3 px-4 text-center">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          at.status === 'aprovado' ? 'bg-emerald-500/20 text-emerald-400' :
                          at.status === 'recusado' ? 'bg-red-500/20 text-red-400' :
                          'bg-amber-500/20 text-amber-400'
                        }`}>
                          {at.status.toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

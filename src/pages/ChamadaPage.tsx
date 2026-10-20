import React, { useState, useEffect, useRef } from 'react';
import { Turma, Disciplina, Professor, Chamada, Aluno, Presenca, Atividade, Atestado } from '../types/db';
import { dbOps } from '../data/repository';
import { CheckSquare, Lock, Tv, Camera, Check, X, AlertCircle, RefreshCw, Play, History, Shield } from 'lucide-react';
import { Html5QrcodeScanner } from 'html5-qrcode';

interface ChamadaPageProps {
  turmas: Turma[];
  selectedTurmaId: string;
  disciplinas: Disciplina[];
  professores: Professor[];
  atividades: Atividade[];
  alunos: Aluno[];
  turmaAlunos: { turma_id: string; aluno_id: string }[];
  presencas: Presenca[];
  atestados: Atestado[];
  chamadas: Chamada[];
  currentProfessor: Professor | null;
  onOpenModalNovaAula: () => void;
  onNavigateToTelao: (chamadaId: string) => void;
  soundEnabled: boolean;
}

export const ChamadaPage: React.FC<ChamadaPageProps> = ({
  selectedTurmaId,
  disciplinas,
  professores,
  alunos,
  turmaAlunos,
  presencas,
  atestados,
  chamadas,
  currentProfessor,
  onOpenModalNovaAula,
  onNavigateToTelao,
  soundEnabled,
}) => {
  const [periodo, setPeriodo] = useState<'1a' | '2a' | 'integral'>('1a');
  const [searchQuery, setSearchQuery] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showEncerradasModal, setShowEncerradasModal] = useState(false);
  const [selectedChamadaEncerradaId, setSelectedChamadaEncerradaId] = useState<string | null>(null);

  const isAdmin = currentProfessor?.papel === 'admin';

  // Turma chamadas sorted by created_at desc
  const turmaChamadas = chamadas
    .filter(c => c.turma_id === selectedTurmaId)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const chamadasAbertas = turmaChamadas.filter(c => c.status === 'aberta');
  const chamadasEncerradas = turmaChamadas.filter(c => c.status === 'encerrada');

  // Active chamada in focus
  const activeChamada = chamadasAbertas[0] || (selectedChamadaEncerradaId ? turmaChamadas.find(c => c.id === selectedChamadaEncerradaId) : undefined);
  const isAberta = activeChamada?.status === 'aberta';

  // Refs for scanner to avoid camera restarts on realtime updates (Rule 3.3)
  const activeChamadaRef = useRef(activeChamada);
  activeChamadaRef.current = activeChamada;
  const periodoRef = useRef(periodo);
  periodoRef.current = periodo;
  const currentProfessorRef = useRef(currentProfessor);
  currentProfessorRef.current = currentProfessor;

  const turmaAlunosList = React.useMemo(() => {
    const alunoIdsInTurma = new Set(turmaAlunos.filter(ta => ta.turma_id === selectedTurmaId).map(ta => ta.aluno_id));
    return alunos
      .filter(a => alunoIdsInTurma.has(a.id))
      .sort((a, b) => a.nome.localeCompare(b.nome));
  }, [turmaAlunos, selectedTurmaId, alunos]);

  const filteredAlunos = turmaAlunosList.filter(a =>
    a.nome.toLowerCase().includes(searchQuery.toLowerCase()) ||
    a.ra.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const disciplinaObj = disciplinas.find(d => d.id === activeChamada?.disciplina_id);
  const docenteObj = professores.find(p => p.id === activeChamada?.professor_id);

  // Sound chime helper
  const playChime = () => {
    if (!soundEnabled) return;
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch {
      // ignore
    }
  };

  const handleSetPresenca = async (alunoId: string, status: 'presente' | 'falta' | 'justificada') => {
    if (!activeChamada) return;
    if (!isAberta && !isAdmin) {
      setActionError('Apenas administradores podem alterar presenças de chamadas encerradas.');
      return;
    }
    try {
      setActionError(null);
      const periodosToRecord = periodo === 'integral' ? ['1a', '2a'] : [periodo];
      for (const p of periodosToRecord) {
        await dbOps.upsertPresenca({
          chamada_id: activeChamada.id,
          aluno_id: alunoId,
          periodo: p as any,
          status,
          origem: 'manual',
          registrado_por: currentProfessor?.id,
        });
      }
      if (status === 'presente') playChime();
    } catch (err: any) {
      console.error('Erro ao registrar presença:', err);
      setActionError(err.message || 'Erro ao registrar presença');
    }
  };

  const handleMarcarTodos = async (status: 'presente' | 'falta') => {
    if (!activeChamada || !isAberta) return;
    try {
      setActionError(null);
      const periodosToRecord = periodo === 'integral' ? ['1a', '2a'] : [periodo];
      const batch: any[] = [];
      for (const aluno of turmaAlunosList) {
        for (const p of periodosToRecord) {
          batch.push({
            chamada_id: activeChamada.id,
            aluno_id: aluno.id,
            periodo: p,
            status,
            origem: 'manual',
            registrado_por: currentProfessor?.id,
          });
        }
      }
      // Single network call for batch upsert (Rule R6)
      await dbOps.upsertPresencasBatch(batch);
      if (status === 'presente') playChime();
    } catch (err: any) {
      console.error('Erro ao marcar todos:', err);
      setActionError(err.message || 'Erro ao marcar todos');
    }
  };

  const handleZerarPeriodo = async () => {
    if (!activeChamada || !isAberta) return;
    if (!window.confirm(`Deseja realmente zerar todos os registros de presença da ${periodo.toUpperCase()} aula?`)) return;
    try {
      setActionError(null);
      await dbOps.apagarPresencasPeriodo(activeChamada.id, periodo);
    } catch (err: any) {
      console.error('Erro ao zerar período:', err);
      setActionError(err.message || 'Erro ao zerar período');
    }
  };

  const handleEncerrarChamada = async () => {
    if (!activeChamada || !isAberta) return;
    if (!window.confirm('Deseja realmente encerrar esta chamada? Alunos sem registro receberão falta (ou justificada se houver atestado aprovado).')) return;
    try {
      setActionError(null);
      await dbOps.encerrarChamadaRpc(activeChamada.id);
      setSelectedChamadaEncerradaId(null);
    } catch (err: any) {
      console.error('Erro ao encerrar chamada:', err);
      setActionError(err.message || 'Erro ao encerrar chamada');
    }
  };

  // Camera QR scanner effect with useRef dependencies (Rule 3.3)
  useEffect(() => {
    let html5QrCode: Html5QrcodeScanner | null = null;
    let lastScanTime = 0;
    let lastScannedRa = '';

    if (scanning) {
      html5QrCode = new Html5QrcodeScanner(
        "reader",
        { fps: 10, qrbox: { width: 250, height: 250 } },
        false
      );
      html5QrCode.render(
        async (decodedText) => {
          const now = Date.now();
          const currentChamada = activeChamadaRef.current;
          const currentPeriodo = periodoRef.current;
          const prof = currentProfessorRef.current;

          if (!currentChamada || currentChamada.status !== 'aberta') {
            setScannerError('Nenhuma chamada aberta para leitura.');
            return;
          }

          // Ignore repeated reading within 3 seconds
          if (decodedText === lastScannedRa && now - lastScanTime < 3000) {
            return;
          }
          lastScannedRa = decodedText;
          lastScanTime = now;

          try {
            setScannerError(null);
            const raClean = decodedText.trim();
            const aluno = turmaAlunosList.find(a => a.ra === raClean);
            if (!aluno) {
              throw new Error(`RA ${raClean} não encontrado nesta turma.`);
            }

            const periodosToRecord = currentPeriodo === 'integral' ? ['1a', '2a'] : [currentPeriodo];
            for (const p of periodosToRecord) {
              await dbOps.upsertPresenca({
                chamada_id: currentChamada.id,
                aluno_id: aluno.id,
                periodo: p as any,
                status: 'presente',
                origem: 'leitura_professor',
                registrado_por: prof?.id,
              });
            }
            playChime();
          } catch (err: any) {
            setScannerError(err.message || 'Erro ao ler QR Code.');
          }
        },
        () => {}
      );
    }
    return () => {
      if (html5QrCode) {
        html5QrCode.clear().catch(() => {});
      }
    };
  }, [scanning, turmaAlunosList]);

  return (
    <div className="space-y-6 pb-20">
      {actionError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-2xl text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Class Card */}
      {!activeChamada ? (
        <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-12 text-center space-y-4 shadow-xl">
          <div className="w-16 h-16 rounded-full bg-white/5 text-[#8CA0BD] flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold">Chamada Não Iniciada</h2>
          <p className="text-sm text-[#8CA0BD] max-w-md mx-auto leading-relaxed">
            Nenhuma chamada aberta nesta turma. Clique no botão abaixo para configurar e iniciar uma nova aula ou ver chamadas encerradas.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={onOpenModalNovaAula}
              className="py-3 px-6 rounded-xl bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#050B1E] font-bold text-sm shadow-lg hover:opacity-95 transition-all inline-flex items-center gap-2"
            >
              <Play className="w-4 h-4" />
              <span>Nova Aula</span>
            </button>
            {chamadasEncerradas.length > 0 && (
              <button
                onClick={() => setShowEncerradasModal(true)}
                className="py-3 px-6 rounded-xl bg-white/5 border border-white/10 text-white font-medium text-sm hover:bg-white/10 transition-colors inline-flex items-center gap-2"
              >
                <History className="w-4 h-4 text-[#00BFA6]" />
                <span>Ver chamadas encerradas ({chamadasEncerradas.length})</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-[10px] font-semibold text-[#8CA0BD] uppercase tracking-wider mb-1">
                TÍTULO DA AULA {!isAberta && '(ENCERRADA - CORREÇÃO DE ADMIN)'}
              </div>
              <input
                key={`${activeChamada.id}_${activeChamada.titulo}`}
                type="text"
                defaultValue={activeChamada.titulo || disciplinaObj?.nome || 'Aula'}
                onBlur={async (e) => {
                  if (activeChamada && e.target.value !== activeChamada.titulo) {
                    try {
                      await dbOps.atualizarChamada(activeChamada.id, { titulo: e.target.value });
                    } catch (err: any) {
                      setActionError(err.message || 'Erro ao atualizar título');
                    }
                  }
                }}
                className="text-xl sm:text-2xl font-bold bg-transparent text-white border-b border-transparent hover:border-white/20 focus:border-[#00BFA6] focus:outline-none w-full max-w-md pb-1"
              />
              <div className="flex items-center gap-3 mt-2 text-xs text-[#8CA0BD]">
                <span>Docente: <b className="text-white">{docenteObj?.nome || currentProfessor?.nome || 'N/A'}</b></span>
                <span>•</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#00BFA6]/10 text-[#00BFA6] border border-[#00BFA6]/20 font-medium">
                  {disciplinaObj?.nome || 'Disciplina'}
                </span>
                <span>•</span>
                <span>Data: {activeChamada.data_aula}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <div className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                isAberta ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-red-500/20 text-red-400 border border-red-500/30'
              }`}>
                {isAberta ? <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> : <Lock className="w-3 h-3" />}
                <span>{isAberta ? 'Aberta' : 'Encerrada'}</span>
              </div>

              {isAberta && (
                <>
                  <button
                    onClick={onOpenModalNovaAula}
                    className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#050B1E] font-bold text-xs shadow-lg hover:opacity-95 transition-all flex items-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    <span>Nova Aula</span>
                  </button>
                  <button
                    onClick={() => setScanning(!scanning)}
                    className="py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 text-white font-medium text-xs hover:bg-white/10 transition-colors flex items-center gap-2"
                  >
                    <Camera className="w-4 h-4 text-[#00BFA6]" />
                    <span>{scanning ? 'Fechar Câmera' : 'Ler RA'}</span>
                  </button>
                  <button
                    onClick={() => onNavigateToTelao(activeChamada.id)}
                    className="py-2.5 px-4 rounded-xl bg-[#0F1B33] border border-[#00BFA6]/40 text-[#00BFA6] font-medium text-xs hover:bg-[#00BFA6]/10 transition-colors flex items-center gap-2"
                  >
                    <Tv className="w-4 h-4" />
                    <span>Telão</span>
                  </button>
                </>
              )}

              {selectedChamadaEncerradaId && (
                <button
                  onClick={() => setSelectedChamadaEncerradaId(null)}
                  className="py-2 px-4 rounded-xl bg-white/10 text-white text-xs font-medium hover:bg-white/20"
                >
                  Voltar para Chamadas Abertas
                </button>
              )}

              {chamadasEncerradas.length > 0 && !selectedChamadaEncerradaId && (
                <button
                  onClick={() => setShowEncerradasModal(true)}
                  className="py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 text-white font-medium text-xs hover:bg-white/10 transition-colors flex items-center gap-2"
                >
                  <History className="w-4 h-4 text-[#00BFA6]" />
                  <span>Histórico ({chamadasEncerradas.length})</span>
                </button>
              )}
            </div>
          </div>

          {/* Scanner container */}
          {scanning && isAberta && (
            <div className="bg-[#0B1730] p-4 rounded-2xl border border-white/10 max-w-md mx-auto space-y-3">
              <div id="reader" className="w-full overflow-hidden rounded-xl"></div>
              {scannerError && <div className="text-xs text-red-400 text-center">{scannerError}</div>}
              <div className="text-[11px] text-[#8CA0BD] text-center">Aponte para o crachá/QR do aluno contendo o RA</div>
            </div>
          )}

          {/* Period selector & actions */}
          <div className="pt-2 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 bg-[#0B1730] p-1.5 rounded-2xl border border-white/5 w-full sm:w-auto">
              <button
                onClick={() => setPeriodo('1a')}
                className={`flex-1 sm:flex-initial py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
                  periodo === '1a' ? 'bg-[#00BFA6] text-[#050B1E] shadow-md' : 'text-[#8CA0BD] hover:text-white'
                }`}
              >
                1ª Aula
              </button>
              <button
                onClick={() => setPeriodo('2a')}
                className={`flex-1 sm:flex-initial py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
                  periodo === '2a' ? 'bg-[#38BDF8] text-[#050B1E] shadow-md' : 'text-[#8CA0BD] hover:text-white'
                }`}
              >
                2ª Aula
              </button>
              <button
                onClick={() => setPeriodo('integral')}
                className={`flex-1 sm:flex-initial py-2 px-4 rounded-xl text-xs font-semibold transition-all ${
                  periodo === 'integral' ? 'bg-[#F97316] text-[#050B1E] shadow-md' : 'text-[#8CA0BD] hover:text-white'
                }`}
              >
                Chamada Integral
              </button>
            </div>

            {isAberta && (
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap">
                <button
                  onClick={() => handleMarcarTodos('presente')}
                  className="py-2 px-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium hover:bg-emerald-500/25 transition-colors"
                >
                  ✓ Marcar Todos (P)
                </button>
                <button
                  onClick={handleZerarPeriodo}
                  className="py-2 px-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium hover:bg-red-500/25 transition-colors"
                >
                  ✕ Zerar Período
                </button>
                <button
                  onClick={handleEncerrarChamada}
                  className="py-2 px-4 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors shadow-lg"
                >
                  Encerrar Chamada
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Alunos Table */}
      {activeChamada && (
        <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-sm font-bold">
              Alunos da Turma ({filteredAlunos.length} listados)
            </div>
            <div className="w-full sm:w-72">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nome ou RA..."
                className="w-full bg-[#0B1730] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-[#00BFA6]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                  <th className="py-3 px-4">RA</th>
                  <th className="py-3 px-4">Nome do Aluno</th>
                  <th className="py-3 px-4 text-center">1ª Aula (Status / Origem)</th>
                  <th className="py-3 px-4 text-center">2ª Aula (Status / Origem)</th>
                  <th className="py-3 px-4 text-right">Ações P / F / J</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredAlunos.map((aluno) => {
                  const pres1 = presencas.find(p => p.chamada_id === activeChamada.id && p.aluno_id === aluno.id && p.periodo === '1a');
                  const pres2 = presencas.find(p => p.chamada_id === activeChamada.id && p.aluno_id === aluno.id && p.periodo === '2a');

                  return (
                    <tr key={aluno.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-[#8CA0BD]">{aluno.ra}</td>
                      <td className="py-3 px-4 font-medium text-white">{aluno.nome}</td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${
                          pres1?.status === 'presente' ? 'bg-emerald-500/20 text-emerald-400' :
                          pres1?.status === 'justificada' ? 'bg-amber-500/20 text-amber-400' :
                          pres1?.status === 'falta' ? 'bg-red-500/20 text-red-400' :
                          'bg-white/5 text-[#8CA0BD]'
                        }`}>
                          <span>{pres1?.status ? pres1.status.toUpperCase() : 'PENDENTE'}</span>
                          {pres1?.origem && <span className="text-[9px] opacity-75 font-normal">({pres1.origem})</span>}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${
                          pres2?.status === 'presente' ? 'bg-emerald-500/20 text-emerald-400' :
                          pres2?.status === 'justificada' ? 'bg-amber-500/20 text-amber-400' :
                          pres2?.status === 'falta' ? 'bg-red-500/20 text-red-400' :
                          'bg-white/5 text-[#8CA0BD]'
                        }`}>
                          <span>{pres2?.status ? pres2.status.toUpperCase() : 'PENDENTE'}</span>
                          {pres2?.origem && <span className="text-[9px] opacity-75 font-normal">({pres2.origem})</span>}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5">
                        <button
                          disabled={!isAberta && !isAdmin}
                          onClick={() => handleSetPresenca(aluno.id, 'presente')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/25 text-xs font-bold disabled:opacity-40"
                          title="Presente"
                        >
                          P
                        </button>
                        <button
                          disabled={!isAberta && !isAdmin}
                          onClick={() => handleSetPresenca(aluno.id, 'falta')}
                          className="px-2.5 py-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/25 text-xs font-bold disabled:opacity-40"
                          title="Falta"
                        >
                          F
                        </button>
                        <button
                          disabled={!isAberta && !isAdmin}
                          onClick={() => handleSetPresenca(aluno.id, 'justificada')}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 text-amber-400 hover:bg-amber-500/25 text-xs font-bold disabled:opacity-40"
                          title="Justificada"
                        >
                          J
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Historico Chamadas Encerradas */}
      {showEncerradasModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0F1B33] border border-white/10 rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-lg font-bold">Chamadas Encerradas da Turma</h3>
              <button onClick={() => setShowEncerradasModal(false)} className="p-2 text-[#8CA0BD] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto space-y-2">
              {chamadasEncerradas.map(c => {
                const disc = disciplinas.find(d => d.id === c.disciplina_id);
                return (
                  <div
                    key={c.id}
                    onClick={() => {
                      setSelectedChamadaEncerradaId(c.id);
                      setShowEncerradasModal(false);
                    }}
                    className="p-4 rounded-2xl bg-[#0B1730] border border-white/5 flex items-center justify-between cursor-pointer hover:border-[#00BFA6] transition-all"
                  >
                    <div>
                      <div className="font-bold text-white text-sm">{c.titulo || disc?.nome || 'Aula'}</div>
                      <div className="text-xs text-[#8CA0BD]">Data: {c.data_aula} • {disc?.nome}</div>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-white/5 text-white font-medium text-xs hover:bg-white/10">
                      Visualizar / Corrigir
                    </span>
                  </div>
                );
              })}
              {chamadasEncerradas.length === 0 && (
                <div className="text-center py-8 text-xs text-[#8CA0BD]">Nenhuma chamada encerrada encontrada.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

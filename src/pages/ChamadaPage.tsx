import React, { useState, useEffect } from 'react';
import { Turma, Disciplina, Professor, Chamada, Aluno, Presenca, Atividade, Atestado } from '../types/db';
import { dbOps } from '../data/repository';
import { supabase } from '../lib/supabase';
import { CheckSquare, Lock, Tv, Camera, Check, X, AlertCircle, RefreshCw, Play } from 'lucide-react';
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

  // Find active or latest class for selected turma
  const turmaChamadas = chamadas.filter(c => c.turma_id === selectedTurmaId);
  const chamadaAberta = turmaChamadas.find(c => c.status === 'aberta') || turmaChamadas[turmaResort(turmaChamadas)];

  function turmaResort(list: Chamada[]) {
    if (list.length === 0) return 0;
    return list.findIndex(c => c.status === 'aberta') !== -1 ? list.findIndex(c => c.status === 'aberta') : 0;
  }

  const activeChamada = chamadaAberta;
  const isAberta = activeChamada?.status === 'aberta';

  // Turma alunos mapping
  const alunoIdsInTurma = new Set(turmaAlunos.filter(ta => ta.turma_id === selectedTurmaId).map(ta => ta.aluno_id));
  const turmaAlunosList = alunos
    .filter(a => alunoIdsInTurma.has(a.id))
    .sort((a, b) => a.nome.localeCompare(b.nome));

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
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch (e) {
      // ignore audio errors if blocked
    }
  };

  const handleSetPresenca = async (alunoId: string, status: 'presente' | 'falta' | 'justificada') => {
    if (!activeChamada || !isAberta) return;
    try {
      setActionError(null);
      const periodosToRecord = periodo === 'integral' ? ['1a', '2a'] : [periodo];
      for (const p of periodosToRecord) {
        await dbOps.upsertPresenca({
          chamada_id: activeChamada.id,
          aluno_id: alunoId,
          periodo: p as any,
          status,
          origem: 'leitura_professor',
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
      for (const aluno of turmaAlunosList) {
        for (const p of periodosToRecord) {
          await dbOps.upsertPresenca({
            chamada_id: activeChamada.id,
            aluno_id: aluno.id,
            periodo: p as any,
            status,
            origem: 'leitura_professor',
            registrado_por: currentProfessor?.id,
          });
        }
      }
      if (status === 'presente') playChime();
    } catch (err: any) {
      console.error('Erro ao marcar todos:', err);
      setActionError(err.message || 'Erro ao marcar todos');
    }
  };

  const handleEncerrarChamada = async () => {
    if (!activeChamada) return;
    if (!window.confirm('Deseja realmente encerrar esta chamada? Alunos sem registro receberão falta (ou justificada se houver atestado).')) return;
    try {
      setActionError(null);
      const periodos = ['1a', '2a'];
      for (const aluno of turmaAlunosList) {
        for (const p of periodos) {
          const existing = presencas.find(pr => pr.chamada_id === activeChamada.id && pr.aluno_id === aluno.id && pr.periodo === p);
          if (!existing) {
            const hasAtestado = atestados.some(at =>
              at.aluno_id === aluno.id &&
              at.status === 'aprovado' &&
              (!at.data_inicio || at.data_inicio <= activeChamada.data_aula) &&
              (!at.data_fim || at.data_fim >= activeChamada.data_aula)
            );
            await dbOps.upsertPresenca({
              chamada_id: activeChamada.id,
              aluno_id: aluno.id,
              periodo: p as any,
              status: hasAtestado ? 'justificada' : 'falta',
              origem: 'leitura_professor',
              registrado_por: currentProfessor?.id,
            });
          }
        }
      }

      await dbOps.atualizarChamada(activeChamada.id, {
        status: 'encerrada',
        encerrada_em: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('Erro ao encerrar chamada:', err);
      setActionError(err.message || 'Erro ao encerrar chamada');
    }
  };

  // Camera QR scanner effect
  useEffect(() => {
    let html5QrCode: Html5QrcodeScanner | null = null;
    if (scanning) {
      html5QrCode = new Html5QrcodeScanner(
        "reader",
        { fps: 10, qrbox: { width: 250, height: 250 } },
        false
      );
      html5QrCode.render(
        async (decodedText) => {
          try {
            setScannerError(null);
            if (decodedText.includes('.')) {
              const res = await supabase.rpc('registrar_presenca_qr', {
                p_token: decodedText,
                p_ra: decodedText.split('.').pop()
              });
              if (!res.data?.ok) throw new Error(res.data?.mensagem || 'Erro no QR');
            } else {
              const aluno = turmaAlunosList.find(a => a.ra === decodedText);
              if (!aluno) throw new Error(`RA ${decodedText} não encontrado nesta turma.`);
              const periodosToRecord = periodo === 'integral' ? ['1a', '2a'] : [periodo];
              for (const p of periodosToRecord) {
                await dbOps.upsertPresenca({
                  chamada_id: activeChamada!.id,
                  aluno_id: aluno.id,
                  periodo: p as any,
                  status: 'presente',
                  origem: 'leitura_professor',
                  registrado_por: currentProfessor?.id,
                });
              }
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
  }, [scanning, activeChamada, periodo]);

  return (
    <div className="space-y-6 pb-20">
      {actionError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-2xl text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Class Card */}
      <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-[10px] font-semibold text-[#8CA0BD] uppercase tracking-wider mb-1">TÍTULO DA AULA</div>
            <input
              type="text"
              defaultValue={activeChamada?.titulo || disciplinaObj?.nome || 'Aula sem título'}
              onBlur={async (e) => {
                if (activeChamada) {
                  await dbOps.atualizarChamada(activeChamada.id, { titulo: e.target.value });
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
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 ${
              isAberta ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-red-500/20 text-red-400 border border-red-500/30'
            }`}>
              {isAberta ? <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> : <Lock className="w-3 h-3" />}
              <span>{isAberta ? 'Aberta' : 'Fechada'}</span>
            </div>

            <button
              onClick={onOpenModalNovaAula}
              className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#050B1E] font-bold text-xs shadow-lg hover:opacity-95 transition-all flex items-center gap-2"
            >
              <Play className="w-4 h-4" />
              <span>Configurar & Abrir Nova Aula</span>
            </button>

            {activeChamada && (
              <>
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
          </div>
        </div>

        {/* Scanner reader container */}
        {scanning && (
          <div className="bg-[#0B1730] p-4 rounded-2xl border border-white/10 max-w-md mx-auto space-y-3">
            <div id="reader" className="w-full overflow-hidden rounded-xl"></div>
            {scannerError && <div className="text-xs text-red-400 text-center">{scannerError}</div>}
          </div>
        )}

        {/* Period Selector */}
        {activeChamada && (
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
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  onClick={() => handleMarcarTodos('presente')}
                  className="py-2 px-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium hover:bg-emerald-500/25 transition-colors"
                >
                  ✓ Marcar Todos (P)
                </button>
                <button
                  onClick={() => handleMarcarTodos('falta')}
                  className="py-2 px-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium hover:bg-red-500/25 transition-colors"
                >
                  ✕ Zerar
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
        )}
      </div>

      {/* Alunos Attendance List */}
      {!activeChamada ? (
        <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-12 text-center space-y-4 shadow-xl">
          <div className="w-16 h-16 rounded-full bg-white/5 text-[#8CA0BD] flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold">Chamada Não Iniciada</h2>
          <p className="text-sm text-[#8CA0BD] max-w-md mx-auto leading-relaxed">
            O QR Code fica oculto por segurança quando a chamada está fechada. Clique no botão abaixo para configurar e iniciar a aula da turma.
          </p>
          <button
            onClick={onOpenModalNovaAula}
            className="py-3 px-6 rounded-xl bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#050B1E] font-bold text-sm shadow-lg hover:opacity-95 transition-all inline-flex items-center gap-2"
          >
            <Play className="w-4 h-4" />
            <span>Nova Aula</span>
          </button>
        </div>
      ) : (
        <div className="bg-[#0F1B33] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-sm font-bold">
              Alunos da Turma ({filteredAlunos.length} listados)
            </div>
            <div className="text-xs text-[#8CA0BD]">
              Período ativo: <span className="text-[#00BFA6] font-bold uppercase">{periodo}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                  <th className="py-3 px-4">RA</th>
                  <th className="py-3 px-4">Nome do Aluno</th>
                  <th className="py-3 px-4 text-center">Status 1ª Aula</th>
                  <th className="py-3 px-4 text-center">Status 2ª Aula</th>
                  <th className="py-3 px-4 text-right">Ações Rápidas</th>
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
                        <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold ${
                          pres1?.status === 'presente' ? 'bg-emerald-500/20 text-emerald-400' :
                          pres1?.status === 'justificada' ? 'bg-amber-500/20 text-amber-400' :
                          'bg-red-500/20 text-red-400'
                        }`}>
                          {pres1?.status ? pres1.status.toUpperCase() : 'PENDENTE'}
                          {pres1?.origem && <span className="text-[9px] opacity-75 ml-1">({pres1.origem})</span>}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold ${
                          pres2?.status === 'presente' ? 'bg-emerald-500/20 text-emerald-400' :
                          pres2?.status === 'justificada' ? 'bg-amber-500/20 text-amber-400' :
                          'bg-red-500/20 text-red-400'
                        }`}>
                          {pres2?.status ? pres2.status.toUpperCase() : 'PENDENTE'}
                          {pres2?.origem && <span className="text-[9px] opacity-75 ml-1">({pres2.origem})</span>}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5">
                        <button
                          disabled={!isAberta}
                          onClick={() => handleSetPresenca(aluno.id, 'presente')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/25 text-xs font-bold disabled:opacity-40"
                          title="Presente"
                        >
                          P
                        </button>
                        <button
                          disabled={!isAberta}
                          onClick={() => handleSetPresenca(aluno.id, 'falta')}
                          className="px-2.5 py-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/25 text-xs font-bold disabled:opacity-40"
                          title="Falta"
                        >
                          F
                        </button>
                        <button
                          disabled={!isAberta}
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
    </div>
  );
};

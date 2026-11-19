import React, { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import {
  Shield,
  ShieldAlert,
  CheckCircle,
  AlertTriangle,
  X,
  Camera,
  ClipboardList,
  Printer,
  FlaskConical,
  Calendar,
  Clock,
} from 'lucide-react';
import { QrScanner } from '../components/QrScanner';
import { playDenialSound, playPositiveSound } from '../lib/sound';
import {
  NORMAS_BIOSSEGURANCA_GERAIS,
  formatarLaboratorioLabel,
  isBiossegurancaRequerida,
} from '../lib/biosseguranca';

interface StudentCheckinPageProps {
  /** Sem token = modo "digitar código da aula + senha" */
  token?: string;
}

interface ComprovantePresenca {
  nome: string;
  ra: string;
  chamadaTitulo?: string | null;
  disciplinaNome?: string | null;
  turmaNome?: string | null;
  dataAula?: string | null;
  tipoAula?: string | null;
  horario?: string | null;
  laboratorio?: string | null;
  observacoes?: string | null;
}

export const StudentCheckinPage: React.FC<StudentCheckinPageProps> = ({ token: propToken }) => {
  const [token, setToken] = useState(propToken);
  const [ra, setRa] = useState('');
  const [nomeAluno, setNomeAluno] = useState('');
  const [codigo, setCodigo] = useState('');
  const [pin, setPin] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const modoCodigo = !token;
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [comprovante, setComprovante] = useState<ComprovantePresenca | null>(null);
  const [abaFechada, setAbaFechada] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deviceId, setDeviceId] = useState<string>('');
  const [, setDispositivoVinculado] = useState(false);
  const [alunaOutraTurma, setAlunaOutraTurma] = useState<{ ra: string; nome?: string; mensagem?: string } | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const autoExecutadoRef = useRef(false);

  const executarCheckin = useCallback(async (raParaEnviar: string, tokenParaEnviar?: string) => {
    const raLimpo = (raParaEnviar || '').trim();
    if (!raLimpo) {
      playDenialSound();
      setErrorMsg('Digite seu RA (Matrícula).');
      return;
    }
    const t = tokenParaEnviar || token;
    if (modoCodigo && !t && (!codigo.trim() || !/^\d{6}$/.test(pin.replace(/\s/g, '')))) {
      playDenialSound();
      setErrorMsg('Digite o código da aula e a senha de 6 números.');
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);
      setComprovante(null);
      setAlunaOutraTurma(null);

      const dId = localStorage.getItem('bmf4_device_id') || deviceId;

      const { data, error } = (modoCodigo && !t)
        ? await supabase.rpc('registrar_presenca_codigo', {
            p_codigo: codigo.trim().toUpperCase(),
            p_pin: pin.replace(/\s/g, ''),
            p_ra: raLimpo,
            p_device_id: dId,
          })
        : await supabase.rpc('registrar_presenca_qr', {
            p_token: t || '',
            p_ra: raLimpo,
            p_device_id: dId,
          });

      if (error) throw error;
      if (!data?.ok) {
        if (data?.codigo === 'fora_da_turma') {
          playDenialSound();
          setAlunaOutraTurma({
            ra: raLimpo,
            nome: data.nome || data.nome_aluno,
            mensagem: data.mensagem || 'Aluno matriculado em outra turma.',
          });
          return;
        }

        let msg = data?.mensagem || 'Erro ao registrar presença.';
        if (data?.codigo === 'ja_presente') msg = 'Você já registrou presença nesta chamada!';
        else if (data?.codigo === 'ra_inexistente') msg = 'RA não cadastrado no sistema.';
        throw new Error(msg);
      }

      localStorage.setItem('bmf4_aluno_ra', raLimpo);
      const nomeExibido = data.nome || data.nome_aluno || '';
      if (nomeExibido) {
        localStorage.setItem('bmf4_aluno_nome', data.nome_aluno || nomeExibido);
        setNomeAluno(nomeExibido);
      }
      setDispositivoVinculado(true);
      playPositiveSound();
      setSuccessMsg('Presença registrada com sucesso!');
      setAbaFechada(false);
      setComprovante({
        nome: nomeExibido,
        ra: data.ra || raLimpo,
        chamadaTitulo: data.chamada_titulo || null,
        disciplinaNome: data.disciplina_nome || null,
        turmaNome: data.turma_nome || null,
        dataAula: data.data_aula || null,
        tipoAula: data.tipo_aula || null,
        horario:
          data.horario ||
          new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        laboratorio: data.laboratorio || null,
        observacoes: data.observacoes || null,
      });
    } catch (err: any) {
      playDenialSound();
      setErrorMsg(err.message || 'Erro ao registrar presença.');
    } finally {
      setLoading(false);
    }
  }, [codigo, deviceId, modoCodigo, pin, token]);

  const handleScan = (decodedText: string) => {
    setShowScanner(false);
    try {
      const url = new URL(decodedText);
      const t = url.searchParams.get('t');
      if (t) {
        setToken(t);
        const savedRa = localStorage.getItem('bmf4_aluno_ra');
        if (savedRa) {
          executarCheckin(savedRa, t);
        }
      } else {
        playDenialSound();
        setErrorMsg('QR Code inválido.');
      }
    } catch (e) {
      playDenialSound();
      setErrorMsg('Não foi possível ler o QR Code.');
    }
  };

  useEffect(() => {
    let dId = localStorage.getItem('bmf4_device_id');
    if (!dId) {
      dId = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);
      localStorage.setItem('bmf4_device_id', dId);
    }
    setDeviceId(dId);

    const savedRa = localStorage.getItem('bmf4_aluno_ra');
    const savedNome = localStorage.getItem('bmf4_aluno_nome') || '';
    if (savedRa) {
      setRa(savedRa);
      setNomeAluno(savedNome);
      setDispositivoVinculado(true);

      if (token && !autoExecutadoRef.current) {
        autoExecutadoRef.current = true;
        executarCheckin(savedRa);
      }
    }
  }, [token, executarCheckin]);

  const handleCheckinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executarCheckin(ra);
  };

  const formatarDataBr = (iso?: string | null) => {
    if (!iso) return new Date().toLocaleDateString('pt-BR');
    const parts = iso.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
  };

  const handleFecharConfirmacao = () => {
    try {
      window.close();
    } catch (e) {
      // browser may block window.close
    }
    setAbaFechada(true);
  };

  const observacoesLinhas = (comprovante?.observacoes || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const requerBiosseguranca = isBiossegurancaRequerida(
    comprovante?.tipoAula,
    comprovante?.laboratorio,
    comprovante?.observacoes
  );

  return (
    <div className="min-h-screen bg-[var(--color-bg-app)] text-[#E6EDF7] flex flex-col justify-between p-4 sm:p-6 print:bg-white print:text-black print:p-0">
      <div className="flex-1 flex items-center justify-center py-4">
        <div className="max-w-lg w-full bg-[var(--color-surface)] border border-[var(--color-primary)]/30 rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-6 relative print:bg-white print:text-black print:border-black/20 print:shadow-none">
          {abaFechada ? (
            <div className="space-y-5 py-6 text-center animate-in fade-in">
              <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-inner">
                <CheckCircle className="w-9 h-9" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold text-white">Presença Confirmada!</h2>
                <p className="text-xs text-[#8CA0BD] max-w-sm mx-auto leading-relaxed">
                  Seu registro de presença foi gravado com sucesso. Você já pode fechar esta aba ou janela do seu navegador com segurança.
                </p>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setAbaFechada(false)}
                  className="text-xs text-[var(--color-primary)] hover:underline font-semibold"
                >
                  Exibir comprovante novamente
                </button>
              </div>
            </div>
          ) : successMsg ? (
            <div className="space-y-5 py-2 text-left relative">
              {/* Botão X discreto para fechar a aba/confirmação */}
              <button
                type="button"
                onClick={handleFecharConfirmacao}
                className="absolute -top-1 -right-1 sm:top-0 sm:right-0 p-2 rounded-full bg-white/5 border border-white/10 text-[#8CA0BD] hover:text-white hover:bg-white/10 transition-colors print:hidden z-20"
                title="Fechar confirmação"
                aria-label="Fechar confirmação"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Cabeçalho de Confirmação */}
              <div className="text-center space-y-2.5 pr-8 sm:pr-0">
                <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-inner print:border print:border-emerald-600 print:text-emerald-700">
                  <CheckCircle className="w-9 h-9" />
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold uppercase tracking-wider print:text-emerald-800 print:border-emerald-700">
                  Comprovante de Presença
                </div>
                <h2 className="text-2xl font-black text-white print:text-black">Presença Registrada!</h2>
                <p className="text-emerald-300 text-xs font-medium print:text-emerald-800">{successMsg}</p>
              </div>

              {/* Dados do Aluno e da Aula */}
              <div className="bg-[var(--color-bg-header)] border border-white/10 rounded-2xl p-4 space-y-2.5 text-xs print:bg-slate-50 print:border-black/20">
                <div className="flex items-center justify-between gap-2 flex-wrap border-b border-white/10 pb-2.5 print:border-black/15">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#8CA0BD] print:text-gray-600">Estudante</div>
                    <div className="text-sm font-bold text-white print:text-black">
                      {comprovante?.nome || nomeAluno || 'Aluno'}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-wider text-[#8CA0BD] print:text-gray-600">RA</div>
                    <div className="font-mono font-bold text-emerald-400 print:text-black">{comprovante?.ra || ra}</div>
                  </div>
                </div>

                {(comprovante?.disciplinaNome || comprovante?.turmaNome || comprovante?.chamadaTitulo) && (
                  <div className="space-y-1">
                    {(comprovante.turmaNome || comprovante.disciplinaNome) && (
                      <div className="text-[#E6EDF7] print:text-black font-semibold">
                        {[comprovante.turmaNome, comprovante.disciplinaNome].filter(Boolean).join(' • ')}
                      </div>
                    )}
                    {comprovante.chamadaTitulo && (
                      <div className="text-[#8CA0BD] print:text-gray-700">
                        Tema: <span className="text-white print:text-black font-medium">{comprovante.chamadaTitulo}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center flex-wrap gap-2.5 pt-1 text-[11px] text-[#8CA0BD] print:text-gray-700">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[var(--color-primary)] print:text-black" />
                    {formatarDataBr(comprovante?.dataAula)}
                  </span>
                  {comprovante?.horario && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[var(--color-primary)] print:text-black" />
                      {comprovante.horario}
                    </span>
                  )}
                  {comprovante?.laboratorio ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold print:text-black print:border-black/30">
                      <FlaskConical className="w-3 h-3" />
                      {formatarLaboratorioLabel(comprovante.laboratorio)}
                    </span>
                  ) : comprovante?.tipoAula === 'teorica' || !requerBiosseguranca ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-sky-300 font-semibold print:text-black print:border-black/30">
                      Aula Teórica (Sala Normal)
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Aviso de Biossegurança (Exibido obrigatoriamente para Laboratório/Prática; dispensado em sala teórica normal) */}
              {requerBiosseguranca && (
                <div className="bg-amber-500/10 border border-amber-500/35 rounded-2xl p-4 space-y-2 print:bg-amber-50 print:border-amber-700/40">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider print:text-amber-900">
                    <ShieldAlert className="w-4 h-4 shrink-0 text-amber-400 print:text-amber-800" />
                    <span>Normas Obrigatórias de Biossegurança (Laboratório)</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#E6EDF7] leading-relaxed print:text-black">
                    {NORMAS_BIOSSEGURANCA_GERAIS.map((norma) => (
                      <li key={norma.titulo} className="flex items-start gap-2">
                        <span className="text-amber-400 font-bold mt-0.5 print:text-amber-800">•</span>
                        <span>
                          <strong className="text-amber-200 print:text-black">{norma.titulo}:</strong> {norma.texto}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Observações Específicas da Aula (selecionadas/digitadas pelo docente) */}
              {observacoesLinhas.length > 0 && (
                <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-2xl p-4 space-y-2 print:bg-slate-50 print:border-black/25">
                  <div className="flex items-center gap-2 text-xs font-bold text-cyan-300 uppercase tracking-wider print:text-black">
                    <ClipboardList className="w-4 h-4 shrink-0 text-cyan-400 print:text-black" />
                    <span>Observações e Orientações da Aula</span>
                  </div>
                  <div className="space-y-1 text-xs text-[#E6EDF7] leading-relaxed print:text-black">
                    {observacoesLinhas.map((linha, idx) => (
                      <p key={idx} className="whitespace-pre-wrap">
                        {linha}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1 print:hidden flex-wrap">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <Printer className="w-4 h-4 text-[var(--color-primary)]" />
                  <span>Salvar / Imprimir Comprovante</span>
                </button>
                <button
                  type="button"
                  onClick={handleFecharConfirmacao}
                  className="py-2 px-3 text-[11px] text-[#8CA0BD] hover:text-white underline transition-colors"
                >
                  Fechar janela
                </button>
              </div>
            </div>
          ) : showScanner ? (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-bold">Scanner BMF4</h2>
                <button onClick={() => setShowScanner(false)} className="p-2 hover:bg-white/10 rounded-full"><X/></button>
              </div>
              <QrScanner onScan={handleScan} />
            </div>
          ) : (
            <>
              <div className="w-16 h-16 rounded-2xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center mx-auto shadow-inner">
                <Shield className="w-8 h-8" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Medicina Uninove</h1>
                <p className="text-xs text-[#8CA0BD] mt-1">Registro de presença</p>
              </div>

              {alunaOutraTurma && (
                <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 p-3.5 rounded-xl text-xs space-y-2 text-left">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Aviso de Turma</span>
                  </div>
                  <p>{alunaOutraTurma.mensagem}</p>
                </div>
              )}

              {errorMsg && (
                <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3.5 rounded-xl text-xs flex items-center gap-2 text-left">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {!token && (
                <button
                  onClick={() => setShowScanner(true)}
                  className="w-full py-3.5 bg-white/5 border border-white/10 rounded-xl flex items-center justify-center gap-2 hover:bg-white/10 transition-colors text-xs font-semibold"
                >
                  <Camera className="w-4 h-4"/>
                  <span>Abrir Scanner Interno</span>
                </button>
              )}

              <form onSubmit={handleCheckinSubmit} className="space-y-4 text-left">
                {modoCodigo && (
                  <>
                    <input type="text" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} placeholder="Código BMF-XXXXX" className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-4 py-3 text-sm font-mono text-white placeholder-[#8CA0BD]/50" required />
                    <input type="text" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="Senha (6 dígitos)" className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-4 py-3 text-sm font-mono text-white placeholder-[#8CA0BD]/50" required />
                  </>
                )}
                <input type="text" value={ra} onChange={(e) => setRa(e.target.value)} placeholder="Digite seu RA (Matrícula)" className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-[#8CA0BD]/50 font-mono" required />
                <button type="submit" disabled={loading} className="w-full py-3.5 bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-white font-bold rounded-xl shadow-lg disabled:opacity-50 text-sm">
                  {loading ? 'Validando...' : 'Confirmar Presença'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Footer LGPD notice */}
      <div className="max-w-lg mx-auto w-full text-center text-xs text-[#8CA0BD] pb-2 space-y-1 print:hidden">
        <p className="leading-relaxed">
          Os dados (nome, RA, presença e atestados) são usados apenas para controle de frequência da disciplina e acessados somente pelos docentes autorizados.{' '}
          <button
            type="button"
            onClick={() => setShowPrivacyModal(true)}
            className="text-[var(--color-primary)] hover:underline font-semibold"
          >
            Política de privacidade
          </button>
        </p>
      </div>

      {/* Modal Política de Privacidade */}
      {showPrivacyModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[70] flex items-center justify-center p-4 print:hidden">
          <div className="bg-[#0F1B33] border border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl text-[#E6EDF7] space-y-4 text-left">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-base font-bold text-white">Política de Privacidade (LGPD)</h2>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="p-1.5 text-[#8CA0BD] hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs text-[#8CA0BD] leading-relaxed max-h-80 overflow-y-auto pr-1">
              <div>
                <b className="text-white block mb-1">1. Dados Coletados</b>
                Nome completo, número de matrícula (RA), registros de presença em aulas (com data, período e dispositivo) e atestados médicos enviados.
              </div>
              <div>
                <b className="text-white block mb-1">2. Finalidade do Tratamento</b>
                Controle acadêmico de frequência, homologação de justificativas de ausência e acompanhamento de atividades práticas e teóricas da disciplina.
              </div>
              <div>
                <b className="text-white block mb-1">3. Compartilhamento e Acesso</b>
                Os dados são acessados exclusivamente pelos professores responsáveis pela disciplina e administradores do sistema em ambiente seguro. Não há comercialização ou compartilhamento com terceiros.
              </div>
              <div>
                <b className="text-white block mb-1">4. Retenção dos Dados</b>
                Os registros são mantidos durante o período letivo correspondente e arquivados conforme as normas institucionais aplicáveis.
              </div>
              <div>
                <b className="text-white block mb-1">5. Contato do Responsável</b>
                Para dúvidas ou solicitações sobre privacidade e dados pessoais, entre em contato com a coordenação através do e-mail: <span className="text-[var(--color-primary)] font-medium">coordenacao@uninove.br</span>.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPrivacyModal(false)}
              className="w-full py-2.5 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs shadow-md hover:opacity-95 transition-opacity"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

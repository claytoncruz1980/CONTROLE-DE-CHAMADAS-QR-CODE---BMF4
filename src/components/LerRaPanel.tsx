import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Camera, X, CheckCircle, AlertTriangle, UserPlus, Volume2, VolumeX } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { supabase } from '../lib/supabase';
import { useToast } from './ToastProvider';
import { useConfirm } from './ConfirmProvider';
import { Chamada, Professor } from '../types/db';
import { playDenialSound, playPositiveSound } from '../lib/sound';

interface Props {
  chamada: Chamada;
  periodo: '1a' | '2a' | 'integral';
  professorLogado: Professor;
  soundEnabled: boolean;
  onClose: () => void;
  onRefresh: () => void;
}

interface Leitura {
  id: string;
  nome: string;
  ra: string;
  hora: string;
  resultado: 'ok' | 'ja_presente' | 'fora_da_turma' | 'ra_inexistente' | 'erro';
  mensagem?: string;
  alunoId?: string;
}

export const LerRaPanel: React.FC<Props> = ({ chamada, periodo, professorLogado, soundEnabled, onClose, onRefresh }) => {
  const { toast } = useToast();
  const { confirmar } = useConfirm();
  const [ra, setRa] = useState('');
  const [leituras, setLeituras] = useState<Leitura[]>([]);
  const [cameraAtiva, setCameraAtiva] = useState(false);
  const [cameraMinimizada, setCameraMinimizada] = useState(false);
  const [contador, setContador] = useState({ presentes: 0, total: 0 });
  const [alunoForaModal, setAlunoForaModal] = useState<{ ra: string; alunoId?: string; nome?: string } | null>(null);
  const [ultimoFeedback, setUltimoFeedback] = useState<{
    tipo: 'ok' | 'ja_presente' | 'fora_da_turma' | 'ra_inexistente' | 'erro';
    titulo: string;
    mensagem: string;
    nome?: string;
    ra: string;
    hora: string;
  } | null>(null);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastReadRef = useRef<{ ra: string; time: number }>({ ra: '', time: 0 });
  const bufferRef = useRef<string>('');

  const playSound = useCallback((tipo: 'sucesso' | 'aviso' | 'erro') => {
    if (!soundEnabled) return;
    if (tipo === 'sucesso') {
      playPositiveSound();
    } else {
      playDenialSound();
    }
  }, [soundEnabled]);

  const registrar = useCallback(async (p_ra: string) => {
    const limpo = (p_ra || '').trim();
    if (!limpo) return;

    const agora = Date.now();
    if (limpo === lastReadRef.current.ra && agora - lastReadRef.current.time < 3000) {
      return; // Evita leitura repetida em menos de 3s
    }
    lastReadRef.current = { ra: limpo, time: agora };
    setRa('');

    // Validação da etapa
    if (chamada.etapa === 'encerrada') {
      playSound('erro');
      setUltimoFeedback({ tipo: 'erro', titulo: 'ERRO', mensagem: 'Aula encerrada.', ra: limpo, hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) });
      return;
    }
    if (chamada.etapa === 'intervalo') {
      playSound('aviso');
      setUltimoFeedback({ tipo: 'erro', titulo: 'INTERVALO', mensagem: 'Aguarde o professor abrir a 2ª chamada.', ra: limpo, hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) });
      return;
    }

    try {
      const { data, error } = await supabase.rpc('registrar_presenca_professor', {
        p_chamada_id: chamada.id,
        p_periodo: periodo, // Passa 'integral' diretamente
        p_ra: limpo
      });

      if (error) throw error;
      const res = data as any;

      if (!res || !res.codigo) {
        throw new Error('Resposta inválida do servidor.');
      }

      const horaStr = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      if (res.codigo === 'ok') {
        playSound('sucesso');
        setUltimoFeedback({
          tipo: 'ok',
          titulo: 'PRESENÇA CONFIRMADA!',
          mensagem: res.mensagem || 'Presença registrada com sucesso.',
          nome: res.nome || limpo,
          ra: limpo,
          hora: horaStr,
        });
        setLeituras(prev => [{
          id: Math.random().toString(),
          nome: res.nome || limpo,
          ra: limpo,
          hora: horaStr,
          resultado: 'ok',
          mensagem: res.mensagem
        }, ...prev]);
        onRefresh();
      } else if (res.codigo === 'ja_presente') {
        playSound('aviso');
        setUltimoFeedback({
          tipo: 'ja_presente',
          titulo: 'JÁ REGISTRADO ANTERIORMENTE',
          mensagem: res.mensagem,
          nome: res.nome || limpo,
          ra: limpo,
          hora: horaStr,
        });
        setLeituras(prev => [{
          id: Math.random().toString(),
          nome: res.nome || limpo,
          ra: limpo,
          hora: horaStr,
          resultado: 'ja_presente',
          mensagem: res.mensagem
        }, ...prev]);
      } else if (res.codigo === 'fora_da_turma') {
        playSound('erro');
        setUltimoFeedback({
          tipo: 'fora_da_turma',
          titulo: 'ALUNO FORA DESTA TURMA',
          mensagem: res.mensagem,
          nome: res.nome,
          ra: limpo,
          hora: horaStr,
        });
        setAlunoForaModal({ ra: limpo, alunoId: res.aluno_id, nome: res.nome });
      } else if (res.codigo === 'ra_inexistente') {
        playSound('erro');
        setUltimoFeedback({
          tipo: 'ra_inexistente',
          titulo: 'RA NÃO ENCONTRADO',
          mensagem: res.mensagem,
          ra: limpo,
          hora: horaStr,
        });
        setAlunoForaModal({ ra: limpo });
      } else {
        playSound('erro');
        setUltimoFeedback({
          tipo: 'erro',
          titulo: 'NÃO FOI POSSÍVEL REGISTRAR',
          mensagem: res.mensagem || 'Verifique o status da chamada.',
          ra: limpo,
          hora: horaStr,
        });
      }
    } catch (err: any) {
      playSound('erro');
      setUltimoFeedback({
        tipo: 'erro',
        titulo: 'ERRO AO PROCESSAR',
        mensagem: err.message || 'Erro ao processar leitura.',
        ra: limpo,
        hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      });
    }
  }, [chamada.id, periodo, playSound, onRefresh]);

  // Carregar contador
  useEffect(() => {
    const fetchContador = async () => {
      const { data } = await supabase.from('presencas')
        .select('aluno_id')
        .eq('chamada_id', chamada.id)
        .eq('periodo', periodo === 'integral' ? '1a' : periodo)
        .eq('status', 'presente');

      const total = await supabase.from('turma_alunos')
        .select('aluno_id', { count: 'exact' })
        .eq('turma_id', chamada.turma_id);

      setContador({
        presentes: new Set((data || []).map((p: any) => p.aluno_id)).size,
        total: total.count || 0
      });
    };
    fetchContador();
  }, [chamada.id, chamada.turma_id, periodo, leituras]);

  // Captura global de teclado (Leitor USB/Bluetooth externo)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === 'Enter') {
        if (bufferRef.current.length > 0) {
          registrar(bufferRef.current);
          bufferRef.current = '';
        }
      } else if (e.key.length === 1) {
        bufferRef.current += e.key;
        setTimeout(() => { bufferRef.current = ''; }, 100);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [registrar]);

  // Inicializar Câmera Html5Qrcode
  useEffect(() => {
    if (chamada.status === 'encerrada' || cameraMinimizada) return;

    let isMounted = true;
    const timer = setTimeout(async () => {
      try {
        const scanner = new Html5Qrcode("reader");
        scannerRef.current = scanner;

        if (!isMounted) return;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 15, qrbox: { width: 250, height: 250 } },
          (decodedText) => registrar(decodedText),
          () => {}
        );
        if (isMounted) setCameraAtiva(true);
      } catch (err) {
        console.error('Erro ao iniciar câmera:', err);
      }
    }, 150);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      try {
        if (scannerRef.current && (scannerRef.current as any).isScanning) {
          scannerRef.current.stop().catch(() => {});
        }
      } catch (e) {}
    };
  }, [registrar, chamada.status, cameraMinimizada]);

  const handleCadastrarVincular = async () => {
    if (!alunoForaModal) return;
    try {
      const { data, error } = await supabase.rpc('adicionar_aluno_turma_e_registrar', {
        p_chamada_id: chamada.id,
        p_turma_id: chamada.turma_id,
        p_ra: alunoForaModal.ra,
        p_nome: alunoForaModal.nome || `Aluno RA ${alunoForaModal.ra}`,
        p_periodo: periodo
      });
      if (error) throw error;
      toast('success', 'Sucesso', 'Aluno cadastrado/vinculado e presença registrada!');
      setAlunoForaModal(null);
      onRefresh();
    } catch (err: any) {
      toast('error', 'Erro', err.message || 'Erro ao cadastrar aluno.');
    }
  };

  const handleIgnorarAlerta = async () => {
    try {
      await supabase.from('presenca_alertas')
        .update({ resolvido: true })
        .eq('chamada_id', chamada.id)
        .eq('ra', alunoForaModal?.ra);
      setAlunoForaModal(null);
    } catch (err) {}
  };

  return (
    <div className="fixed inset-0 z-50 bg-[var(--color-bg-app)] p-4 flex flex-col gap-4 overflow-y-auto pb-40">
      <div className="flex justify-between items-center bg-[var(--color-surface)] p-4 rounded-2xl border border-white/10 shrink-0">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            Leitor Moderno de RA
            {chamada.status !== 'encerrada' && (
              <button
                type="button"
                onClick={() => setCameraMinimizada(!cameraMinimizada)}
                className="text-[10px] font-medium px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[#8CA0BD] hover:text-white transition-colors"
              >
                {cameraMinimizada ? '📷 Mostrar Câmera' : '📷 Ocultar Câmera'}
              </button>
            )}
          </h2>
          <p className="text-xs text-[#8CA0BD]">Presentes: <span className="text-emerald-400 font-bold">{contador.presentes}</span> / {contador.total} alunos</p>
        </div>
        <button onClick={onClose} className="p-2.5 bg-white/5 hover:bg-white/10 text-white rounded-xl transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>

      {chamada.pausada && (
        <div className="bg-amber-500/20 border border-amber-500/30 text-amber-400 p-3 rounded-xl text-xs font-medium shrink-0">
          Chamada pausada — alunos bloqueados, você ainda pode registrar.
        </div>
      )}

      {/* Banner de Feedback em Destaque (Ultra Legível no Celular - Sticky Top) */}
      {ultimoFeedback && (
        <div
          className={`sticky top-2 z-50 p-4 rounded-2xl border-2 shadow-2xl flex items-start gap-3.5 transition-all animate-bounce shrink-0 ${
            ultimoFeedback.tipo === 'ok'
              ? 'bg-[#05291d] border-emerald-400 text-white'
              : ultimoFeedback.tipo === 'ja_presente'
              ? 'bg-[#291703] border-amber-400 text-white'
              : 'bg-[#2b080e] border-red-500 text-white'
          }`}
        >
          <div className="shrink-0 mt-0.5">
            {ultimoFeedback.tipo === 'ok' ? (
              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/40">
                <CheckCircle className="w-5 h-5" />
              </div>
            ) : (
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center border border-amber-500/40">
                <AlertTriangle className="w-5 h-5" />
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[11px] font-black uppercase tracking-wider ${
                ultimoFeedback.tipo === 'ok' ? 'text-emerald-300' : ultimoFeedback.tipo === 'ja_presente' ? 'text-amber-300' : 'text-red-300'
              }`}>
                {ultimoFeedback.titulo}
              </span>
              <span className="text-[11px] font-mono text-white/60">{ultimoFeedback.hora}</span>
            </div>
            {ultimoFeedback.nome && (
              <div className="text-base sm:text-lg font-black text-white mt-0.5 truncate">
                {ultimoFeedback.nome}
              </div>
            )}
            <div className="text-xs sm:text-sm text-white/95 font-medium mt-1 leading-relaxed">
              {ultimoFeedback.mensagem}
            </div>
          </div>
          <button
            onClick={() => setUltimoFeedback(null)}
            className="p-1.5 text-white/60 hover:text-white rounded-lg hover:bg-white/10 active:scale-95 transition-all"
            title="Fechar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Alerta modal para aluno fora da turma / inexistente */}
      {alunoForaModal && (
        <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[var(--color-surface)] border border-amber-500/40 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-amber-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-white">Atenção: RA não vinculado</h3>
            </div>
            <p className="text-xs text-[#8CA0BD]">
              O RA <b className="text-white font-mono">{alunoForaModal.ra}</b> {alunoForaModal.alunoId ? 'não pertence a esta turma.' : 'não está cadastrado no sistema.'} Deseja cadastrar/vincular e registrar a presença agora?
            </p>
            <div className="flex gap-2 pt-2">
              <button
                onClick={handleCadastrarVincular}
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" /> Cadastrar & Registrar
              </button>
              <button
                onClick={handleIgnorarAlerta}
                className="py-2.5 px-4 rounded-xl bg-white/5 text-white font-medium text-xs hover:bg-white/10"
              >
                Ignorar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Câmera com opção de minimizar para liberar espaço para o teclado virtual */}
      {chamada.status === 'encerrada' ? (
        <div className="flex-1 bg-[var(--color-surface)] rounded-3xl p-8 flex items-center justify-center text-center text-[#8CA0BD] border border-white/10 shrink-0">
          Chamada encerrada. Câmera e leituras bloqueadas.
        </div>
      ) : cameraMinimizada ? (
        <div className="bg-[var(--color-surface)] px-4 py-2.5 rounded-2xl border border-white/10 flex items-center justify-between text-xs text-[#8CA0BD] shrink-0">
          <span>📷 Câmera oculta para otimizar espaço de digitação.</span>
          <button
            type="button"
            onClick={() => setCameraMinimizada(false)}
            className="px-3 py-1 bg-white/10 hover:bg-white/20 text-white rounded-lg font-bold"
          >
            Exibir Câmera
          </button>
        </div>
      ) : (
        <div className="bg-[var(--color-surface)] rounded-3xl p-3 border border-white/10 relative overflow-hidden flex flex-col items-center justify-center shrink-0">
          <div id="reader" className="w-full max-w-xs sm:max-w-sm rounded-2xl overflow-hidden max-h-[200px] sm:max-h-[260px]" />
          {!cameraAtiva && (
            <div className="text-[11px] text-[#8CA0BD] mt-2">Iniciando câmera... Utilize também o leitor USB ou digitação abaixo.</div>
          )}
        </div>
      )}

      {/* Input manual */}
      <div className="bg-[var(--color-surface)] p-4 rounded-3xl border border-white/10 space-y-3 shrink-0 shadow-lg">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            autoFocus
            value={ra}
            onChange={(e) => setRa(e.target.value)}
            onFocus={() => setCameraMinimizada(true)}
            onKeyDown={(e) => e.key === 'Enter' && registrar(ra)}
            placeholder="Digite o RA e pressione Enter..."
            disabled={chamada.status === 'encerrada'}
            className="flex-1 bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-[#8CA0BD] focus:outline-none focus:border-[var(--color-primary)] font-mono"
          />
          <button
            type="button"
            onClick={() => registrar(ra)}
            disabled={chamada.status === 'encerrada' || !ra.trim()}
            className="py-3 px-6 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs disabled:opacity-50 hover:opacity-95 transition-all"
          >
            Registrar
          </button>
        </div>
      </div>

      {/* Últimas leituras */}
      <div className="bg-[var(--color-surface)] p-4 rounded-3xl border border-white/10 space-y-3 flex-1 overflow-y-auto">
        <div className="text-xs font-bold text-[#8CA0BD] uppercase tracking-wider">Últimas Leituras nesta Sessão</div>
        <div className="space-y-2">
          {leituras.length === 0 ? (
            <div className="text-xs text-[#8CA0BD] text-center py-6">Nenhuma leitura realizada ainda.</div>
          ) : (
            leituras.map(l => (
              <div key={l.id} className="flex items-center justify-between bg-[var(--color-bg-header)] p-3 rounded-xl border border-white/5 text-xs">
                <div>
                  <div className="font-bold text-white">{l.nome} <span className="font-mono text-[#8CA0BD]">({l.ra})</span></div>
                  <div className="text-[11px] text-[#8CA0BD]">{l.mensagem || (l.resultado === 'ok' ? 'Presença confirmada' : 'Aviso')}</div>
                </div>
                <div className="text-right">
                  <div className={`font-bold ${l.resultado === 'ok' ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {l.resultado === 'ok' ? 'OK' : 'Já Presente'}
                  </div>
                  <div className="text-[10px] text-[#8CA0BD] font-mono">{l.hora}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

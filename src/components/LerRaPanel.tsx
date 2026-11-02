import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Camera, Zap, X, AlertTriangle, CheckCircle, RotateCcw, Smartphone, Trash2 } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { supabase } from '../lib/supabase';
import { useToast } from './ToastProvider';
import { useConfirm } from './ConfirmProvider';

interface Props {
  chamadaId: string;
  turmaId: string;
  onClose: () => void;
  onRefresh: () => void;
}

interface Leitura {
  id: string;
  nome: string;
  ra: string;
  hora: string;
  resultado: 'ok' | 'ja_presente' | 'erro';
}

export const LerRaPanel: React.FC<Props> = ({ chamadaId, turmaId, onClose, onRefresh }) => {
  const { toast } = useToast();
  const { confirmar } = useConfirm();
  const [ra, setRa] = useState('');
  const [leituras, setLeituras] = useState<Leitura[]>([]);
  const [cameraAtiva, setCameraAtiva] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastReadRef = useRef<{ ra: string; time: number }>({ ra: '', time: 0 });

  const registrar = useCallback(async (p_ra: string, p_periodo: '1a' | '2a' | 'integral' = '1a') => {
    if (Date.now() - lastReadRef.current.time < 3000 && p_ra === lastReadRef.current.ra) return;

    try {
      const { data, error } = await supabase.rpc('registrar_presenca_professor', {
        p_chamada_id: chamadaId,
        p_periodo,
        p_ra: p_ra
      });

      if (error) throw error;

      lastReadRef.current = { ra: p_ra, time: Date.now() };
      
      if (typeof navigator.vibrate === 'function') navigator.vibrate(100);

      if (!data.ok) {
        if (data.codigo === 'fora_da_turma' || data.codigo === 'ra_inexistente') {
          const res = await confirmar({
            titulo: 'Aluno não encontrado ou fora da turma',
            mensagem: `${data.mensagem}. Deseja cadastrar/adicionar e registrar presença?`,
            confirmarTexto: 'Cadastrar e Registrar',
            cancelarTexto: 'Cancelar',
            tom: 'aviso',
          });
          if (res) {
            const { data: dataCad, error: errCad } = await supabase.rpc('adicionar_aluno_turma_e_registrar', {
                p_chamada_id: chamadaId,
                p_periodo,
                p_ra: p_ra,
                p_nome: data.nome || 'Aluno Cadastrado'
            });
            if(errCad) throw errCad;
            toast('success', 'Sucesso', 'Aluno cadastrado e presença registrada.');
            setLeituras(prev => [{ id: Date.now().toString(), nome: data.nome || 'Aluno', ra: p_ra, hora: new Date().toLocaleTimeString(), resultado: 'ok' }, ...prev.slice(0, 9)]);
          }
          return;
        }
        if (data.codigo === 'ja_presente') {
            toast('warning', 'Já presente', data.mensagem);
            setLeituras(prev => [{ id: Date.now().toString(), nome: data.nome_aluno || 'Aluno', ra: p_ra, hora: new Date().toLocaleTimeString(), resultado: 'ja_presente' }, ...prev.slice(0, 9)]);
            return;
        }
        toast('error', 'Erro', data.mensagem);
        return;
      }

      toast('success', 'Presença registrada', `${data.nome_aluno} (RA ${data.ra})`);
      setLeituras(prev => [{ id: Date.now().toString(), nome: data.nome_aluno, ra: p_ra, hora: new Date().toLocaleTimeString(), resultado: 'ok' }, ...prev.slice(0, 9)]);
      setRa('');
      inputRef.current?.focus();
    } catch (err: any) {
      toast('error', 'Erro ao registrar', err.message);
    }
  }, [chamadaId, toast, confirmar]);

  useEffect(() => {
    const scanner = new Html5Qrcode("reader");
    scannerRef.current = scanner;

    const startCamera = async () => {
        try {
            await scanner.start(
                { facingMode: "environment" },
                { fps: 15, qrbox: { width: 250, height: 250 } },
                (decodedText) => registrar(decodedText),
                (errorMessage) => { /* ignora erros de leitura */ }
            );
            setCameraAtiva(true);
        } catch (err) {
            console.error(err);
            toast('error', 'Erro Câmera', 'Não foi possível acessar a câmera.');
        }
    };

    startCamera();

    return () => {
        scanner.stop().catch(console.error);
    };
  }, [registrar, toast]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-[var(--color-bg-app)] p-4 flex flex-col gap-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold text-white">Ler RA</h2>
        <button onClick={onClose} className="p-2 bg-white/5 rounded-full"><X/></button>
      </div>
      
      <div className="flex-1 bg-[var(--color-surface)] rounded-3xl p-4 border border-white/10 overflow-hidden">
         <div id="reader" className="w-full h-full rounded-2xl overflow-hidden" />
      </div>

      <div className="bg-[var(--color-surface)] p-4 rounded-3xl border border-white/10 space-y-4">
        <input
          ref={inputRef}
          value={ra}
          onChange={(e) => setRa(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && registrar(ra)}
          placeholder="Digite o RA e dê Enter"
          inputMode="numeric"
          className="w-full bg-[var(--color-bg-header)] rounded-xl p-4 text-white font-bold"
        />
        <button onClick={() => registrar(ra)} className="w-full py-4 bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold rounded-xl">
            Registrar Manualmente
        </button>
      </div>

      <div className="bg-[var(--color-surface)] p-4 rounded-3xl border border-white/10">
        <h3 className="text-white font-bold mb-2">Últimas Leituras</h3>
        <div className="space-y-2">
            {leituras.map(l => (
                <div key={l.id} className="flex justify-between items-center p-2 bg-white/5 rounded-lg text-sm">
                    <span className="text-white truncate">{l.nome} ({l.ra})</span>
                    <span className="text-[#8CA0BD]">{l.hora}</span>
                </div>
            ))}
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Camera, Zap, X, AlertTriangle, CheckCircle, RotateCcw, Smartphone, Trash2 } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { supabase } from '../lib/supabase';
import { useToast } from './ToastProvider';
import { useConfirm } from './ConfirmProvider';
import { Chamada, Professor } from '../types/db';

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
  resultado: 'ok' | 'ja_presente' | 'erro';
}

export const LerRaPanel: React.FC<Props> = ({ chamada, periodo, professorLogado, soundEnabled, onClose, onRefresh }) => {
  const { toast } = useToast();
  const { confirmar } = useConfirm();
  const [ra, setRa] = useState('');
  const [leituras, setLeituras] = useState<Leitura[]>([]);
  const [cameraAtiva, setCameraAtiva] = useState(false);
  const [contador, setContador] = useState({ presentes: 0, total: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastReadRef = useRef<{ ra: string; time: number }>({ ra: '', time: 0 });
  const registrar = useCallback(async (p_ra: string) => {
    // ... (código existente da função)
  }, [chamada.id, chamada.status, periodo, soundEnabled, toast, confirmar]);

  const bufferRef = useRef<string>('');

  // Contador de presentes / total
  useEffect(() => {
    const fetchContador = async () => {
        const { data, error } = await supabase.from('presencas')
            .select('aluno_id', { count: 'exact' })
            .eq('chamada_id', chamada.id)
            .eq('periodo', periodo === 'integral' ? '1a' : periodo)
            .eq('status', 'presente');
        
        const total = await supabase.from('turma_alunos')
            .select('aluno_id', { count: 'exact' })
            .eq('turma_id', chamada.turma_id);

        setContador({ 
            presentes: data?.length || 0, 
            total: total.count || 0 
        });
    };
    fetchContador();
  }, [chamada.id, chamada.turma_id, periodo, leituras]);

  // Captura global de teclado (Leitor USB/Bluetooth)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Enter') {
            if (bufferRef.current.length > 0) {
                registrar(bufferRef.current);
                bufferRef.current = '';
            }
        } else if (e.key.length === 1) {
            bufferRef.current += e.key;
            setTimeout(() => bufferRef.current = '', 100); // Buffer curto
        }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [registrar]);

  useEffect(() => {
    if (chamada.status === 'encerrada') return;
    const scanner = new Html5Qrcode("reader");
    scannerRef.current = scanner;

    const startCamera = async () => {
        try {
            // Tenta usar BarcodeDetector nativo se disponível
            const config = {
                fps: 15,
                qrbox: { width: 250, height: 250 },
                formatsToSupport: ['qr_code', 'code_128', 'ean_13']
            };
            await scanner.start(
                { facingMode: "environment" },
                config,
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
  }, [registrar, toast, chamada.status]);

  return (
    <div className="fixed inset-0 z-50 bg-[var(--color-bg-app)] p-4 flex flex-col gap-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold text-white">Ler RA ({contador.presentes}/{contador.total})</h2>
        <button onClick={onClose} className="p-2 bg-white/5 rounded-full"><X/></button>
      </div>
      
      {chamada.pausada && (
          <div className="bg-amber-500/20 border border-amber-500/30 text-amber-400 p-4 rounded-2xl text-sm font-medium">
            Chamada pausada — alunos bloqueados, você ainda pode registrar.
          </div>
      )}

      {chamada.status === 'encerrada' ? (
          <div className="flex-1 flex items-center justify-center text-[#8CA0BD]">Chamada encerrada.</div>
      ) : (
          <div className="flex-1 bg-[var(--color-surface)] rounded-3xl p-4 border border-white/10 overflow-hidden">
            <div id="reader" className="w-full h-full rounded-2xl overflow-hidden" />
          </div>
      )}

      <div className="bg-[var(--color-surface)] p-4 rounded-3xl border border-white/10 space-y-4">
        <input
          ref={inputRef}
          value={ra}
          onChange={(e) => setRa(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && registrar(ra)}
          placeholder="Digite o RA e dê Enter"
          inputMode="numeric"
          className="w-full bg-[var(--color-bg-header)] rounded-xl p-4 text-white font-bold"
          disabled={chamada.status === 'encerrada'}
        />
        <button onClick={() => registrar(ra)} className="w-full py-4 bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold rounded-xl" disabled={chamada.status === 'encerrada'}>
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

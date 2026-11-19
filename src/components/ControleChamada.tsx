import React, { useState } from 'react';
import { Play, Pause, Lock, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { dbOps } from '../data/repository';
import { useToast } from './ToastProvider';
import { useConfirm } from './ConfirmProvider';
import { Chamada, Professor, Presenca, Aluno, Atestado } from '../types/db';

interface Props {
  chamada: Chamada;
  professor: Professor;
  presencas: Presenca[];
  alunos: Aluno[];
  atestados: Atestado[];
  turmaAlunos: { aluno_id: string }[];
  onRefresh: () => void;
  onEncerrarPrimeira: () => void;
  onEncerrarDefinitivo: () => void;
  onAbrirSegunda: () => void;
}

export const ControleChamada: React.FC<Props> = ({ 
  chamada, professor, presencas, alunos, atestados, turmaAlunos, onRefresh, onEncerrarPrimeira, onEncerrarDefinitivo, onAbrirSegunda
}) => {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  if (!chamada || !professor) return null;
  if (chamada.etapa === 'encerrada' || chamada.status === 'encerrada') return null;

  const isDono = chamada.professor_id === professor.id;
  const podeControlar = isDono || professor.papel === 'admin';

  const handlePausar = async () => {
    setLoading(true);
    try {
      const novoEstado = !chamada.pausada;
      await dbOps.pausarChamada(chamada.id, novoEstado);
      toast('success', 'Sucesso', novoEstado ? 'Chamada pausada.' : 'Chamada retomada.');
      onRefresh();
    } catch (err: any) {
      toast('error', 'Erro', err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!podeControlar) {
    return (
      <div className="flex items-center gap-2 p-3 bg-white/5 rounded-xl text-xs text-[#8CA0BD]">
        <Lock size={14} /> Status: {chamada.etapa}
      </div>
    );
  }

  const isIntegral = chamada.formato === 'integral' || chamada.tipo_aula === 'atividade';

  return (
    <div className="flex flex-wrap gap-2">
      <button
        onClick={handlePausar}
        disabled={loading}
        className={`flex items-center gap-2 py-2 px-4 rounded-xl font-bold text-xs ${
          chamada.pausada 
            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
            : 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
        } disabled:opacity-50`}
      >
        {chamada.pausada ? <Play size={14} /> : <Pause size={14} />}
        {chamada.pausada ? 'Retomar' : 'Pausar'}
      </button>

      {isIntegral ? (
        <button
          onClick={onEncerrarDefinitivo}
          className="flex items-center gap-2 py-2 px-4 rounded-xl font-bold text-xs bg-red-600 text-white shadow-md hover:bg-red-700 transition-colors"
        >
          <Lock size={14} /> Encerrar Chamada Integral
        </button>
      ) : (
        <>
          {chamada.etapa === 'p1_aberta' && (
            <button
              onClick={onEncerrarPrimeira}
              className="flex items-center gap-2 py-2 px-4 rounded-xl font-bold text-xs bg-red-500/10 text-red-400 border border-red-500/30"
            >
              <Lock size={14} /> Encerrar 1ª Aula
            </button>
          )}

          {chamada.etapa === 'intervalo' && (
            <>
              <button
                onClick={onAbrirSegunda}
                className="flex items-center gap-2 py-2.5 px-5 rounded-xl font-bold text-xs bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30 hover:bg-emerald-400 transition-all animate-pulse"
              >
                <Play size={15} className="animate-bounce" /> Abrir 2ª Chamada
              </button>
              <button
                onClick={onEncerrarDefinitivo}
                className="flex items-center gap-2 py-2 px-4 rounded-xl font-bold text-xs bg-red-600 text-white shadow-md hover:bg-red-700 transition-colors"
              >
                <Lock size={14} /> Encerrar Aula
              </button>
            </>
          )}

          {chamada.etapa === 'p2_aberta' && (
            <button
              onClick={onEncerrarDefinitivo}
              className="flex items-center gap-2 py-2 px-4 rounded-xl font-bold text-xs bg-red-600 text-white"
            >
              <Lock size={14} /> Encerrar Aula
            </button>
          )}
        </>
      )}
    </div>
  );
};

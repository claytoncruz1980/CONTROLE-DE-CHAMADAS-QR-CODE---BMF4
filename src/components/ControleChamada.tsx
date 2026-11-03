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
  onEncerrarSuccess?: () => void;
}

export const ControleChamada: React.FC<Props> = ({ chamada, professor, presencas, alunos, atestados, turmaAlunos, onRefresh, onEncerrarSuccess }) => {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const { confirmar } = useConfirm();

  if (!chamada || !professor) return null;

  const isDono = chamada.professor_id === professor.id;
  // Simplificação: apenas admin/dono controlam
  const podeControlar = isDono || professor.papel === 'admin';

  const handlePausar = async () => {
    setLoading(true);
    try {
      await dbOps.pausarChamada(chamada.id, !chamada.pausada);
      toast('success', 'Sucesso', chamada.pausada ? 'Chamada retomada.' : 'Chamada pausada.');
      onRefresh();
    } catch (err: any) {
      toast('error', 'Erro', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEncerrar = async () => {
    // Cálculo do resumo
    const presentes1a = presencas.filter(p => p.chamada_id === chamada.id && p.periodo === '1a' && p.status === 'presente').length;
    const presentes2a = presencas.filter(p => p.chamada_id === chamada.id && p.periodo === '2a' && p.status === 'presente').length;
    const justificadas = presencas.filter(p => p.chamada_id === chamada.id && p.status === 'justificada').length;
    const totalAlunos = turmaAlunos.length;
    const faltas1a = Math.max(0, totalAlunos - presentes1a);
    const faltas2a = Math.max(0, totalAlunos - presentes2a);

    const resumoMensagem = `Resumo antes de encerrar:
    1ª Aula: ${presentes1a} presentes, ${faltas1a} faltas.
    2ª Aula: ${presentes2a} presentes, ${faltas2a} faltas.
    Justificadas: ${justificadas}.
    
    Esta ação não pode ser desfeita. Deseja encerrar?`;

    const ok = await confirmar({
      titulo: 'Encerrar Chamada',
      mensagem: resumoMensagem,
      tom: 'perigo',
      confirmarTexto: 'Encerrar agora'
    });

    if (!ok) return;

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('encerrar_chamada', { p_chamada_id: chamada.id });
      if (error) throw error;
      toast('success', 'Chamada encerrada', `Resumo: 1a:${data.presentes_1a}/${data.faltas_1a}, 2a:${data.presentes_2a}/${data.faltas_2a}.`);
      onRefresh();
      if (onEncerrarSuccess) {
        onEncerrarSuccess();
      }
    } catch (err: any) {
      toast('error', 'Erro', err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!podeControlar) {
    return (
      <div className="flex items-center gap-2 p-3 bg-white/5 rounded-xl text-xs text-[#8CA0BD]">
        <Lock size={14} /> Status: {chamada.status === 'aberta' ? (chamada.pausada ? 'Pausada' : 'Aberta') : 'Encerrada'}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button
        onClick={handlePausar}
        disabled={loading || chamada.status === 'encerrada'}
        className={`flex items-center gap-2 py-2 px-4 rounded-xl font-bold text-xs ${
          chamada.pausada 
            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
            : 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
        } disabled:opacity-50`}
      >
        {chamada.pausada ? <Play size={14} /> : <Pause size={14} />}
        {chamada.pausada ? 'Retomar' : 'Pausar'}
      </button>

      <button
        onClick={handleEncerrar}
        disabled={loading || chamada.status === 'encerrada'}
        className="flex items-center gap-2 py-2 px-4 rounded-xl font-bold text-xs bg-red-500/10 text-red-400 border border-red-500/30 disabled:opacity-50"
      >
        <Lock size={14} /> Encerrar
      </button>
    </div>
  );
};

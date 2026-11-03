import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { AlertCircle, Trash2, CheckCircle } from 'lucide-react';
import { useToast } from './ToastProvider';
import { useConfirm } from './ConfirmProvider';

interface Props {
  chamadaId: string;
}

interface Alerta {
  id: string;
  ra: string;
  motivo: 'fora_da_turma' | 'ra_inexistente';
}

export const AlertasPresenca: React.FC<Props> = ({ chamadaId }) => {
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const { toast } = useToast();
  const { confirmar } = useConfirm();

  useEffect(() => {
    const channel = supabase.channel('realtime:presenca_alertas')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'presenca_alertas', filter: `chamada_id=eq.${chamadaId}` }, (payload: any) => {
            setAlertas(prev => [...prev, payload.new as Alerta]);
            toast('info', 'Novo Alerta', `Tentativa com RA ${payload.new.ra}`);
        })
        .subscribe();
    
    // Buscar pendentes
    supabase.from('presenca_alertas').select('*').eq('chamada_id', chamadaId).eq('resolvido', false)
        .then(({ data }: { data: any }) => setAlertas(data || []));

    return () => { supabase.removeChannel(channel); };
  }, [chamadaId, toast]);

  const resolver = async (alerta: Alerta, cadastrar: boolean) => {
    if (cadastrar) {
        const res = await confirmar({ titulo: 'Cadastrar Aluno', mensagem: `Cadastrar aluno com RA ${alerta.ra}?`, tom: 'info' });
        if (!res) return;
        await supabase.rpc('adicionar_aluno_turma_e_registrar', { p_chamada_id: chamadaId, p_ra: alerta.ra, p_nome: 'Aluno Manual', p_periodo: '1a' });
    }
    await supabase.rpc('ignorar_alerta_presenca', { p_alerta_id: alerta.id });
    setAlertas(prev => prev.filter(a => a.id !== alerta.id));
  };

  if (alertas.length === 0) return null;

  return (
    <div className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-2xl space-y-3">
      <h3 className="font-bold text-amber-400 flex items-center gap-2"><AlertCircle size={18}/> Alertas ({alertas.length})</h3>
      {alertas.map(a => (
        <div key={a.id} className="flex justify-between items-center bg-black/20 p-2 rounded-lg text-sm">
            <span>RA: {a.ra} ({a.motivo})</span>
            <div className="flex gap-2">
                <button onClick={() => resolver(a, true)} className="p-2 bg-emerald-500/20 text-emerald-400 rounded"><CheckCircle size={16}/></button>
                <button onClick={() => resolver(a, false)} className="p-2 bg-red-500/20 text-red-400 rounded"><Trash2 size={16}/></button>
            </div>
        </div>
      ))}
    </div>
  );
};

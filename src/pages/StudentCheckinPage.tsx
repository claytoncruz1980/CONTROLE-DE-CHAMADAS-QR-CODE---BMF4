import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Shield, CheckCircle, AlertTriangle, User } from 'lucide-react';

interface StudentCheckinPageProps {
  token: string;
}

export const StudentCheckinPage: React.FC<StudentCheckinPageProps> = ({ token }) => {
  const [ra, setRa] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ra) {
      setErrorMsg('Digite seu RA (Matrícula).');
      return;
    }
    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const { data, error } = await supabase.rpc('registrar_presenca_qr', {
        p_token: token,
        p_ra: ra.trim(),
      });

      if (error) throw error;
      if (!data?.ok) {
        throw new Error(data?.mensagem || 'Erro ao registrar presença.');
      }

      setSuccessMsg(`Presença registrada com sucesso para ${data.nome_aluno || ra}!`);
    } catch (err: any) {
      console.error('Erro no check-in:', err);
      setErrorMsg(err.message || 'Erro ao registrar presença. Verifique o RA ou se o QR expirou.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050B1E] text-[#E6EDF7] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#0F1B33] border border-[#00BFA6]/30 rounded-3xl p-8 shadow-2xl text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-[#00BFA6]/10 text-[#00BFA6] flex items-center justify-center mx-auto">
          <Shield className="w-8 h-8" />
        </div>
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-[#00BFA6]/10 text-[#00BFA6] text-xs font-semibold mb-2">
            REGISTRO DE PRESENÇA • BMF4
          </span>
          <h1 className="text-2xl font-bold tracking-tight">Medicina Uninove</h1>
          <p className="text-xs text-[#8CA0BD] mt-1">Informe seu RA para confirmar a presença nesta aula.</p>
        </div>

        {successMsg && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-4 rounded-2xl text-sm flex items-center gap-3">
            <CheckCircle className="w-6 h-6 shrink-0" />
            <span className="text-left font-medium">{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-2xl text-sm flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 shrink-0" />
            <span className="text-left font-medium">{errorMsg}</span>
          </div>
        )}

        {!successMsg && (
          <form onSubmit={handleCheckin} className="space-y-4 text-left">
            <div>
              <label className="block text-xs font-medium text-[#8CA0BD] mb-1.5 uppercase tracking-wider">Número de Matrícula (RA)</label>
              <div className="relative">
                <User className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8CA0BD]" />
                <input
                  type="text"
                  value={ra}
                  onChange={(e) => setRa(e.target.value)}
                  placeholder="Ex: 20261023"
                  className="w-full bg-[#0B1730] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-[#8CA0BD]/50 focus:outline-none focus:border-[#00BFA6]"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#050B1E] font-bold rounded-xl shadow-lg hover:opacity-95 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50 text-sm"
            >
              {loading ? 'Registrando...' : 'Confirmar Presença'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

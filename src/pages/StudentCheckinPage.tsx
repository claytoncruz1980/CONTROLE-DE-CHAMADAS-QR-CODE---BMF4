import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Shield, CheckCircle, AlertTriangle, User, X } from 'lucide-react';

interface StudentCheckinPageProps {
  /** Sem token = modo "digitar código da aula + senha" */
  token?: string;
}

export const StudentCheckinPage: React.FC<StudentCheckinPageProps> = ({ token }) => {
  const [ra, setRa] = useState('');
  const [codigo, setCodigo] = useState('');
  const [pin, setPin] = useState('');
  const modoCodigo = !token;
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deviceId, setDeviceId] = useState<string>('');

  useEffect(() => {
    let dId = localStorage.getItem('bmf4_device_id');
    if (!dId) {
      dId = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);
      localStorage.setItem('bmf4_device_id', dId);
    }
    setDeviceId(dId);

    const savedRa = localStorage.getItem('bmf4_aluno_ra');
    if (savedRa) {
      setRa(savedRa);
    }
  }, []);

  const handleCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ra.trim()) {
      setErrorMsg('Digite seu RA (Matrícula).');
      return;
    }
    if (modoCodigo && (!codigo.trim() || !/^\d{6}$/.test(pin.replace(/\s/g, '')))) {
      setErrorMsg('Digite o código da aula e a senha de 6 números que aparecem no telão.');
      return;
    }
    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const { data, error } = modoCodigo
        ? await supabase.rpc('registrar_presenca_codigo', {
            p_codigo: codigo.trim().toUpperCase(),
            p_pin: pin.replace(/\s/g, ''),
            p_ra: ra.trim(),
            p_device_id: deviceId,
          })
        : await supabase.rpc('registrar_presenca_qr', {
            p_token: token,
            p_ra: ra.trim(),
            p_device_id: deviceId,
          });

      if (error) throw error;
      if (!data?.ok) {
        let msg = data?.mensagem || 'Erro ao registrar presença.';
        if (data.codigo === 'ja_presente') msg = data.mensagem;
        else if (data.codigo === 'fora_da_turma') msg = 'Seu RA não pertence a esta turma. Procure o professor.';
        else if (data.codigo === 'ra_inexistente') msg = 'RA não encontrado. Confira os números.';
        else if (data.codigo === 'pausada') msg = 'Chamada pausada. Aguarde o professor liberar.';
        else if (data.codigo === 'encerrada') msg = 'Chamada encerrada.';
        else if (data.codigo === 'dispositivo_repetido') msg = 'Dispositivo já registrado para outro aluno.';
        throw new Error(msg);
      }

      localStorage.setItem('bmf4_aluno_ra', ra.trim());
      setSuccessMsg(`Presença registrada, ${data.nome_aluno || 'Estudante'}! Você já pode fechar esta página.`);
    } catch (err: any) {
      console.error('Erro no check-in:', err);
      setErrorMsg(err.message || 'Erro ao registrar presença. Verifique o RA ou se o QR expirou.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg-app)] text-[#E6EDF7] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[var(--color-surface)] border border-[var(--color-primary)]/30 rounded-3xl p-8 shadow-2xl text-center space-y-6 relative">
        <div className="w-16 h-16 rounded-2xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center mx-auto">
          <Shield className="w-8 h-8" />
        </div>
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)] text-xs font-semibold mb-2">
            REGISTRO DE PRESENÇA • BMF4
          </span>
          <h1 className="text-2xl font-bold tracking-tight">Medicina Uninove</h1>
          <p className="text-xs text-[#8CA0BD] mt-1">{modoCodigo ? 'Digite o código e a senha do telão e o seu RA.' : 'Informe seu RA para confirmar a presença nesta aula.'}</p>
        </div>

        {successMsg && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-6 rounded-2xl text-sm flex flex-col items-center gap-4 relative">
            <button
              onClick={() => {
                try { window.close(); } catch (e) {}
                setSuccessMsg(null);
              }}
              className="absolute top-3 right-3 p-2 text-emerald-400 hover:text-white rounded-lg hover:bg-emerald-500/20 transition-all"
              title="Fechar página"
            >
              <X className="w-5 h-5" />
            </button>
            <CheckCircle className="w-10 h-10 text-emerald-400" />
            <span className="font-bold text-base leading-relaxed">{successMsg}</span>
            <button
              onClick={() => {
                try { window.close(); } catch (e) {}
                setSuccessMsg(null);
              }}
              className="py-2.5 px-6 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs shadow-lg hover:bg-emerald-400 transition-colors"
            >
              Fechar Tela (X)
            </button>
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
            {modoCodigo && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#8CA0BD] mb-1.5 uppercase tracking-wider">Código da aula</label>
                  <input
                    type="text"
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                    placeholder="BMF-XXXXX"
                    autoCapitalize="characters"
                    autoComplete="off"
                    className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-4 py-3 text-sm font-mono tracking-wider text-white placeholder-[#8CA0BD]/50 focus:outline-none focus:border-[var(--color-primary)]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#8CA0BD] mb-1.5 uppercase tracking-wider">Senha (6 números do telão)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/[^\d\s]/g, '').slice(0, 7))}
                    placeholder="000 000"
                    autoComplete="off"
                    className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-4 py-3 text-sm font-mono tracking-[0.2em] text-white placeholder-[#8CA0BD]/50 focus:outline-none focus:border-[var(--color-primary)]"
                    required
                  />
                </div>
              </>
            )}
            <div>
              <label className="block text-xs font-medium text-[#8CA0BD] mb-1.5 uppercase tracking-wider">Número de Matrícula (RA)</label>
              <div className="relative">
                <User className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8CA0BD]" />
                <input
                  type="text"
                  value={ra}
                  onChange={(e) => setRa(e.target.value)}
                  placeholder="Ex: 20261023"
                  className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-[#8CA0BD]/50 focus:outline-none focus:border-[var(--color-primary)]"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold rounded-xl shadow-lg hover:opacity-95 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50 text-sm"
            >
              {loading ? 'Registrando...' : 'Confirmar Presença'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

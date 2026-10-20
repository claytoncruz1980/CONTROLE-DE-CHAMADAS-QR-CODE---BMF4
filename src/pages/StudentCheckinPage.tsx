import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Shield, CheckCircle, AlertTriangle, User } from 'lucide-react';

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

      let resData = null;
      let resError = null;

      if (modoCodigo) {
        const res = await supabase.rpc('registrar_presenca_codigo', {
          p_codigo: codigo.trim().toUpperCase(),
          p_pin: pin.replace(/\s/g, ''),
          p_ra: ra.trim(),
          p_device_id: deviceId,
        });
        resData = res.data;
        resError = res.error;
      } else {
        // Try current token first
        const res = await supabase.rpc('registrar_presenca_qr', {
          p_token: token,
          p_ra: ra.trim(),
          p_device_id: deviceId,
        });
        resData = res.data;
        resError = res.error;

        // If current token failed or returned error, try previous recent token (within last 15 seconds) for network latency tolerance
        if ((resError || !resData?.ok) && token) {
          const prevToken = localStorage.getItem('bmf4_prev_token');
          const prevTime = Number(localStorage.getItem('bmf4_prev_token_time') || '0');
          const now = Date.now();
          if (prevToken && prevToken !== token && (now - prevTime < 15000)) {
            const fallbackRes = await supabase.rpc('registrar_presenca_qr', {
              p_token: prevToken,
              p_ra: ra.trim(),
              p_device_id: deviceId,
            });
            if (!fallbackRes.error && fallbackRes.data?.ok) {
              resData = fallbackRes.data;
              resError = null;
            }
          }
        }

        // Save current token as previous token for tolerance
        if (token) {
          localStorage.setItem('bmf4_prev_token', token);
          localStorage.setItem('bmf4_prev_token_time', Date.now().toString());
        }
      }

      if (resError) throw resError;
      if (!resData?.ok) {
        const msg = resData?.mensagem || '';
        if (
          msg.toLowerCase().includes('duplic') ||
          msg.toLowerCase().includes('unica') ||
          msg.toLowerCase().includes('já') ||
          msg.toLowerCase().includes('registrada') ||
          msg.toLowerCase().includes('presenca_unica')
        ) {
          throw new Error('Sua presença já foi registrada para esta aula!');
        }
        if (msg.toLowerCase().includes('expir') || msg.toLowerCase().includes('invalido') || msg.toLowerCase().includes('token') || msg.toLowerCase().includes('codigo')) {
          throw new Error('Código expirado, tente novamente.');
        }
        throw new Error(msg || 'Erro ao registrar presença.');
      }

      setSuccessMsg(`Presença confirmada, ${resData.nome_aluno || 'Estudante'}! Você já pode fechar esta página.`);
    } catch (err: any) {
      console.error('Erro no check-in:', err);
      const errMsg = err?.message || '';
      if (
        errMsg.toLowerCase().includes('duplic') ||
        errMsg.toLowerCase().includes('unica') ||
        errMsg.toLowerCase().includes('já') ||
        errMsg.toLowerCase().includes('registrada') ||
        errMsg.toLowerCase().includes('unique') ||
        errMsg.toLowerCase().includes('presenca_unica') ||
        errMsg.includes('23505')
      ) {
        setErrorMsg('Sua presença já foi registrada para esta aula!');
      } else if (
        errMsg.toLowerCase().includes('expir') ||
        errMsg.toLowerCase().includes('invalido') ||
        errMsg.toLowerCase().includes('token') ||
        errMsg.toLowerCase().includes('codigo')
      ) {
        setErrorMsg('Código expirado, tente novamente.');
      } else {
        setErrorMsg(errMsg || 'Erro ao registrar presença. Verifique o RA ou se o QR expirou.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg-app)] text-[#E6EDF7] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[var(--color-surface)] border border-[var(--color-primary)]/30 rounded-3xl p-8 shadow-2xl text-center space-y-6">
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
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-5 rounded-2xl text-sm flex flex-col items-center gap-3">
            <CheckCircle className="w-8 h-8 text-emerald-400" />
            <span className="font-medium">{successMsg}</span>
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

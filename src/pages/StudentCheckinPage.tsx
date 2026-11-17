import React, { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { Shield, CheckCircle, AlertTriangle, User, X, Smartphone, RefreshCw, Camera } from 'lucide-react';
import { QrScanner } from '../components/QrScanner';
import { playDenialSound, playPositiveSound } from '../lib/sound';

interface StudentCheckinPageProps {
  /** Sem token = modo "digitar código da aula + senha" */
  token?: string;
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
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deviceId, setDeviceId] = useState<string>('');
  const [dispositivoVinculado, setDispositivoVinculado] = useState(false);
  const [alunaOutraTurma, setAlunaOutraTurma] = useState<{ ra: string; nome?: string; mensagem?: string } | null>(null);
  const autoExecutadoRef = useRef(false);

  // Success message now requires manual close, handled by explicit button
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
      if (data.nome_aluno) {
        localStorage.setItem('bmf4_aluno_nome', data.nome_aluno);
        setNomeAluno(data.nome_aluno);
      }
      setDispositivoVinculado(true);
      playPositiveSound();
      setSuccessMsg(`Presença registrada com sucesso!`);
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

  return (
    <div className="min-h-screen bg-[var(--color-bg-app)] text-[#E6EDF7] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[var(--color-surface)] border border-[var(--color-primary)]/30 rounded-3xl p-8 shadow-2xl text-center space-y-6 relative">
        {successMsg ? (
          <div className="space-y-4 py-4">
            <div className="w-20 h-20 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle className="w-10 h-10 animate-bounce" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-black text-white">Presença Registrada!</h2>
              {nomeAluno && <div className="text-lg font-bold text-emerald-400">{nomeAluno}</div>}
              {ra && <div className="text-xs font-mono text-[#8CA0BD]">RA: {ra}</div>}
              <p className="text-emerald-300 text-sm font-medium pt-1">{successMsg}</p>
              <p className="text-xs text-[#8CA0BD] pt-4">Tudo certo! Você já pode fechar esta aba ou janela.</p>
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
                className="w-full py-3.5 bg-white/5 border border-white/10 rounded-xl flex items-center justify-center gap-2 hover:bg-white/10 transition-colors"
              >
                <Camera className="w-5 h-5"/>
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
              <input type="text" value={ra} onChange={(e) => setRa(e.target.value)} placeholder="Ex: 20261023" className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-[#8CA0BD]/50 font-mono" required />
              <button type="submit" disabled={loading} className="w-full py-3.5 bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-white font-bold rounded-xl shadow-lg disabled:opacity-50 text-sm">
                {loading ? 'Validando...' : 'Confirmar Presença'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

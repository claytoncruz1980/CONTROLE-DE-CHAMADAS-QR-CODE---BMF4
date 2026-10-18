import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { ShieldCheck, UserPlus, Lock, Mail, User } from 'lucide-react';

interface InitialSetupProps {
  onSetupComplete: () => void;
}

export const InitialSetup: React.FC<InitialSetupProps> = ({ onSetupComplete }) => {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome || !email || !pin || !/^\d{6}$/.test(pin)) {
      setError('Preencha todos os campos. O PIN deve ter exatamente 6 dígitos numéricos.');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const res = await fetch('/api/professores/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, email: email.trim().toLowerCase(), pin }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao criar administrador inicial.');
      }

      // Automatically sign in
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: pin,
      });

      if (loginError) throw loginError;
      onSetupComplete();
    } catch (err: any) {
      console.error('Erro na configuração inicial:', err);
      setError(err.message || 'Erro ao criar administrador inicial.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg-app)] text-[#E6EDF7] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[var(--color-surface)] border border-[var(--color-primary)]/30 rounded-3xl p-8 shadow-2xl">
        <div className="flex items-center justify-center w-16 h-16 bg-[var(--color-primary)]/10 text-[var(--color-primary)] rounded-2xl mx-auto mb-6">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <div className="text-center mb-8">
          <span className="inline-block px-3 py-1 rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)] text-xs font-semibold mb-3 border border-[var(--color-primary)]/20">
            CONFIGURAÇÃO INICIAL • BMF4
          </span>
          <h1 className="text-2xl font-bold tracking-tight">Criar Administrador Geral</h1>
          <p className="text-[#8CA0BD] text-sm mt-2">
            O sistema está vazio. Cadastre o primeiro professor com privilégios de Administrador.
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-xl text-sm mb-6">
            {error}
          </div>
        )}

        <form onSubmit={handleCreateAdmin} className="space-y-5">
          <div>
            <label className="block text-xs font-medium text-[#8CA0BD] mb-1.5 uppercase tracking-wider">Nome Completo</label>
            <div className="relative">
              <User className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8CA0BD]" />
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Prof. Dr. Carlos Silva"
                className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-[#E6EDF7] placeholder-[#8CA0BD]/50 focus:outline-none focus:border-[var(--color-primary)]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8CA0BD] mb-1.5 uppercase tracking-wider">E-mail Institucional</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8CA0BD]" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="carlos.silva@uninove.br"
                className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-[#E6EDF7] placeholder-[#8CA0BD]/50 focus:outline-none focus:border-[var(--color-primary)]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8CA0BD] mb-1.5 uppercase tracking-wider">PIN de Acesso (Exatamente 6 dígitos)</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8CA0BD]" />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-[#E6EDF7] placeholder-[#8CA0BD]/50 focus:outline-none focus:border-[var(--color-primary)] font-mono tracking-widest"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold rounded-xl shadow-lg hover:opacity-95 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <UserPlus className="w-5 h-5" />
            {loading ? 'Criando Administrador...' : 'Criar Administrador e Iniciar'}
          </button>
        </form>
      </div>
    </div>
  );
};

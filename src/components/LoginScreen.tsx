import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Professor } from '../types/db';
import { Shield, Eye, EyeOff, Tv, ArrowRight, UserCheck, Mail, Lock } from 'lucide-react';

interface LoginScreenProps {
  onLoginSuccess: () => void;
  onOpenPublicTelao?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess, onOpenPublicTelao }) => {
  const [professores, setProfessores] = useState<Professor[]>([]);
  const [selectedProf, setSelectedProf] = useState<Professor | null>(null);
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [altMode, setAltMode] = useState(false);
  const [altEmail, setAltEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchProfessores();
  }, []);

  const fetchProfessores = async () => {
    try {
      const { data, error } = await supabase.rpc('listar_professores_login');
      if (error) throw error;
      setProfessores(data || []);
    } catch (err: any) {
      console.error('Erro ao listar professores:', err);
      // Fallback to query table directly if rpc fails
      const { data: fallbackData } = await supabase.from('professores').select('*').eq('ativo', true).order('nome');
      setProfessores(fallbackData || []);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailToUse = altMode ? altEmail : selectedProf?.email;
    if (!emailToUse || !pin) {
      setError('Selecione um professor e digite o PIN.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: emailToUse,
        password: pin,
      });
      if (authError) throw authError;
      onLoginSuccess();
    } catch (err: any) {
      console.error('Erro no login:', err);
      setError('PIN incorreto ou e-mail inválido. Verifique seus dados.');
    } finally {
      setLoading(false);
    }
  };

  const filteredProfs = professores.filter(p =>
    p.nome.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#050B1E] text-[#E6EDF7] flex flex-col justify-between p-4 sm:p-6 relative overflow-x-hidden">
      {/* Top Header */}
      <div className="max-w-2xl mx-auto w-full flex items-center justify-between pt-2 pb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#00BFA6] to-[#10B981] flex items-center justify-center shadow-lg shadow-[#00BFA6]/20">
            <Shield className="w-5 h-5 text-[#050B1E]" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight">BMF4</h2>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 rounded-full border border-[#00BFA6]/40 text-[#00BFA6] text-xs font-semibold tracking-wider uppercase bg-[#00BFA6]/5">
            MEDICINA UNINOVE
          </span>
          {onOpenPublicTelao && (
            <button
              onClick={onOpenPublicTelao}
              className="p-2.5 rounded-xl bg-[#0F1B33] border border-white/10 text-[#00BFA6] hover:bg-[#00BFA6]/10 transition-colors"
              title="Modo Telão Público"
            >
              <Tv className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Login Card */}
      <div className="max-w-xl mx-auto w-full bg-[#0F1B33] border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl my-auto">
        <div className="text-center mb-6">
          <span className="inline-block px-3 py-1 rounded-full bg-[#00BFA6]/10 text-[#00BFA6] text-xs font-medium mb-2 border border-[#00BFA6]/20">
            Acesso Restrito ao Sistema
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mb-2">Entrar como Docente</h1>
          <p className="text-[#8CA0BD] text-xs sm:text-sm">
            Apenas professores cadastrados têm acesso às chamadas, avaliações e relatórios.
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3.5 rounded-xl text-xs sm:text-sm mb-5 text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-6">
          {!altMode ? (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                  1. Selecione seu Perfil Docente:
                </label>
                <span className="text-xs text-[#00BFA6] font-medium">{professores.length} cadastrado(s)</span>
              </div>

              {professores.length > 5 && (
                <input
                  type="text"
                  placeholder="Pesquisar professor..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full mb-3 bg-[#0B1730] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-[#8CA0BD] focus:outline-none focus:border-[#00BFA6]"
                />
              )}

              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {filteredProfs.map((p) => {
                  const isSelected = selectedProf?.id === p.id;
                  const initials = p.nome
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase();

                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        setSelectedProf(p);
                        setError(null);
                      }}
                      className={`flex items-center justify-between p-3.5 rounded-2xl cursor-pointer transition-all border ${
                        isSelected
                          ? 'bg-[#00BFA6]/10 border-[#00BFA6] shadow-md shadow-[#00BFA6]/10'
                          : 'bg-[#0B1730] border-white/5 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
                          isSelected ? 'bg-[#00BFA6] text-[#050B1E]' : 'bg-[#152545] text-[#00BFA6]'
                        }`}>
                          {initials}
                        </div>
                        <div>
                          <div className="font-semibold text-sm text-white flex items-center gap-2">
                            {p.nome}
                            {p.papel === 'admin' && (
                              <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 font-normal">
                                ★ Admin Geral
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#8CA0BD]">{p.email}</div>
                        </div>
                      </div>
                      <div className={`w-6 h-6 rounded-full border flex items-center justify-center ${
                        isSelected ? 'border-[#00BFA6] bg-[#00BFA6] text-[#050B1E]' : 'border-white/20'
                      }`}>
                        {isSelected && <UserCheck className="w-3.5 h-3.5" />}
                      </div>
                    </div>
                  );
                })}
                {filteredProfs.length === 0 && (
                  <div className="text-center py-6 text-xs text-[#8CA0BD]">
                    Nenhum professor encontrado.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-[#8CA0BD] mb-2 uppercase tracking-wider">
                E-mail ou Matrícula Docente
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8CA0BD]" />
                <input
                  type="email"
                  value={altEmail}
                  onChange={(e) => setAltEmail(e.target.value)}
                  placeholder="seu.email@uninove.br"
                  className="w-full bg-[#0B1730] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-[#8CA0BD]/50 focus:outline-none focus:border-[#00BFA6]"
                  required
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#8CA0BD] mb-2 uppercase tracking-wider">
              2. Confirmar PIN de Acesso
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8CA0BD]" />
              <input
                type={showPin ? 'text' : 'password'}
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Digite seu PIN numérico"
                className="w-full bg-[#0B1730] border border-white/10 rounded-xl pl-10 pr-12 py-3 text-sm text-white placeholder-[#8CA0BD]/50 focus:outline-none focus:border-[#00BFA6]"
                required
              />
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                className="absolute right-3.5 top-3.5 text-[#8CA0BD] hover:text-white transition-colors"
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || (!altMode && !selectedProf) || (altMode && !altEmail) || !pin}
            className="w-full py-3.5 px-4 bg-gradient-to-r from-[#00BFA6] to-[#10B981] text-[#050B1E] font-bold rounded-xl shadow-lg hover:opacity-95 transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span>{loading ? 'Entrando...' : `Acessar Painel como ${selectedProf ? selectedProf.nome.split(' ')[0] : 'Docente'}`}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setAltMode(!altMode);
                setError(null);
              }}
              className="text-xs text-[#00BFA6] hover:underline font-medium"
            >
              {altMode ? '← Voltar para seleção rápida de professores' : 'Entrar com outro e-mail / matrícula'}
            </button>
          </div>
        </form>

        {selectedProf && selectedProf.papel === 'admin' && (
          <div className="mt-6 bg-[#0B1730] border border-white/5 p-3.5 rounded-2xl flex items-center gap-3 text-xs text-[#8CA0BD]">
            <span className="text-amber-400 text-base">★</span>
            <span>Professor <b>{selectedProf.nome}</b> é o Administrador Geral do Sistema BMF4.</span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="text-center text-xs text-[#8CA0BD] pb-2">
        UNINOVE Medicina • Laboratório de Práticas Médicas e Morfofuncionais
      </div>
    </div>
  );
};

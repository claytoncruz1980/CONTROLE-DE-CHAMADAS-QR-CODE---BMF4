import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Professor } from '../types/db';
import { Shield, Eye, EyeOff, Tv, ArrowRight, UserCheck, Mail, Lock, X, HelpCircle } from 'lucide-react';
import { NeuralBackground } from './NeuralBackground';
import { playDenialSound, playPositiveSound } from '../lib/sound';
import { ModalAjuda } from './ModalAjuda';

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
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  useEffect(() => {
    fetchProfessores();
  }, []);

  const fetchProfessores = async () => {
    try {
      setError(null);
      const { data, error: rpcError } = await supabase.rpc('listar_professores_login');
      if (rpcError) throw rpcError;
      setProfessores(data || []);
    } catch (err: any) {
      console.error('Erro ao listar professores:', err);
      setError('Não foi possível carregar a lista de docentes. Verifique sua conexão.');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailToUse = altMode ? altEmail : selectedProf?.email;
    if (!emailToUse || !pin) {
      playDenialSound();
      setError('Selecione um professor e digite o PIN.');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      let session: any = null;

      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: emailToUse, pin }),
        });
        const text = await res.text();
        let data: any = {};
        if (text && text.trim().startsWith('{')) {
          try {
            data = JSON.parse(text);
          } catch (e) {}
        }
        if (res.ok && data.session) {
          session = data.session;
        } else if (!res.ok && data.error) {
          throw new Error(data.error);
        }
      } catch (apiErr: any) {
        console.log('API /api/auth/login indisponível ou vazia, usando autenticação direta do Supabase Auth:', apiErr);
      }

      if (!session) {
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
          email: emailToUse.trim().toLowerCase(),
          password: pin.trim(),
        });
        if (authError || !authData.session) {
          throw new Error(authError?.message || 'PIN incorreto ou e-mail inválido.');
        }
        session = authData.session;
      }

      const { error: sessionError } = await supabase.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      });
      if (sessionError) throw sessionError;

      try {
        await supabase.from('historico_alteracoes').insert({
          professor_id: session.user?.id || null,
          professor_nome: selectedProf?.nome || emailToUse,
          acao: 'UPDATE',
          tabela: 'professores',
          detalhes: `Login realizado com sucesso por ${emailToUse}`,
        });
      } catch (logErr) {
        // ignora erro de log para não bloquear o login
      }

      playPositiveSound();
      onLoginSuccess();
    } catch (err: any) {
      console.error('Erro no login:', err);
      playDenialSound();
      setError(err.message || 'PIN incorreto ou e-mail inválido. Verifique seus dados.');
    } finally {
      setLoading(false);
    }
  };

  const filteredProfs = professores.filter(p =>
    p.nome.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#02081a] text-[#E6EDF7] flex flex-col justify-between p-4 sm:p-6 relative overflow-x-hidden">
      <NeuralBackground opacity={0.35} />
      {/* Top Header */}
      <div className="max-w-2xl mx-auto w-full flex items-center justify-between pt-2 pb-6">
        <div className="flex items-center gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight">BMF4 Neuro</h2>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="px-3 py-1 rounded-full border border-[var(--color-primary)]/40 text-[var(--color-primary)] text-xs font-semibold tracking-wider uppercase bg-[var(--color-primary)]/5">
            MEDICINA UNINOVE
          </span>
          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            className="p-2 sm:px-3 sm:py-2 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[#8CA0BD] hover:text-white hover:border-[var(--color-primary)]/40 transition-colors flex items-center gap-1.5 text-xs font-semibold"
            title="Guia: Como instalar e usar"
          >
            <HelpCircle className="w-4 h-4 text-[var(--color-primary)]" />
            <span className="hidden sm:inline">Guia de Uso</span>
          </button>
          {onOpenPublicTelao && (
            <button
              onClick={onOpenPublicTelao}
              className="p-2 sm:p-2.5 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10 transition-colors"
              title="Modo Telão Público"
            >
              <Tv className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Login Card */}
      <div className="max-w-xl mx-auto w-full bg-[#0A1530] border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl my-auto">
        <div className="text-center mb-6">
          <span className="inline-block px-3 py-1 rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)] text-xs font-medium mb-2 border border-[var(--color-primary)]/20">
            Acesso Restrito ao Sistema
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mb-2">Entrar como Docente</h1>
          <p className="text-[#8CA0BD] text-xs sm:text-sm">
            Apenas professores cadastrados têm acesso às chamadas, avaliações e relatórios.
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3.5 rounded-xl text-xs sm:text-sm mb-5 text-center flex flex-col gap-2 items-center">
            <span>{error}</span>
            {professores.length === 0 && (
              <button onClick={fetchProfessores} className="px-3 py-1 rounded bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs">
                Tentar de novo
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-6">
          {!altMode ? (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                  1. Selecione seu Perfil Docente:
                </label>
                <span className="text-xs text-[var(--color-primary)] font-medium">{professores.length} cadastrado(s)</span>
              </div>

              {professores.length > 5 && (
                <input
                  type="text"
                  placeholder="Pesquisar professor..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full mb-3 bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-[#8CA0BD] focus:outline-none focus:border-[var(--color-primary)]"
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
                      className={`flex items-center justify-between p-3.5 rounded-2xl cursor-pointer transition-all border gap-3 ${
                        isSelected
                          ? 'bg-[var(--color-primary)]/10 border-[var(--color-primary)] shadow-md shadow-[var(--color-primary)]/10'
                          : 'bg-[var(--color-bg-header)] border-white/5 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                          isSelected ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)]' : 'bg-[#152545] text-[var(--color-primary)]'
                        }`}>
                          {initials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm text-white">
                              {p.nome}
                            </span>
                            {p.papel === 'admin' && (
                              <span className="text-[11px] px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold whitespace-nowrap shrink-0 ml-1">
                                ★ Admin Geral
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#8CA0BD] truncate mt-0.5">{p.email}</div>
                        </div>
                      </div>
                      <div className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ml-1.5 ${
                        isSelected ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-bg-app)]' : 'border-white/20'
                      }`}>
                        {isSelected && <UserCheck className="w-3.5 h-3.5" />}
                      </div>
                    </div>
                  );
                })}
                {filteredProfs.length === 0 && professores.length > 0 && (
                  <div className="text-center py-6 text-xs text-[#8CA0BD]">
                    Nenhum professor encontrado.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-[#8CA0BD] mb-2 uppercase tracking-wider">
                E-mail Docente
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8CA0BD]" />
                <input
                  type="email"
                  value={altEmail}
                  onChange={(e) => setAltEmail(e.target.value)}
                  placeholder="seu.email@uninove.br"
                  className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-[#8CA0BD]/50 focus:outline-none focus:border-[var(--color-primary)]"
                  required
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#8CA0BD] mb-2 uppercase tracking-wider">
              2. Confirmar PIN de Acesso (6 dígitos)
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-[#8CA0BD]" />
              <input
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="••••••"
                className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl pl-10 pr-12 py-3 text-sm text-white placeholder-[#8CA0BD]/50 focus:outline-none focus:border-[var(--color-primary)] font-mono tracking-widest"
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
            disabled={loading || (!altMode && !selectedProf) || (altMode && !altEmail) || pin.length !== 6}
            className="w-full py-3.5 px-4 bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold rounded-xl shadow-lg hover:opacity-95 transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span>{loading ? 'Entrando...' : `Acessar Painel como ${selectedProf ? selectedProf.nome.split(' ')[0] : 'Docente'}`}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="text-center pt-3 border-t border-white/5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setAltMode(!altMode);
                setError(null);
              }}
              className="text-xs text-[var(--color-primary)] hover:underline font-medium"
            >
              {altMode ? '← Voltar para seleção rápida de professores' : 'Entrar com outro e-mail'}
            </button>
            <span className="text-white/20 hidden sm:inline">•</span>
            <button
              type="button"
              onClick={() => setShowHelpModal(true)}
              className="text-xs text-[#8CA0BD] hover:text-[var(--color-primary)] hover:underline font-medium flex items-center gap-1.5"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>Como instalar e usar</span>
            </button>
          </div>
        </form>

        {selectedProf && selectedProf.papel === 'admin' && (
          <div className="mt-6 bg-[var(--color-bg-header)] border border-white/5 p-3.5 rounded-2xl flex items-center gap-3 text-xs text-[#8CA0BD]">
            <span className="text-amber-400 text-base">★</span>
            <span>Professor <b>{selectedProf.nome}</b> é o Administrador Geral do Sistema BMF4.</span>
          </div>
        )}
      </div>

      {/* Footer & LGPD notice */}
      <div className="max-w-xl mx-auto w-full text-center text-xs text-[#8CA0BD] pb-2 space-y-1.5">
        <p className="leading-relaxed">
          Os dados (nome, RA, presença e atestados) são usados apenas para controle de frequência da disciplina e acessados somente pelos docentes autorizados.{' '}
          <button
            type="button"
            onClick={() => setShowPrivacyModal(true)}
            className="text-[var(--color-primary)] hover:underline font-semibold"
          >
            Política de privacidade
          </button>
          {' • '}
          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            className="text-[var(--color-primary)] hover:underline font-semibold"
          >
            Como instalar e usar
          </button>
        </p>
        <p>UNINOVE Medicina • Laboratório de Práticas Médicas e Morfofuncionais</p>
      </div>

      {/* Modal Guia de Primeiro Acesso */}
      <ModalAjuda isOpen={showHelpModal} onClose={() => setShowHelpModal(false)} />

      {/* Modal Política de Privacidade */}
      {showPrivacyModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
          <div className="bg-[#0F1B33] border border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl text-[#E6EDF7] space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-base font-bold text-white">Política de Privacidade (LGPD)</h2>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="p-1.5 text-[#8CA0BD] hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs text-[#8CA0BD] leading-relaxed max-h-80 overflow-y-auto pr-1">
              <div>
                <b className="text-white block mb-1">1. Dados Coletados</b>
                Nome completo, número de matrícula (RA), registros de presença em aulas (com data, período e dispositivo) e atestados médicos enviados.
              </div>
              <div>
                <b className="text-white block mb-1">2. Finalidade do Tratamento</b>
                Controle acadêmico de frequência, homologação de justificativas de ausência e acompanhamento de atividades práticas e teóricas da disciplina.
              </div>
              <div>
                <b className="text-white block mb-1">3. Compartilhamento e Acesso</b>
                Os dados são acessados exclusivamente pelos professores responsáveis pela disciplina e administradores do sistema em ambiente seguro. Não há comercialização ou compartilhamento com terceiros.
              </div>
              <div>
                <b className="text-white block mb-1">4. Retenção dos Dados</b>
                Os registros são mantidos durante o período letivo correspondente e arquivados conforme as normas institucionais aplicáveis.
              </div>
              <div>
                <b className="text-white block mb-1">5. Contato do Responsável</b>
                Para dúvidas ou solicitações sobre privacidade e dados pessoais, entre em contato com a coordenação através do e-mail: <span className="text-[var(--color-primary)] font-medium">coordenacao@uninove.br</span>.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPrivacyModal(false)}
              className="w-full py-2.5 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs shadow-md hover:opacity-95 transition-opacity"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

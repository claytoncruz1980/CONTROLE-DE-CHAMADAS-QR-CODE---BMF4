import React, { useState } from 'react';
import { Crown, Edit, Eye, EyeOff, KeyRound, Mail, Plus, Search, ShieldCheck, Trash2, UserCheck, Wand2 } from 'lucide-react';
import { Professor } from '../../types/db';
import { chamarApiAdmin, gerarPin } from '../../lib/adminApi';
import { btnGhost, btnPrimary, ErroBox, iconBtn, iconBtnDanger, iniciais, inputCls, labelCls, Modal, Notify, Vazio } from './ui';

interface Props {
  professores: Professor[];
  currentProfessor: Professor | null;
  notify: Notify;
}

type Form = {
  id: string | null;
  nome: string;
  email: string;
  papel: 'admin' | 'professor';
  ativo: boolean;
  pin: string;
};

const FORM_VAZIO: Form = { id: null, nome: '', email: '', papel: 'professor', ativo: true, pin: '' };

export const ProfessoresTab: React.FC<Props> = ({ professores, currentProfessor, notify }) => {
  const isAdmin = currentProfessor?.papel === 'admin';
  const [busca, setBusca] = useState('');
  const [form, setForm] = useState<Form | null>(null);
  const [pinModal, setPinModal] = useState<{ prof: Professor; pin: string } | null>(null);
  const [mostrarPin, setMostrarPin] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const termo = busca.trim().toLowerCase();
  const lista = professores
    .filter(p => !termo || p.nome.toLowerCase().includes(termo) || p.email.toLowerCase().includes(termo))
    .sort((a, b) => a.nome.localeCompare(b.nome));

  const admins = professores.filter(p => p.papel === 'admin' && p.ativo);

  const abrirNovo = () => {
    setErro(null);
    setMostrarPin(false);
    setForm({ ...FORM_VAZIO, pin: gerarPin() });
  };

  const abrirEditar = (p: Professor) => {
    setErro(null);
    setMostrarPin(false);
    setForm({ id: p.id, nome: p.nome, email: p.email, papel: p.papel, ativo: p.ativo, pin: '' });
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const nome = form.nome.trim();
    const email = form.email.trim().toLowerCase();
    if (!nome || !email) return setErro('Preencha nome e e-mail.');
    if ((!form.id || form.pin) && !/^\d{6}$/.test(form.pin)) return setErro('O PIN deve ter exatamente 6 números.');

    try {
      setSalvando(true);
      setErro(null);
      
      const { supabase } = await import('../../lib/supabase');

      if (form.id) {
        // Atualizar professor (tabela)
        const updateData: any = { nome, email, papel: form.papel, ativo: form.ativo };
        const { error: updateError } = await supabase
          .from('professores')
          .update(updateData)
          .eq('id', form.id);
        
        if (updateError) throw updateError;

        // Se o PIN foi fornecido, verifica se o professor existe no Auth antes de atualizar
        if (form.pin) {
          const { data: userRecord, error: getUserError } = await supabase.auth.admin.getUserById(form.id);
          
          if (!getUserError && userRecord?.user) {
            const { error: authError } = await supabase.auth.admin.updateUserById(form.id, {
              password: form.pin,
            });
            if (authError) throw new Error(`Erro ao atualizar PIN: ${authError.message}`);
          } else {
            console.log('Professor não encontrado no Auth, ignorando atualização de PIN.');
          }
        }
        
        notify(`Cadastro de ${nome} atualizado.`);
      } else {
        // Criar usuário no Auth e professor na tabela
        const { data: userData, error: authError } = await supabase.auth.admin.createUser({
          email,
          password: form.pin,
          email_confirm: true,
        });
        if (authError) throw new Error(`Erro ao criar conta: ${authError.message}`);
        if (!userData.user) throw new Error('Falha ao criar usuário.');

        const { error: insertError } = await supabase
          .from('professores')
          .insert({
            id: userData.user.id,
            nome,
            email,
            papel: form.papel,
            ativo: true,
          });
          
        if (insertError) {
          await supabase.auth.admin.deleteUser(userData.user.id);
          throw new Error(`Erro ao criar perfil: ${insertError.message}`);
        }
        notify(`${nome} cadastrado. PIN de acesso: ${form.pin} (anote e entregue ao professor).`);
      }
      setForm(null);
    } catch (err: any) {
      console.error('Erro detalhado:', err);
      setErro(err.message || 'Erro ao salvar professor. Verifique os dados e tente novamente.');
    } finally {
      setSalvando(false);
    }
  };

  const redefinirPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinModal) return;
    if (!/^\d{6}$/.test(pinModal.pin)) return setErro('O PIN deve ter exatamente 6 números.');
    try {
      setSalvando(true);
      setErro(null);
      await chamarApiAdmin('atualizar', { id: pinModal.prof.id, pin: pinModal.pin });
      notify(`Novo PIN de ${pinModal.prof.nome}: ${pinModal.pin} (anote e entregue ao professor).`);
      setPinModal(null);
    } catch (err: any) {
      setErro(err.message || 'Erro ao redefinir o PIN.');
    } finally {
      setSalvando(false);
    }
  };

  const alternarAtivo = async (p: Professor) => {
    try {
      await chamarApiAdmin('atualizar', { id: p.id, ativo: !p.ativo });
      notify(p.ativo ? `${p.nome} foi desativado.` : `${p.nome} foi reativado.`);
    } catch (err: any) {
      notify(err.message || 'Erro ao alterar o acesso.', 'erro');
    }
  };

  const excluir = async (p: Professor) => {
    if (!window.confirm(`Excluir ${p.nome}? O acesso será removido. As chamadas abertas por esse professor continuam salvas.`)) return;
    try {
      await chamarApiAdmin('excluir', { id: p.id });
      notify(`${p.nome} foi excluído.`);
    } catch (err: any) {
      notify(err.message || 'Erro ao excluir professor.', 'erro');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div>
          <h2 className="text-lg font-bold">Corpo Docente</h2>
          <p className="text-xs text-[#8CA0BD]">
            Gerencie a equipe docente: cadastro, PIN de acesso, ativação e exclusão.
            {!isAdmin && ' Somente o administrador pode alterar.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {admins.map(a => (
            <span key={a.id} className="px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5" /> Admin: {a.nome}
            </span>
          ))}
          <span className="px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> Sessão: {currentProfessor?.papel === 'admin' ? 'Admin conectado' : 'Docente conectado'}
          </span>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-[#8CA0BD]" />
            <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar docente por nome ou e-mail..." className={`${inputCls} pl-10`} />
          </div>
          {isAdmin && (
            <button className={btnPrimary} onClick={abrirNovo}>
              <Plus className="w-4 h-4" /> Cadastrar Novo Docente
            </button>
          )}
        </div>
      </div>

      {lista.length === 0 ? (
        <Vazio icon={<UserCheck className="w-6 h-6" />} texto="Nenhum docente encontrado." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {lista.map(p => {
            const eu = p.id === currentProfessor?.id;
            const unicoAdmin = p.papel === 'admin' && p.ativo && admins.length <= 1;
            return (
              <div key={p.id} className={`bg-[var(--color-surface)] border rounded-3xl p-5 space-y-4 shadow-xl ${eu ? 'border-[var(--color-primary)]/50' : 'border-white/10'} ${p.ativo ? '' : 'opacity-70'}`}>
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-extrabold text-lg flex items-center justify-center shrink-0">
                    {iniciais(p.nome)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-white text-base truncate">{p.nome}</span>
                      {p.papel === 'admin' && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-bold flex items-center gap-1">
                          <Crown className="w-3 h-3" /> ADMIN
                        </span>
                      )}
                      {eu && <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">VOCÊ</span>}
                      {!p.ativo && <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-300 text-[10px] font-bold">INATIVO</span>}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#8CA0BD] mt-1.5 truncate">
                      <Mail className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{p.email}</span>
                    </div>
                  </div>
                </div>
                {isAdmin && (
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/5">
                    <label className={`flex items-center gap-2 text-xs ${eu || unicoAdmin ? 'opacity-50' : 'cursor-pointer'} text-[#8CA0BD]`}>
                      <input type="checkbox" checked={p.ativo} disabled={eu || unicoAdmin} onChange={() => alternarAtivo(p)} />
                      Acesso ativo
                    </label>
                    <div className="flex gap-1.5">
                      <button className={iconBtn} title="Redefinir PIN" onClick={() => { setErro(null); setPinModal({ prof: p, pin: gerarPin() }); }}>
                        <KeyRound className="w-4 h-4" />
                      </button>
                      <button className={iconBtn} title="Editar" onClick={() => abrirEditar(p)}>
                        <Edit className="w-4 h-4" />
                      </button>
                      <button className={iconBtnDanger} title={eu ? 'Você não pode excluir a si mesmo' : 'Excluir'} disabled={eu || unicoAdmin} onClick={() => excluir(p)}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {form && (
        <Modal
          title={form.id ? 'Editar Docente' : 'Cadastrar Novo Docente'}
          subtitle="O PIN de 6 números é a senha de acesso do professor."
          onClose={() => setForm(null)}
          footer={
            <>
              <button type="button" className={`${btnGhost} flex-1`} onClick={() => setForm(null)}>Cancelar</button>
              <button type="submit" form="form-prof" className={`${btnPrimary} flex-1`} disabled={salvando}>
                {salvando ? 'Salvando...' : 'Salvar'}
              </button>
            </>
          }
        >
          <ErroBox msg={erro} />
          <form id="form-prof" onSubmit={salvar} className="space-y-4">
            <div>
              <label className={labelCls}>Nome completo *</label>
              <input className={inputCls} value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} placeholder="Ex: Juliano Pereira" required />
            </div>
            <div>
              <label className={labelCls}>E-mail *</label>
              <input type="email" className={inputCls} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="professor@uninove.br" required />
            </div>
            <div>
              <label className={labelCls}>PIN (6 números) {form.id ? '— deixe em branco para manter' : '*'}</label>
              <div className="flex gap-2">
                <input
                  type={mostrarPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={6}
                  className={`${inputCls} font-mono tracking-widest`}
                  value={form.pin}
                  onChange={e => setForm({ ...form, pin: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                  placeholder="000000"
                />
                <button type="button" className={iconBtn} onClick={() => setMostrarPin(!mostrarPin)} title="Mostrar/ocultar">
                  {mostrarPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <button type="button" className={iconBtn} onClick={() => { setMostrarPin(true); setForm({ ...form, pin: gerarPin() }); }} title="Gerar PIN">
                  <Wand2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div>
              <label className={labelCls}>Papel</label>
              <select className={inputCls} value={form.papel} onChange={e => setForm({ ...form, papel: e.target.value as any })}>
                <option value="professor">Professor</option>
                <option value="admin">Administrador Geral</option>
              </select>
            </div>
            {form.id && (
              <label className="flex items-center gap-2 text-xs text-[#8CA0BD]">
                <input type="checkbox" checked={form.ativo} onChange={e => setForm({ ...form, ativo: e.target.checked })} /> Acesso ativo
              </label>
            )}
          </form>
        </Modal>
      )}

      {pinModal && (
        <Modal
          title="Redefinir PIN"
          subtitle={pinModal.prof.nome}
          onClose={() => setPinModal(null)}
          footer={
            <>
              <button type="button" className={`${btnGhost} flex-1`} onClick={() => setPinModal(null)}>Cancelar</button>
              <button type="submit" form="form-pin" className={`${btnPrimary} flex-1`} disabled={salvando}>
                {salvando ? 'Salvando...' : 'Salvar novo PIN'}
              </button>
            </>
          }
        >
          <ErroBox msg={erro} />
          <form id="form-pin" onSubmit={redefinirPin} className="space-y-3">
            <label className={labelCls}>Novo PIN (6 números)</label>
            <div className="flex gap-2">
              <input
                inputMode="numeric"
                maxLength={6}
                className={`${inputCls} font-mono tracking-widest text-center text-lg`}
                value={pinModal.pin}
                onChange={e => setPinModal({ ...pinModal, pin: e.target.value.replace(/\D/g, '').slice(0, 6) })}
              />
              <button type="button" className={iconBtn} onClick={() => setPinModal({ ...pinModal, pin: gerarPin() })} title="Gerar outro PIN">
                <Wand2 className="w-4 h-4" />
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

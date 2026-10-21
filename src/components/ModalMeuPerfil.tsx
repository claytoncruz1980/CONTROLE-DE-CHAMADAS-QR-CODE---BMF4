import React, { useState } from 'react';
import { Professor } from '../types/db';
import { chamarApiAdmin } from '../lib/adminApi';
import { btnGhost, btnPrimary, ErroBox, inputCls, labelCls, Modal, Notify } from './docentes/ui';
import { User, Mail, KeyRound, Eye, EyeOff, Wand2 } from 'lucide-react';

interface ModalMeuPerfilProps {
  currentProfessor: Professor;
  onClose: () => void;
  onSuccess: () => void;
  notify: Notify;
}

export const ModalMeuPerfil: React.FC<ModalMeuPerfilProps> = ({ currentProfessor, onClose, onSuccess, notify }) => {
  const [nome, setNome] = useState(currentProfessor.nome || '');
  const [email, setEmail] = useState(currentProfessor.email || '');
  const [pin, setPin] = useState('');
  const [mostrarPin, setMostrarPin] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const gerarPin = () => {
    const n = new Uint32Array(1);
    crypto.getRandomValues(n);
    return String(100000 + (n[0] % 900000));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !email.trim()) {
      setErro('Preencha nome e e-mail.');
      return;
    }
    if (pin && !/^\d{6}$/.test(pin)) {
      setErro('O PIN deve ter exatamente 6 dígitos numéricos.');
      return;
    }

    try {
      setSalvando(true);
      setErro(null);
      await chamarApiAdmin('meu-perfil', {
        nome: nome.trim(),
        email: email.trim().toLowerCase(),
        pin: pin || undefined,
      });
      notify('Perfil atualizado com sucesso!');
      onSuccess();
      onClose();
    } catch (err: any) {
      setErro(err.message || 'Erro ao atualizar perfil.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Modal
      title="Meu Perfil"
      subtitle="Atualize seus dados cadastrais e senha de acesso (PIN)."
      onClose={onClose}
      footer={
        <>
          <button type="button" className={`${btnGhost} flex-1`} onClick={onClose}>Cancelar</button>
          <button type="submit" form="form-meu-perfil" className={`${btnPrimary} flex-1`} disabled={salvando}>
            {salvando ? 'Salvando...' : 'Salvar Alterações'}
          </button>
        </>
      }
    >
      <ErroBox msg={erro} />
      <form id="form-meu-perfil" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>Nome completo</label>
          <div className="relative">
            <User className="w-4 h-4 absolute left-3.5 top-3.5 text-[#8CA0BD]" />
            <input className={`${inputCls} pl-10`} value={nome} onChange={e => setNome(e.target.value)} required />
          </div>
        </div>
        <div>
          <label className={labelCls}>E-mail de acesso</label>
          <div className="relative">
            <Mail className="w-4 h-4 absolute left-3.5 top-3.5 text-[#8CA0BD]" />
            <input type="email" className={`${inputCls} pl-10`} value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
        </div>
        <div>
          <label className={labelCls}>Novo PIN (6 números) — deixe em branco para manter</label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <KeyRound className="w-4 h-4 absolute left-3.5 top-3.5 text-[#8CA0BD]" />
              <input
                type={mostrarPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={6}
                className={`${inputCls} pl-10 font-mono tracking-widest`}
                value={pin}
                onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="••••••"
              />
            </div>
            <button type="button" className="p-2.5 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[#8CA0BD] hover:text-white" onClick={() => setMostrarPin(!mostrarPin)} title="Mostrar/ocultar">
              {mostrarPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <button type="button" className="p-2.5 rounded-xl bg-[var(--color-surface)] border border-white/10 text-[#8CA0BD] hover:text-white" onClick={() => { setMostrarPin(true); setPin(gerarPin()); }} title="Gerar PIN">
              <Wand2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

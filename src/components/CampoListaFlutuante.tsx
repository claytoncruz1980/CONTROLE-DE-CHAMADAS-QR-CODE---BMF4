import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Trash2, X, Plus } from 'lucide-react';
import { createPortal } from 'react-dom';

interface Opcao {
  id: string;
  texto: string;
}

interface CampoListaFlutuanteProps {
  label: string;
  valor: string;
  onChange: (valor: string) => void;
  opcoes: Opcao[];
  onCadastrar: (texto: string) => Promise<void>;
  onExcluir: (id: string) => Promise<void>;
  onLimparTodos?: () => Promise<void>;
  permitirTextoLivre?: boolean;
  obrigatorio?: boolean;
  placeholder?: string;
  aberto: boolean;
  onAbrirChange: (aberto: boolean) => void;
}

export const CampoListaFlutuante: React.FC<CampoListaFlutuanteProps> = ({
  label, valor, onChange, opcoes, onCadastrar, onExcluir, onLimparTodos,
  permitirTextoLivre, obrigatorio, placeholder, aberto, onAbrirChange
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [filtro, setFiltro] = useState('');
  const [posicao, setPosicao] = useState({ top: 0, left: 0, width: 0 });
  const [confirmacaoExclusao, setConfirmacaoExclusao] = useState<string | null>(null);

  const opcoesFiltradas = useMemo(() => {
    const termo = filtro.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return opcoes.filter(o =>
      o.texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(termo)
    );
  }, [opcoes, filtro]);

  const novaOpcaoNecessaria = filtro.trim() && !opcoes.some(o => o.texto.toLowerCase() === filtro.trim().toLowerCase());

  useEffect(() => {
    if (aberto && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setPosicao({ top: rect.bottom + window.scrollY, left: rect.left + window.scrollX, width: rect.width });
    }
  }, [aberto]);

  useEffect(() => {
    const handleClickFora = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onAbrirChange(false);
      }
    };
    if (aberto) document.addEventListener('mousedown', handleClickFora);
    return () => document.removeEventListener('mousedown', handleClickFora);
  }, [aberto, onAbrirChange]);

  const handleEscolha = async (texto: string) => {
    onChange(texto);
    setFiltro('');
    onAbrirChange(false);
  };

  const handleCadastrar = async () => {
    const texto = filtro.trim();
    if (!texto) return;
    await onCadastrar(texto);
    onChange(texto);
    setFiltro('');
    onAbrirChange(false);
  };

  const iniciarExclusao = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmacaoExclusao(id);
    setTimeout(() => setConfirmacaoExclusao(null), 4000);
  };

  const confirmarExclusao = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await onExcluir(id);
    setConfirmacaoExclusao(null);
    if (valor === opcoes.find(o => o.id === id)?.texto) onChange('');
  };

  return (
    <div className="space-y-1.5" ref={containerRef}>
      <label className="block text-xs font-medium text-[#8CA0BD]">{label} {obrigatorio && '*'}</label>
      <div 
        className="relative flex items-center bg-[#152545] border border-white/10 rounded-xl px-3 py-2.5 cursor-pointer"
        onClick={() => { onAbrirChange(!aberto); inputRef.current?.focus(); }}
      >
        <input
          ref={inputRef}
          type="text"
          value={aberto ? filtro : valor}
          onChange={(e) => { setFiltro(e.target.value); onAbrirChange(true); }}
          placeholder={aberto ? 'Digite para filtrar...' : placeholder}
          className="flex-1 bg-transparent border-none outline-none text-sm text-white placeholder:text-white/30"
          onKeyDown={(e) => { if (e.key === 'Enter') handleCadastrar(); if (e.key === 'Escape') onAbrirChange(false); }}
        />
        <ChevronDown className="w-4 h-4 text-[#8CA0BD]" />
      </div>

      {aberto && createPortal(
        <div 
          className="fixed bg-[#0B1730] border border-white/20 rounded-xl shadow-2xl z-[100] max-h-60 overflow-y-auto"
          style={{ top: posicao.top + 5, left: posicao.left, width: posicao.width }}
        >
          {novaOpcaoNecessaria && (
            <div className="p-3 text-xs text-[var(--color-primary)] font-bold cursor-pointer hover:bg-white/5 flex items-center gap-2" onClick={handleCadastrar}>
              <Plus className="w-3.5 h-3.5" /> Cadastrar "{filtro.trim()}"
            </div>
          )}
          {opcoesFiltradas.length === 0 && !novaOpcaoNecessaria && (
            <div className="p-3 text-xs text-[#8CA0BD] text-center">Nenhum item encontrado.</div>
          )}
          {opcoesFiltradas.map(o => (
            <div key={o.id} className="flex items-center justify-between p-3 text-sm text-white hover:bg-white/5 cursor-pointer" onClick={() => handleEscolha(o.texto)}>
              <span className={valor === o.texto ? 'text-[var(--color-primary)] font-bold' : ''}>{o.texto}</span>
              {confirmacaoExclusao === o.id ? (
                <div className="flex gap-2">
                  <span className="text-[10px] text-white">Excluir?</span>
                  <button className="text-[10px] font-bold text-red-500" onClick={(e) => confirmarExclusao(o.id, e)}>Sim</button>
                  <button className="text-[10px] font-bold text-white" onClick={(e) => { e.stopPropagation(); setConfirmacaoExclusao(null); }}>Não</button>
                </div>
              ) : (
                <Trash2 className="w-4 h-4 text-red-400 hover:text-red-300" onClick={(e) => iniciarExclusao(o.id, e)} />
              )}
            </div>
          ))}
          {onLimparTodos && (
            <div className="border-t border-white/10 p-2">
               <button onClick={onLimparTodos} className="w-full text-xs text-red-400 p-2 hover:bg-red-500/10 rounded-lg">Limpar todos os itens</button>
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  );
};

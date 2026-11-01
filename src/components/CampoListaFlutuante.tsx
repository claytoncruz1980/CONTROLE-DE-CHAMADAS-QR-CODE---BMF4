import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Trash2, X, Plus, Check } from 'lucide-react';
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
  const portalRef = useRef<HTMLDivElement>(null);
  const [filtro, setFiltro] = useState('');
  const [posicao, setPosicao] = useState({ top: 0, left: 0, width: 0 });
  const [confirmacaoExclusao, setConfirmacaoExclusao] = useState<string | null>(null);

  const opcoesFiltradas = useMemo(() => {
    const termo = filtro.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return opcoes.filter(o =>
      o.texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(termo)
    );
  }, [opcoes, filtro]);

  const termoNormalizado = filtro.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const jaExiste = opcoes.some(o => o.texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') === termoNormalizado);
  const mostrarCadastrar = filtro.trim() && !jaExiste;

  useEffect(() => {
    if (aberto && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const listHeight = 240; // Max height
      const abreParaCima = rect.bottom + listHeight > viewportHeight && rect.top > listHeight;

      setPosicao({
        top: abreParaCima ? rect.top + window.scrollY - 5 : rect.bottom + window.scrollY + 5,
        left: rect.left + window.scrollX,
        width: rect.width,
        // @ts-ignore
        transformOrigin: abreParaCima ? 'bottom' : 'top'
      });
    }
  }, [aberto, filtro]);

  useEffect(() => {
    const handleClickFora = (e: MouseEvent) => {
      if (
        containerRef.current?.contains(e.target as Node) ||
        portalRef.current?.contains(e.target as Node)
      ) return;
      onAbrirChange(false);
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
    if (!texto || jaExiste) return;
    await onCadastrar(texto);
    onChange(texto);
    setFiltro('');
    onAbrirChange(false);
  };

  return (
    <div className="space-y-1.5" ref={containerRef}>
      <label className="block text-xs font-medium text-[#8CA0BD]">{label} {obrigatorio && '*'}</label>
      <div 
        className="relative flex items-center bg-[#152545] border border-white/10 rounded-xl px-4 py-3 cursor-pointer"
        onClick={() => { onAbrirChange(!aberto); if (!aberto) inputRef.current?.focus(); }}
      >
        <input
          ref={inputRef}
          type="text"
          value={aberto ? filtro : valor}
          onChange={(e) => { setFiltro(e.target.value); onAbrirChange(true); }}
          placeholder={placeholder}
          className="flex-1 bg-transparent border-none outline-none text-base text-white placeholder:text-white/30"
          onKeyDown={(e) => { 
            if (e.key === 'Enter') { e.preventDefault(); handleCadastrar(); } 
            if (e.key === 'Escape') { e.preventDefault(); onAbrirChange(false); }
          }}
        />
        <ChevronDown className="w-5 h-5 text-[#8CA0BD]" />
      </div>

      {aberto && createPortal(
        <div 
          ref={portalRef}
          className="fixed bg-[#0B1730] border border-white/20 rounded-xl shadow-2xl z-[100] max-h-60 overflow-y-auto"
          style={{ top: posicao.top, left: posicao.left, width: posicao.width }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {mostrarCadastrar && (
            <div className="p-3 min-h-[44px] text-base text-[var(--color-primary)] font-bold cursor-pointer hover:bg-white/5 flex items-center gap-2 border-b border-white/10" 
                 onClick={handleCadastrar}>
              <Plus className="w-5 h-5" /> Cadastrar "{filtro.trim()}"
            </div>
          )}
          
          {opcoesFiltradas.length === 0 && !mostrarCadastrar && (
            <div className="p-4 text-sm text-[#8CA0BD] text-center">Nenhum item encontrado.</div>
          )}
          
          {opcoesFiltradas.map(o => (
            <div key={o.id} className="flex items-center justify-between p-3 min-h-[44px] text-base text-white hover:bg-white/5 cursor-pointer" onClick={() => handleEscolha(o.texto)}>
              <div className="flex items-center gap-2">
                 {valor === o.texto && <Check className="w-4 h-4 text-[var(--color-primary)]" />}
                 <span className={valor === o.texto ? 'text-[var(--color-primary)] font-bold' : ''}>{o.texto}</span>
              </div>
              
              {confirmacaoExclusao === o.id ? (
                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                  <span className="text-sm text-white">Excluir?</span>
                  <button className="text-sm font-bold text-red-500" onClick={(e) => { e.stopPropagation(); onExcluir(o.id); setConfirmacaoExclusao(null); if (valor === o.texto) onChange(''); }}>Sim</button>
                  <button className="text-sm font-bold text-white" onClick={(e) => { e.stopPropagation(); setConfirmacaoExclusao(null); }}>Não</button>
                </div>
              ) : (
                <Trash2 className="w-5 h-5 text-red-400 hover:text-red-300" onClick={(e) => { e.stopPropagation(); setConfirmacaoExclusao(o.id); setTimeout(() => setConfirmacaoExclusao(null), 4000); }} />
              )}
            </div>
          ))}
          {onLimparTodos && (
            <div className="border-t border-white/10 p-2">
               <button onClick={onLimparTodos} className="w-full text-sm text-red-400 p-2 hover:bg-red-500/10 rounded-lg">Limpar todos os itens</button>
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  );
};

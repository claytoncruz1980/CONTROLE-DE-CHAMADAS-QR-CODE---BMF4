import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { ChevronDown, Trash2, X, Plus, Check, Search, AlertCircle } from 'lucide-react';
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
  onCadastrar?: (texto: string) => Promise<void>;
  onExcluir?: (id: string) => Promise<void>;
  onLimparTodos?: () => Promise<void>;
  permitirTextoLivre?: boolean;
  obrigatorio?: boolean;
  placeholder?: string;
  aberto: boolean;
  onAbrirChange: (aberto: boolean) => void;
}

export const CampoListaFlutuante: React.FC<CampoListaFlutuanteProps> = ({
  label,
  valor,
  onChange,
  opcoes,
  onCadastrar,
  onExcluir,
  onLimparTodos,
  permitirTextoLivre,
  obrigatorio,
  placeholder,
  aberto,
  onAbrirChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchInputMobileRef = useRef<HTMLInputElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);

  const [filtro, setFiltro] = useState('');
  const [posicaoDesktop, setPosicaoDesktop] = useState({ top: 0, left: 0, width: 0, maxHeight: 240, abreParaCima: false });
  const [confirmacaoExclusao, setConfirmacaoExclusao] = useState<string | null>(null);
  const [confirmandoLimpar, setConfirmandoLimpar] = useState(false);
  const [isMobile, setIsMobile] = useState<boolean>(() => typeof window !== 'undefined' && window.innerWidth < 768);
  const [salvando, setSalvando] = useState(false);
  const [excluindoId, setExcluindoId] = useState<string | null>(null);
  const [erroLocal, setErroLocal] = useState<string | null>(null);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);

  // Monitora tamanho da tela para modo mobile/app
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Monitora altura real visível no celular (evita que o teclado cubra a visualização das opções)
  useEffect(() => {
    if (!isMobile || !aberto) return;
    const updateViewport = () => {
      if (window.visualViewport) {
        setViewportHeight(window.visualViewport.height);
      } else {
        setViewportHeight(window.innerHeight);
      }
    };
    updateViewport();
    window.visualViewport?.addEventListener('resize', updateViewport);
    window.visualViewport?.addEventListener('scroll', updateViewport);
    window.addEventListener('resize', updateViewport);
    return () => {
      window.visualViewport?.removeEventListener('resize', updateViewport);
      window.visualViewport?.removeEventListener('scroll', updateViewport);
      window.removeEventListener('resize', updateViewport);
    };
  }, [isMobile, aberto]);

  // Normalização de texto para busca
  const normalizar = (s: string) =>
    (s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

  const termoNormalizado = normalizar(filtro);

  const opcoesFiltradas = useMemo(() => {
    if (!termoNormalizado) return opcoes;
    return opcoes.filter((o) => normalizar(o.texto).includes(termoNormalizado));
  }, [opcoes, termoNormalizado]);

  const itemExato = useMemo(() => {
    if (!termoNormalizado) return null;
    return opcoes.find((o) => normalizar(o.texto) === termoNormalizado) || null;
  }, [opcoes, termoNormalizado]);

  const mostrarCadastrar = Boolean(filtro.trim() && !itemExato);

  // Cálculo de posição para modo Desktop (ancorado ao input com fixed coords reais do viewport)
  const atualizarPosicaoDesktop = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const listHeight = 240;
    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;
    const abreParaCima = spaceBelow < 200 && spaceAbove > spaceBelow;

    setPosicaoDesktop({
      top: abreParaCima ? Math.max(12, rect.top - listHeight - 6) : rect.bottom + 6,
      left: Math.max(12, rect.left),
      width: rect.width,
      maxHeight: abreParaCima ? Math.min(listHeight, spaceAbove - 24) : Math.min(listHeight, spaceBelow - 24),
      abreParaCima,
    });
  }, []);

  useEffect(() => {
    if (aberto && !isMobile) {
      atualizarPosicaoDesktop();
      // Reposiciona no scroll da janela ou de qualquer elemento pai (modal) e no resize
      window.addEventListener('scroll', atualizarPosicaoDesktop, true);
      window.addEventListener('resize', atualizarPosicaoDesktop);
      return () => {
        window.removeEventListener('scroll', atualizarPosicaoDesktop, true);
        window.removeEventListener('resize', atualizarPosicaoDesktop);
      };
    }
  }, [aberto, isMobile, atualizarPosicaoDesktop]);

  // Ao abrir: limpa busca e estados.
  // IMPORTANTE: NÃO focar automaticamente no mobile, para que o teclado virtual
  // NUNCA suba sozinho cobrindo a lista de opções para o professor.
  useEffect(() => {
    if (aberto) {
      setErroLocal(null);
      setConfirmacaoExclusao(null);
      setConfirmandoLimpar(false);
      setFiltro('');
      setIsInputFocused(false);
      // No desktop o teclado é físico, então o foco direto é conveniente
      if (!isMobile) {
        setTimeout(() => {
          inputRef.current?.focus();
        }, 80);
      }
    }
  }, [aberto, isMobile]);

  // Fechar ao clicar fora (no Desktop)
  useEffect(() => {
    if (!aberto || isMobile) return;
    const handleClickFora = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (containerRef.current?.contains(target) || portalRef.current?.contains(target)) {
        return;
      }
      onAbrirChange(false);
    };

    document.addEventListener('mousedown', handleClickFora);
    document.addEventListener('touchstart', handleClickFora);
    return () => {
      document.removeEventListener('mousedown', handleClickFora);
      document.removeEventListener('touchstart', handleClickFora);
    };
  }, [aberto, isMobile, onAbrirChange]);

  // Tecla ESC fecha
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && aberto) {
        e.preventDefault();
        onAbrirChange(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [aberto, onAbrirChange]);

  const handleEscolha = (texto: string) => {
    onChange(texto);
    setFiltro('');
    setErroLocal(null);
    onAbrirChange(false);
  };

  const handleCadastrar = async () => {
    const textoLimpo = filtro.trim().replace(/\s+/g, ' ');
    if (!textoLimpo || salvando || !onCadastrar) return;

    // Se já existe na lista, apenas seleciona
    if (itemExato) {
      handleEscolha(itemExato.texto);
      return;
    }

    try {
      setSalvando(true);
      setErroLocal(null);
      await onCadastrar(textoLimpo);
      onChange(textoLimpo);
      setFiltro('');
      onAbrirChange(false);
    } catch (err: any) {
      setErroLocal(err.message || 'Erro ao cadastrar.');
    } finally {
      setSalvando(false);
    }
  };

  const confirmarExclusao = async (id: string, e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    if (!onExcluir) return;
    try {
      setExcluindoId(id);
      setErroLocal(null);
      await onExcluir(id);
      const item = opcoes.find((o) => o.id === id);
      if (item && valor === item.texto) {
        onChange('');
      }
      setConfirmacaoExclusao(null);
    } catch (err: any) {
      setErroLocal(err.message || 'Não foi possível excluir.');
    } finally {
      setExcluindoId(null);
    }
  };

  const handleUsarTextoLivre = () => {
    if (filtro.trim()) {
      onChange(filtro.trim());
      setFiltro('');
      onAbrirChange(false);
    }
  };

  const dispensarTeclado = useCallback(() => {
    if (searchInputMobileRef.current) {
      searchInputMobileRef.current.blur();
    }
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setIsInputFocused(false);
  }, []);

  return (
    <div className="space-y-1.5" ref={containerRef}>
      <label className="block text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
        {label} {obrigatorio && <span className="text-[var(--color-primary)]">*</span>}
      </label>

      {/* Campo Trigger principal - otimizado para toque no app */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          onAbrirChange(!aberto);
          if (!aberto && !isMobile) {
            inputRef.current?.focus();
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onAbrirChange(!aberto);
          }
        }}
        className={`group relative flex items-center justify-between bg-[var(--color-bg-header,#0e1e3e)] border rounded-xl px-4 py-3.5 cursor-pointer transition-all ${
          aberto
            ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/20 shadow-lg'
            : 'border-white/10 hover:border-white/20'
        }`}
      >
        <div className="flex-1 flex items-center gap-2 overflow-hidden mr-2">
          {valor ? (
            <div className="flex items-center gap-2 truncate">
              <span className="w-2 h-2 rounded-full bg-[var(--color-primary)] shrink-0" />
              <span className="text-sm sm:text-base font-semibold text-white truncate">{valor}</span>
            </div>
          ) : (
            <span className="text-sm sm:text-base text-white/40 truncate">
              {placeholder || 'Selecione ou cadastre...'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {valor && !aberto && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="p-1 rounded-lg text-[#8CA0BD] hover:text-white hover:bg-white/10 transition-colors"
              title="Limpar seleção"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <ChevronDown
            className={`w-5 h-5 text-[#8CA0BD] transition-transform duration-200 ${
              aberto ? 'rotate-180 text-[var(--color-primary)]' : 'group-hover:text-white'
            }`}
          />
        </div>
      </div>

      {/* PORTAL: MODO MOBILE (Bottom Sheet) vs MODO DESKTOP (Dropdown Flutuante) */}
      {aberto &&
        createPortal(
          isMobile ? (
            /* =================== MODO MOBILE (APP SHEET) =================== */
            <div
              className="fixed inset-0 z-[150] flex flex-col justify-end bg-black/75 backdrop-blur-sm animate-fade-in"
              style={viewportHeight ? { height: `${viewportHeight}px` } : undefined}
            >
              {/* Backdrop clicável para fechar */}
              <div
                className="flex-1"
                onClick={() => {
                  dispensarTeclado();
                  onAbrirChange(false);
                }}
                aria-hidden="true"
              />

              {/* Painel Bottom Sheet no estilo App Nativo */}
              <div
                ref={portalRef}
                className="bg-[#0B1730] border-t border-white/20 rounded-t-3xl shadow-2xl flex flex-col overflow-hidden transition-all duration-150"
                style={{
                  maxHeight: viewportHeight ? `${Math.min(viewportHeight * 0.9, 640)}px` : '85vh',
                }}
              >
                {/* Alça tátil do drawer */}
                <div
                  className="pt-3 pb-1 flex justify-center cursor-pointer"
                  onClick={() => onAbrirChange(false)}
                >
                  <div className="w-12 h-1.5 rounded-full bg-white/25 active:bg-white/40" />
                </div>

                {/* Cabeçalho do Drawer */}
                <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between shrink-0">
                  <div className="flex-1 pr-2">
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <span>{label}</span>
                      {opcoes.length > 0 && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-[var(--color-primary)] font-semibold">
                          {opcoes.length}
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-[#8CA0BD]">
                      Toque na opção desejada para selecionar
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isInputFocused && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={dispensarTeclado}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--color-primary)]/15 border border-[var(--color-primary)]/30 text-[var(--color-primary)] text-xs font-bold flex items-center gap-1 active:scale-95"
                        title="Ocultar teclado para ver todas as opções"
                      >
                        <ChevronDown className="w-4 h-4" />
                        <span>Ocultar teclado</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        dispensarTeclado();
                        onAbrirChange(false);
                      }}
                      className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[#8CA0BD] hover:text-white hover:bg-white/10 active:scale-95"
                      aria-label="Fechar"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Campo de Busca / Cadastro no Mobile */}
                <div className="p-3.5 border-b border-white/10 bg-[#0e1e3e] shrink-0">
                  <div className="relative flex items-center bg-[#152545] border border-white/15 rounded-xl px-3.5 py-2.5 focus-within:border-[var(--color-primary)] focus-within:ring-1 focus-within:ring-[var(--color-primary)]">
                    <Search className="w-4 h-4 text-[#8CA0BD] shrink-0 mr-2.5" />
                    <input
                      ref={searchInputMobileRef}
                      type="text"
                      value={filtro}
                      onFocus={() => setIsInputFocused(true)}
                      onBlur={() => {
                        setTimeout(() => setIsInputFocused(false), 200);
                      }}
                      onChange={(e) => setFiltro(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (mostrarCadastrar) handleCadastrar();
                          else if (opcoesFiltradas.length > 0) handleEscolha(opcoesFiltradas[0].texto);
                        }
                      }}
                      placeholder="Pesquisar ou digitar novo nome..."
                      className="flex-1 bg-transparent border-none outline-none text-base text-white placeholder:text-white/35 font-medium"
                    />
                    {filtro && (
                      <button
                        type="button"
                        onClick={() => setFiltro('')}
                        className="p-1 rounded-md text-[#8CA0BD] hover:text-white mr-1"
                        title="Limpar busca"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                    {isInputFocused && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={dispensarTeclado}
                        className="px-2 py-1 rounded bg-white/10 text-[#8CA0BD] hover:text-white text-[11px] font-semibold"
                        title="Ocultar teclado"
                      >
                        OK
                      </button>
                    )}
                  </div>

                  {/* Feedback de erro */}
                  {erroLocal && (
                    <div className="mt-2.5 flex items-center gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/30 p-2.5 rounded-lg">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{erroLocal}</span>
                    </div>
                  )}

                  {/* Botão de Cadastro Rápido (Se o texto não existe) */}
                  {mostrarCadastrar && onCadastrar && (
                    <button
                      type="button"
                      disabled={salvando}
                      onClick={handleCadastrar}
                      className="mt-2.5 w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2,#10b981)] text-[var(--color-bg-app,#02081a)] font-bold text-sm flex items-center justify-center gap-2 shadow-lg active:scale-[0.99] transition-transform"
                    >
                      <Plus className="w-5 h-5 stroke-[2.5]" />
                      <span>{salvando ? 'Cadastrando...' : `Cadastrar "+ ${filtro.trim()}"`}</span>
                    </button>
                  )}
                </div>

                {/* Lista rolável de opções no Mobile (touch-friendly min-h-[52px], dispensa teclado ao rolar) */}
                <div
                  className="flex-1 overflow-y-auto divide-y divide-white/5 p-2 overscroll-contain"
                  onScroll={dispensarTeclado}
                  onTouchStart={() => {
                    if (isInputFocused) {
                      dispensarTeclado();
                    }
                  }}
                >
                  {opcoesFiltradas.length === 0 && !mostrarCadastrar && (
                    <div className="py-10 px-4 text-center">
                      <p className="text-sm font-medium text-white/60">Nenhum resultado encontrado.</p>
                      <p className="text-xs text-[#8CA0BD] mt-1">Digite um nome no campo acima para cadastrar.</p>
                    </div>
                  )}

                  {opcoesFiltradas.map((o) => {
                    const isSelected = valor === o.texto;
                    const isDeleting = confirmacaoExclusao === o.id;

                    return (
                      <div
                        key={o.id}
                        className={`group flex items-center justify-between p-3.5 min-h-[54px] rounded-xl transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--color-primary)]/15 border border-[var(--color-primary)]/40 text-white'
                            : 'hover:bg-white/5 active:bg-white/10 text-[#E6EDF7]'
                        }`}
                        onClick={() => handleEscolha(o.texto)}
                      >
                        <div className="flex items-center gap-3 overflow-hidden mr-3">
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                              isSelected
                                ? 'bg-[var(--color-primary)] border-[var(--color-primary)] text-[var(--color-bg-app,#02081a)]'
                                : 'border-white/20 bg-white/5'
                            }`}
                          >
                            {isSelected && <Check className="w-4 h-4 stroke-[3]" />}
                          </div>
                          <span className={`text-base truncate ${isSelected ? 'font-bold text-[var(--color-primary)]' : 'font-medium'}`}>
                            {o.texto}
                          </span>
                        </div>

                        {/* Ações de exclusão no item */}
                        {onExcluir && (
                          <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                            {isDeleting ? (
                              <div className="flex items-center gap-2 bg-red-950/80 border border-red-500/50 p-1.5 rounded-lg">
                                <span className="text-xs text-red-300 font-medium pl-1">Excluir?</span>
                                <button
                                  type="button"
                                  disabled={excluindoId === o.id}
                                  onClick={(e) => confirmarExclusao(o.id, e)}
                                  className="px-2.5 py-1 bg-red-600 hover:bg-red-500 active:bg-red-700 text-white text-xs font-bold rounded"
                                >
                                  {excluindoId === o.id ? '...' : 'Sim'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmacaoExclusao(null)}
                                  className="px-2 py-1 bg-white/10 hover:bg-white/20 text-white text-xs rounded"
                                >
                                  Não
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmacaoExclusao(o.id);
                                }}
                                className="p-2.5 rounded-lg text-[#8CA0BD] hover:text-red-400 active:text-red-300 transition-colors"
                                title="Excluir item"
                              >
                                <Trash2 className="w-5 h-5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Rodapé Mobile: Texto livre ou Limpar todos */}
                <div className="p-3 border-t border-white/10 bg-[#070e1e] flex flex-col gap-2 shrink-0">
                  {permitirTextoLivre && filtro.trim() && (
                    <button
                      type="button"
                      onClick={handleUsarTextoLivre}
                      className="w-full py-2.5 px-3 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      Usar "{filtro.trim()}" apenas nesta aula (sem salvar no banco)
                    </button>
                  )}

                  {onLimparTodos && (
                    confirmandoLimpar ? (
                      <div className="flex items-center justify-between bg-red-500/10 border border-red-500/30 p-2.5 rounded-xl">
                        <span className="text-xs text-red-300">Apagar todos os itens cadastrados?</span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await onLimparTodos();
                              setConfirmandoLimpar(false);
                            }}
                            className="px-3 py-1 bg-red-600 text-white text-xs font-bold rounded-lg"
                          >
                            Sim, limpar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmandoLimpar(false)}
                            className="px-2.5 py-1 bg-white/10 text-white text-xs rounded-lg"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmandoLimpar(true)}
                        className="w-full text-center text-xs text-red-400/80 hover:text-red-300 py-1"
                      >
                        Limpar todos os títulos cadastrados
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* =================== MODO DESKTOP (Dropdown Flutuante Ancorado) =================== */
            <div
              ref={portalRef}
              className="fixed bg-[#0B1730] border border-white/20 rounded-2xl shadow-2xl z-[150] overflow-hidden flex flex-col animate-scale-in"
              style={{
                top: posicaoDesktop.top,
                left: posicaoDesktop.left,
                width: posicaoDesktop.width,
                maxHeight: posicaoDesktop.maxHeight,
              }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              {/* Barra de Busca rápida Desktop */}
              <div className="p-2 border-b border-white/10 bg-[#0e1e3e] shrink-0">
                <div className="relative flex items-center bg-[#152545] border border-white/10 rounded-lg px-2.5 py-1.5 focus-within:border-[var(--color-primary)]">
                  <Search className="w-3.5 h-3.5 text-[#8CA0BD] mr-2 shrink-0" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={filtro}
                    onChange={(e) => setFiltro(e.target.value)}
                    placeholder="Filtrar ou cadastrar..."
                    className="w-full bg-transparent border-none outline-none text-xs text-white placeholder:text-white/30"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (mostrarCadastrar) handleCadastrar();
                        else if (opcoesFiltradas.length > 0) handleEscolha(opcoesFiltradas[0].texto);
                      }
                    }}
                  />
                  {filtro && (
                    <button
                      type="button"
                      onClick={() => setFiltro('')}
                      className="text-[#8CA0BD] hover:text-white p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Linha de Cadastro Rápido se não existir */}
              {mostrarCadastrar && (
                <div
                  className="p-2.5 text-xs font-bold text-[var(--color-primary)] bg-[var(--color-primary)]/10 hover:bg-[var(--color-primary)]/20 cursor-pointer flex items-center justify-between border-b border-white/10 shrink-0"
                  onClick={handleCadastrar}
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{salvando ? 'Cadastrando...' : `Cadastrar "${filtro.trim()}"`}</span>
                  </div>
                  <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--color-primary)]/20 text-[var(--color-primary)]">
                    Enter
                  </span>
                </div>
              )}

              {erroLocal && (
                <div className="p-2 text-xs text-red-400 bg-red-500/10 border-b border-red-500/20 shrink-0">
                  {erroLocal}
                </div>
              )}

              {/* Lista rolável */}
              <div className="overflow-y-auto flex-1 divide-y divide-white/5">
                {opcoesFiltradas.length === 0 && !mostrarCadastrar && (
                  <div className="p-4 text-xs text-[#8CA0BD] text-center">Nenhum item encontrado.</div>
                )}

                {opcoesFiltradas.map((o) => {
                  const isSelected = valor === o.texto;
                  const isDeleting = confirmacaoExclusao === o.id;

                  return (
                    <div
                      key={o.id}
                      className={`flex items-center justify-between px-3 py-2 text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--color-primary)]/15 text-white font-bold'
                          : 'hover:bg-white/5 text-[#E6EDF7]'
                      }`}
                      onClick={() => handleEscolha(o.texto)}
                    >
                      <div className="flex items-center gap-2 truncate pr-2">
                        {isSelected ? (
                          <Check className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-white/20 shrink-0" />
                        )}
                        <span className={`truncate ${isSelected ? 'text-[var(--color-primary)]' : ''}`}>
                          {o.texto}
                        </span>
                      </div>

                      {/* Botão de Excluir */}
                      <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                        {isDeleting ? (
                          <div className="flex items-center gap-1.5 bg-red-950 px-1.5 py-0.5 rounded border border-red-500/40">
                            <span className="text-[10px] text-red-300">Excluir?</span>
                            <button
                              type="button"
                              onClick={(e) => confirmarExclusao(o.id, e)}
                              className="text-[10px] font-bold text-red-400 hover:text-red-300"
                            >
                              Sim
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmacaoExclusao(null)}
                              className="text-[10px] text-white hover:text-slate-300"
                            >
                              Não
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmacaoExclusao(o.id);
                            }}
                            className="p-1 rounded text-[#8CA0BD] hover:text-red-400 hover:bg-white/5 transition-colors"
                            title="Excluir"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Rodapé Desktop */}
              {onLimparTodos && (
                <div className="p-1.5 border-t border-white/10 bg-[#070e1e] shrink-0">
                  <button
                    type="button"
                    onClick={onLimparTodos}
                    className="w-full text-[11px] text-red-400/80 hover:text-red-300 hover:bg-red-500/10 py-1 px-2 rounded text-center transition-colors"
                  >
                    Limpar todos os títulos
                  </button>
                </div>
              )}
            </div>
          ),
          document.body
        )}
    </div>
  );
};

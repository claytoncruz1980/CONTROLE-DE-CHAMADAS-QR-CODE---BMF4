import React from 'react';
import { ShieldAlert, Heart, Microscope, Check, FileText } from 'lucide-react';
import {
  NORMAS_BIOSSEGURANCA_GERAIS,
  OPCOES_BIOSSEGURANCA_ANATOMIA,
  OPCOES_BIOSSEGURANCA_HISTOLOGIA,
  isBiossegurancaChipSelected,
  toggleBiossegurancaChip,
} from '../lib/biosseguranca';

interface ObservacoesBiossegurancaFieldProps {
  value: string;
  onChange: (nextValue: string) => void;
  laboratorioSugestao?: 'anatomia' | 'histologia' | 'integrado' | string | null;
  tipoAula?: 'teorica' | 'pratica' | 'atividade' | string | null;
}

export const ObservacoesBiossegurancaField: React.FC<ObservacoesBiossegurancaFieldProps> = ({
  value,
  onChange,
  laboratorioSugestao,
  tipoAula,
}) => {
  const isTeorica = tipoAula === 'teorica' && (!laboratorioSugestao || laboratorioSugestao === 'nenhum');

  const renderChipButton = (texto: string, destaque: 'anatomia' | 'histologia') => {
    const ativo = isBiossegurancaChipSelected(value, texto);
    const activeStyles =
      destaque === 'anatomia'
        ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-sm ring-1 ring-amber-400/40'
        : 'bg-cyan-500/20 border-cyan-400 text-cyan-200 shadow-sm ring-1 ring-cyan-400/40';
    const inactiveStyles =
      'bg-[var(--color-bg-header)] border-white/10 text-[#CBD5E1] hover:border-white/25 hover:text-white';

    return (
      <button
        key={texto}
        type="button"
        onClick={() => onChange(toggleBiossegurancaChip(value, texto))}
        className={`inline-flex items-center gap-1.5 text-left px-3 py-2 rounded-xl border text-xs font-medium transition-all ${
          ativo ? activeStyles : inactiveStyles
        }`}
      >
        <span
          className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 border ${
            ativo
              ? destaque === 'anatomia'
                ? 'bg-amber-400 border-amber-300 text-slate-950'
                : 'bg-cyan-400 border-cyan-300 text-slate-950'
              : 'border-white/20 bg-white/5 text-transparent'
          }`}
        >
          <Check className="w-3 h-3 stroke-[3]" />
        </span>
        <span className="leading-snug">{texto}</span>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="flex items-center gap-1.5 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
          <span>Observações e Normas de Biossegurança</span>
        </label>
        <span className="text-[11px] text-[#8CA0BD]">
          {isTeorica
            ? 'Dispensado em sala normal • Ativo em aulas de laboratório'
            : 'Aviso fixo incluso no comprovante e PDF'}
        </span>
      </div>

      {/* 1. AVISO DE BIOSSEGURANÇA (GERAL / LABORATÓRIO) */}
      {isTeorica ? (
        <div className="bg-sky-500/10 border border-sky-500/25 rounded-2xl p-4 space-y-2 select-none">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-300 uppercase tracking-wider">
              <ShieldAlert className="w-4 h-4 shrink-0 text-sky-400" />
              <span>Normas de Laboratório (Dispensadas em Aula Teórica)</span>
            </div>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-200 border border-sky-500/30">
              Sala de Aula Normal
            </span>
          </div>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">
            Como esta é uma aula teórica realizada em sala de aula convencional, o aviso de biossegurança de laboratório (jaleco obrigatório, formol e peças anatômicas) é <strong>dispensado</strong> e não aparecerá no comprovante do aluno.
          </p>
        </div>
      ) : (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 space-y-2.5 select-none">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-400" />
              <span>Normas Gerais Obrigatórias (Laboratório)</span>
            </div>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-200 border border-amber-500/30">
              Obrigatório no Laboratório
            </span>
          </div>
          <ul className="space-y-1.5 text-xs text-[#E6EDF7] leading-relaxed">
            {NORMAS_BIOSSEGURANCA_GERAIS.map((norma) => (
              <li key={norma.titulo} className="flex items-start gap-2">
                <span className="text-amber-400 font-bold mt-0.5">•</span>
                <span>
                  <strong className="text-amber-200">{norma.titulo}:</strong> {norma.texto}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 2. OPÇÕES RÁPIDAS POR AMBIENTE (ANATOMIA E HISTOLOGIA) */}
      <div className="bg-[var(--color-bg-header)] border border-white/10 rounded-2xl p-4 space-y-4">
        <div className="text-[11px] font-semibold text-[#8CA0BD] uppercase tracking-wider">
          Seleção Rápida por Laboratório (clique para adicionar ou remover)
        </div>

        {/* Categoria Anatomia */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
            <Heart className="w-3.5 h-3.5 text-amber-400" />
            <span>Anatomia</span>
            {laboratorioSugestao === 'anatomia' && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-200">
                Lab. selecionado
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {OPCOES_BIOSSEGURANCA_ANATOMIA.map((op) => renderChipButton(op, 'anatomia'))}
          </div>
        </div>

        <div className="border-t border-white/5" />

        {/* Categoria Histologia */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
            <Microscope className="w-3.5 h-3.5 text-cyan-400" />
            <span>Histologia</span>
            {laboratorioSugestao === 'histologia' && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-200">
                Lab. selecionado
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {OPCOES_BIOSSEGURANCA_HISTOLOGIA.map((op) => renderChipButton(op, 'histologia'))}
          </div>
        </div>
      </div>

      {/* 3. TEXTO LIVRE */}
      <div>
        <label className="flex items-center justify-between text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider mb-2">
          <span className="inline-flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-[var(--color-primary)]" />
            <span>Observações Adicionais da Aula</span>
          </span>
          {value.trim() && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="text-[11px] font-semibold text-[#8CA0BD] hover:text-red-300 normal-case transition-colors"
            >
              Limpar texto
            </button>
          )}
        </label>
        <textarea
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Selecione os itens acima ou digite outras orientações de biossegurança, materiais ou avisos para a aula..."
          className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-[#8CA0BD]/60 focus:outline-none focus:border-[var(--color-primary)] leading-relaxed"
        />
      </div>
    </div>
  );
};

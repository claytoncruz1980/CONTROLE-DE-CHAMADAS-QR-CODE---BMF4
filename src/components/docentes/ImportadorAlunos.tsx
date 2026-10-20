import React, { useRef, useState } from 'react';
import { FileUp, ClipboardPaste, Trash2 } from 'lucide-react';
import { AlunoImport, lerArquivoAlunos, parseTextoAlunos } from '../../lib/importAlunos';
import { btnGhost, btnPrimary, ErroBox, inputCls } from './ui';

interface Props {
  rows: AlunoImport[];
  onChange: (rows: AlunoImport[]) => void;
}

// Carrega arquivo (Excel, CSV, Word, PDF) ou texto colado e mostra a lista para conferir.
export const ImportadorAlunos: React.FC<Props> = ({ rows, onChange }) => {
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [colando, setColando] = useState(false);
  const [texto, setTexto] = useState('');
  const [arrastando, setArrastando] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const juntar = (novos: AlunoImport[]) => {
    const mapa = new Map<string, AlunoImport>();
    [...rows, ...novos].forEach(r => mapa.set(r.ra, r));
    onChange(Array.from(mapa.values()));
  };

  const processarArquivo = async (file: File) => {
    try {
      setErro(null);
      setAviso(null);
      setLendo(true);
      const lidos = await lerArquivoAlunos(file);
      if (lidos.length === 0) {
        setAviso('Nenhum aluno reconhecido. A lista precisa ter o RA (5 a 12 números) e o nome em cada linha.');
      } else {
        juntar(lidos);
        setAviso(`${lidos.length} aluno(s) lido(s) de "${file.name}".`);
      }
    } catch (e: any) {
      console.error('Erro ao ler arquivo:', e);
      setErro(e?.message || 'Não foi possível ler o arquivo. Verifique o formato.');
    } finally {
      setLendo(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const processarTexto = () => {
    const lidos = parseTextoAlunos(texto);
    if (lidos.length === 0) {
      setAviso('Nenhum aluno reconhecido no texto. Use uma linha por aluno com RA e nome.');
      return;
    }
    juntar(lidos);
    setAviso(`${lidos.length} aluno(s) lido(s) do texto colado.`);
    setTexto('');
    setColando(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2 flex-wrap">
        <button type="button" className={btnPrimary} onClick={() => inputRef.current?.click()} disabled={lendo}>
          <FileUp className="w-4 h-4" />
          {lendo ? 'Lendo arquivo...' : 'Carregar Arquivo (Word / PDF / Excel)'}
        </button>
        <button type="button" className={btnGhost} onClick={() => setColando(!colando)}>
          <ClipboardPaste className="w-4 h-4" />
          Colar / Digitar Lista
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv,.txt,.docx,.pdf"
          className="hidden"
          onChange={e => {
            const f = e.target.files?.[0];
            if (f) processarArquivo(f);
          }}
        />
      </div>

      {colando && (
        <div className="space-y-2">
          <textarea
            value={texto}
            onChange={e => setTexto(e.target.value)}
            rows={6}
            placeholder={'Uma linha por aluno:\n20261023  Ana Souza Lima\n20261024  Bruno Alves'}
            className={`${inputCls} font-mono text-xs`}
          />
          <button type="button" className={btnPrimary} onClick={processarTexto} disabled={!texto.trim()}>
            Ler lista colada
          </button>
        </div>
      )}

      {rows.length === 0 && !colando && (
        <div
          onDragOver={e => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={e => {
            e.preventDefault();
            setArrastando(false);
            const f = e.dataTransfer.files?.[0];
            if (f) processarArquivo(f);
          }}
          onClick={() => inputRef.current?.click()}
          className={`cursor-pointer border-2 border-dashed rounded-2xl p-6 text-center text-xs text-[#8CA0BD] transition-colors ${
            arrastando ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/5' : 'border-white/15'
          }`}
        >
          Arraste o arquivo aqui ou clique para selecionar
          <div className="mt-1 opacity-70">Excel (.xlsx, .xls, .csv) · Word (.docx) · PDF (.pdf)</div>
        </div>
      )}

      <ErroBox msg={erro} />
      {aviso && !erro && (
        <div className="bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/30 text-[var(--color-primary)] p-3 rounded-xl text-xs">
          {aviso}
        </div>
      )}

      {rows.length > 0 && (
        <div className="border border-white/10 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-3.5 py-2 bg-white/[0.03] text-xs">
            <span className="font-semibold text-white">{rows.length} aluno(s) para importar</span>
            <button type="button" className="text-red-400 hover:underline" onClick={() => onChange([])}>
              Limpar lista
            </button>
          </div>
          <div className="max-h-56 overflow-y-auto divide-y divide-white/5">
            {rows.map(r => (
              <div key={r.ra} className="flex items-center gap-3 px-3.5 py-2 text-xs">
                <span className="font-mono text-[var(--color-primary)] w-28 shrink-0">{r.ra}</span>
                <span className="flex-1 text-white truncate">{r.nome}</span>
                <button
                  type="button"
                  className="text-[#8CA0BD] hover:text-red-400"
                  onClick={() => onChange(rows.filter(x => x.ra !== r.ra))}
                  title="Remover da lista"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

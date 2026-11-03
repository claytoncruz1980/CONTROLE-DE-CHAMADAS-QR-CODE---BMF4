import React, { useState } from 'react';
import { Turma } from '../../types/db';
import { dbOps } from '../../data/repository';
import { AlunoImport } from '../../lib/importAlunos';
import { ImportadorAlunos } from './ImportadorAlunos';
import { btnGhost, btnPrimary, ErroBox, inputCls, labelCls, Modal, Notify } from './ui';
import { useConfirm } from '../ConfirmProvider';

interface Props {
  turmas: Turma[];
  turmaInicialId: string;
  notify: Notify;
  onClose: () => void;
  onImportado?: (turmaId: string) => void;
}

export const ImportarAlunosModal: React.FC<Props> = ({ turmas, turmaInicialId, notify, onClose, onImportado }) => {
  const { confirmar: confirmarModal } = useConfirm();
  const [turmaId, setTurmaId] = useState(turmaInicialId || turmas[0]?.id || '');
  const [rows, setRows] = useState<AlunoImport[]>([]);
  const [substituir, setSubstituir] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const executarImportacao = async () => {
    if (!turmaId) return setErro('Escolha a turma de destino.');
    if (rows.length === 0) return setErro('A lista está vazia.');
    const destino = turmas.find(t => t.id === turmaId);
    if (substituir) {
      const ok = await confirmarModal({
        titulo: 'Substituir Alunos da Turma?',
        mensagem: `Substituir: os alunos da turma ${destino?.nome} que NÃO estão na lista serão removidos da turma. Continuar?`,
        confirmarTexto: 'Substituir Alunos',
        tom: 'aviso',
      });
      if (!ok) return;
    }
    try {
      setSalvando(true);
      setErro(null);
      const r = await dbOps.importarAlunosNaTurma(turmaId, rows, substituir);
      notify(
        `Importação concluída em ${destino?.nome}: ${r.criados} novo(s), ${r.existentes} já cadastrado(s)` +
          (substituir ? `, ${r.removidos} removido(s) da turma.` : '.')
      );
      onImportado?.(turmaId);
      onClose();
    } catch (err: any) {
      setErro((err.message || 'Erro ao importar.') + ' Pode tentar de novo: o que já foi gravado não duplica.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Modal
      wide
      title="Importar Alunos para a Turma"
      subtitle="Planilhas, listas em PDF, arquivos Word ou texto colado"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={`${btnGhost} flex-1`} onClick={onClose}>Cancelar</button>
          <button type="button" className={`${btnPrimary} flex-1`} onClick={executarImportacao} disabled={salvando || rows.length === 0}>
            {salvando ? 'Importando...' : `Confirmar e Importar (${rows.length} alunos)`}
          </button>
        </>
      }
    >
      <ErroBox msg={erro} />
      <div className="bg-[var(--color-bg-header)] rounded-2xl p-4 space-y-3 border border-white/5">
        <div>
          <label className={labelCls}>Turma de destino *</label>
          <select className={inputCls} value={turmaId} onChange={e => setTurmaId(e.target.value)}>
            {turmas.map(t => <option key={t.id} value={t.id}>{t.nome} — {t.semestre}</option>)}
          </select>
        </div>
        <label className="flex items-center gap-2 text-xs text-[#8CA0BD] cursor-pointer">
          <input type="checkbox" checked={substituir} onChange={e => setSubstituir(e.target.checked)} />
          Substituir alunos existentes desta turma (quem não estiver na lista sai da turma)
        </label>
      </div>
      <ImportadorAlunos rows={rows} onChange={setRows} />
    </Modal>
  );
};

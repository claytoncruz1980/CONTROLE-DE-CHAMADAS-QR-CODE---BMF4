import React, { useState, useMemo } from 'react';
import { Turma, Disciplina, Aluno, Presenca, Chamada, Nota, Atividade, Professor } from '../types/db';
import { dbOps } from '../data/repository';
import {
  BarChart2,
  Download,
  FileSpreadsheet,
  AlertTriangle,
  Calendar,
  Clock,
  Trash2,
  Eye,
  Filter,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Users,
  Search,
  Layers,
  BookOpen,
  X,
  FileText,
  RefreshCw,
  Check,
  ChevronRight,
  Edit3,
  Share2,
  ShieldAlert,
  FlaskConical
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { playDeleteSound, playDenialSound, playPositiveSound } from '../lib/sound';
import { RelatorioShareModal, RelatorioSharePayload } from '../components/RelatorioShareModal';
import { ObservacoesBiossegurancaField } from '../components/ObservacoesBiossegurancaField';
import {
  NORMAS_BIOSSEGURANCA_GERAIS,
  NORMAS_BIOSSEGURANCA_TEXTO_COMPLETO,
  formatarLaboratorioLabel,
  isBiossegurancaRequerida,
} from '../lib/biosseguranca';

interface RelatoriosPageProps {
  turmas: Turma[];
  selectedTurmaId: string;
  disciplinas: Disciplina[];
  alunos: Aluno[];
  turmaAlunos: { turma_id: string; aluno_id: string }[];
  presencas: Presenca[];
  chamadas: Chamada[];
  notas: Nota[];
  atividades: Atividade[];
  professores?: Professor[];
  currentProfessor?: Professor | null;
  onPresencasChange?: () => void | Promise<void>;
}

export const RelatoriosPage: React.FC<RelatoriosPageProps> = ({
  turmas,
  selectedTurmaId,
  disciplinas,
  alunos,
  turmaAlunos,
  presencas,
  chamadas,
  notas,
  atividades,
  professores = [],
  currentProfessor = null,
  onPresencasChange,
}) => {
  // Aba principal
  const [activeTab, setActiveTab] = useState<'relatorios_chamadas' | 'frequencia_alunos'>('relatorios_chamadas');

  // Filtros para Relatórios de Chamadas
  const [filtroDia, setFiltroDia] = useState<string>(''); // YYYY-MM-DD ou vazio
  const [filtroTurmaId, setFiltroTurmaId] = useState<string>(selectedTurmaId || 'todas');
  const [filtroHorarioTipo, setFiltroHorarioTipo] = useState<'todos' | 'manha' | 'tarde' | 'noite' | 'especifico'>('todos');
  const [filtroHoraEspecifica, setFiltroHoraEspecifica] = useState<string>('');
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'encerrada' | 'aberta'>('todos');
  const [buscaChamada, setBuscaChamada] = useState<string>('');

  // Modal de Detalhes da Chamada e Correção Pós-Encerramento
  const [chamadaDetalhes, setChamadaDetalhes] = useState<Chamada | null>(null);
  const [editandoPresencas, setEditandoPresencas] = useState(false);
  const [salvandoCelula, setSalvandoCelula] = useState<string | null>(null);
  const [editandoObs, setEditandoObs] = useState(false);
  const [obsDraft, setObsDraft] = useState('');
  const [salvandoObs, setSalvandoObs] = useState(false);

  // Modal de Confirmação de Exclusão
  const [chamadaParaExcluir, setChamadaParaExcluir] = useState<Chamada | null>(null);
  const [excluindo, setExcluindo] = useState(false);
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);
  const [mensagemErro, setMensagemErro] = useState<string | null>(null);
  const [sharePayload, setSharePayload] = useState<RelatorioSharePayload | null>(null);
  
  // Bulk selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkExcluindo, setBulkExcluindo] = useState(false);

  // Filtros originais da Frequência de Alunos (mantidos 100%)
  const [filtroAlerta, setFiltroAlerta] = useState(false);
  const [selectedDiscId, setSelectedDiscId] = useState<string>('todos');
  const [selectedPeriodo, setSelectedPeriodo] = useState<'todos' | '1a' | '2a'>('todos');
  const [selectedFreqTurmaId, setSelectedFreqTurmaId] = useState<string>(selectedTurmaId || turmas[0]?.id || '');

  // Atualiza se selectedTurmaId mudar no cabeçalho
  React.useEffect(() => {
    if (selectedTurmaId) {
      if (!filtroTurmaId || filtroTurmaId === 'todas') {
        // mantém ou deixa flexível
      }
      if (!selectedFreqTurmaId) {
        setSelectedFreqTurmaId(selectedTurmaId);
      }
    }
  }, [selectedTurmaId]);

  // Mapas rápidos para nomes
  const turmasMap = useMemo(() => new Map(turmas.map(t => [t.id, t])), [turmas]);
  const discMap = useMemo(() => new Map(disciplinas.map(d => [d.id, d])), [disciplinas]);
  const profMap = useMemo(() => new Map(professores.map(p => [p.id, p])), [professores]);
  const alunosMap = useMemo(() => new Map(alunos.map(a => [a.id, a])), [alunos]);
  const atividadesMap = useMemo(() => new Map(atividades.map(at => [at.id, at])), [atividades]);

  // Função auxiliar para determinar o turno de um horário
  const classificarTurno = (horaStr?: string | null): 'manha' | 'tarde' | 'noite' | 'desconhecido' => {
    if (!horaStr) return 'desconhecido';
    const match = horaStr.match(/^(\d{1,2})/);
    if (!match) return 'desconhecido';
    const h = parseInt(match[1], 10);
    if (h >= 6 && h < 12) return 'manha';
    if (h >= 12 && h < 18) return 'tarde';
    return 'noite';
  };

  // Formatação de data em PT-BR
  const formatarData = (dataStr: string) => {
    if (!dataStr) return 'Sem data';
    const parts = dataStr.split('-');
    if (parts.length === 3) {
      const [ano, mes, dia] = parts;
      const d = new Date(Number(ano), Number(mes) - 1, Number(dia));
      const diaSemana = d.toLocaleDateString('pt-BR', { weekday: 'short' });
      return `${dia}/${mes}/${ano} (${diaSemana.replace('.', '')})`;
    }
    return dataStr;
  };

  // Formatação de horário
  const formatarHorario = (c: Chamada) => {
    if (c.hora_inicio && c.hora_fim) {
      return `${c.hora_inicio.slice(0, 5)} às ${c.hora_fim.slice(0, 5)}`;
    }
    if (c.hora_inicio) {
      return `${c.hora_inicio.slice(0, 5)}`;
    }
    if (c.created_at) {
      try {
        const d = new Date(c.created_at);
        return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      } catch {
        return '--:--';
      }
    }
    return 'Horário não informado';
  };

  // ==========================================
  // FILTRAGEM DOS RELATÓRIOS DE CHAMADAS
  // ==========================================
  const chamadasFiltradas = useMemo(() => {
    return chamadas.filter(c => {
      // 1. Filtro por Turma
      if (filtroTurmaId !== 'todas' && c.turma_id !== filtroTurmaId) {
        return false;
      }

      // 2. Filtro por Dia
      if (filtroDia) {
        if (c.data_aula !== filtroDia) {
          return false;
        }
      }

      // 3. Filtro por Horário
      const horaEfetiva = c.hora_inicio || (c.created_at ? new Date(c.created_at).toTimeString().slice(0, 5) : null);
      if (filtroHorarioTipo === 'manha' || filtroHorarioTipo === 'tarde' || filtroHorarioTipo === 'noite') {
        const turno = classificarTurno(horaEfetiva);
        if (turno !== filtroHorarioTipo) {
          return false;
        }
      } else if (filtroHorarioTipo === 'especifico' && filtroHoraEspecifica) {
        if (!horaEfetiva || !horaEfetiva.startsWith(filtroHoraEspecifica)) {
          return false;
        }
      }

      // 4. Filtro por Status
      if (filtroStatus !== 'todos' && c.status !== filtroStatus) {
        return false;
      }

      // 5. Busca textual (título, disciplina, código, professor)
      if (buscaChamada.trim()) {
        const q = buscaChamada.toLowerCase();
        const discNome = discMap.get(c.disciplina_id)?.nome?.toLowerCase() || '';
        const profNome = c.professor_id ? profMap.get(c.professor_id)?.nome?.toLowerCase() || '' : '';
        const titulo = (c.titulo || '').toLowerCase();
        const codigo = (c.codigo || '').toLowerCase();
        const obs = (c.observacoes || '').toLowerCase();
        if (
          !discNome.includes(q) &&
          !profNome.includes(q) &&
          !titulo.includes(q) &&
          !codigo.includes(q) &&
          !obs.includes(q)
        ) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      // Ordena por data decrescente e depois por hora de criação
      const dataDiff = (b.data_aula || '').localeCompare(a.data_aula || '');
      if (dataDiff !== 0) return dataDiff;
      return (b.created_at || '').localeCompare(a.created_at || '');
    });
  }, [chamadas, filtroTurmaId, filtroDia, filtroHorarioTipo, filtroHoraEspecifica, filtroStatus, buscaChamada, discMap, profMap]);

  // Estatísticas de uma chamada específica (contabilizando 1ª e 2ª aula separadamente)
  const getChamadaStats = (c: Chamada) => {
    const alunosDaTurma = turmaAlunos.filter(ta => ta.turma_id === c.turma_id);
    const totalAlunos = alunosDaTurma.length;
    const chamadasPresencas = presencas.filter(p => p.chamada_id === c.id);
    const presencaMap = new Map<string, Presenca>();
    for (const p of chamadasPresencas) {
      presencaMap.set(`${p.aluno_id}:${p.periodo}`, p);
    }

    const isIntegral = c.formato === 'integral' || c.tipo_aula === 'atividade';
    const temRegistros2a = chamadasPresencas.some(p => p.periodo === '2a');
    const periodos: ('1a' | '2a')[] =
      temRegistros2a || isIntegral || Boolean(c.p2_aberta_em) || c.etapa === 'p2_aberta' || (c.status === 'encerrada' && chamadasPresencas.length === 0)
        ? ['1a', '2a']
        : ['1a'];

    let presentesCount = 0;
    let justificadasCount = 0;
    let faltasCount = 0;
    let presentes1a = 0;
    let faltas1a = 0;
    let presentes2a = 0;
    let faltas2a = 0;

    if (totalAlunos > 0) {
      for (const { aluno_id } of alunosDaTurma) {
        for (const per of periodos) {
          const reg = presencaMap.get(`${aluno_id}:${per}`);
          const isPres = reg?.status === 'presente' || reg?.status === 'justificada';
          const isJust = reg?.status === 'justificada';
          const isFalta = reg?.status === 'falta' || (!reg && c.status === 'encerrada');

          if (isPres) {
            presentesCount++;
            if (per === '1a') presentes1a++;
            else presentes2a++;
          }
          if (isJust) {
            justificadasCount++;
          }
          if (isFalta) {
            faltasCount++;
            if (per === '1a') faltas1a++;
            else faltas2a++;
          }
        }
      }
    } else {
      for (const reg of chamadasPresencas) {
        if (reg.status === 'presente' || reg.status === 'justificada') {
          presentesCount++;
          if (reg.periodo === '1a') presentes1a++;
          else if (reg.periodo === '2a') presentes2a++;
        }
        if (reg.status === 'justificada') justificadasCount++;
        if (reg.status === 'falta') {
          faltasCount++;
          if (reg.periodo === '1a') faltas1a++;
          else if (reg.periodo === '2a') faltas2a++;
        }
      }
    }

    const totalPeriodos = totalAlunos > 0 ? totalAlunos * periodos.length : presentesCount + faltasCount;
    const taxaPresenca = totalPeriodos > 0 ? (presentesCount / totalPeriodos) * 100 : 0;

    return {
      totalAlunos,
      totalPeriodos,
      periodosCount: periodos.length,
      presentesCount,
      justificadasCount,
      faltasCount,
      presentes1a,
      faltas1a,
      presentes2a,
      faltas2a,
      taxaPresenca,
      totalRegistros: chamadasPresencas.length
    };
  };

  // Correção de presença ou falta no relatório (chamada aberta ou encerrada)
  const handleCorrigirPresenca = async (
    chamadaId: string,
    alunoId: string,
    periodo: '1a' | '2a',
    novoStatus: 'presente' | 'falta' | 'justificada',
    origemAtual?: string
  ) => {
    const chave = `${alunoId}:${periodo}`;
    try {
      setSalvandoCelula(chave);
      setMensagemErro(null);
      await dbOps.upsertPresenca({
        chamada_id: chamadaId,
        aluno_id: alunoId,
        periodo,
        status: novoStatus,
        origem: origemAtual && origemAtual !== 'manual' && novoStatus === 'presente' ? origemAtual : 'manual',
        registrado_por: currentProfessor?.id,
      });
      await onPresencasChange?.();
      playPositiveSound();
    } catch (err: any) {
      console.error('Erro ao corrigir presença:', err);
      playDenialSound();
      setMensagemErro(err.message || 'Erro ao corrigir registro de presença.');
    } finally {
      setSalvandoCelula(null);
    }
  };

  // Exclusão de Relatório de Chamada
  const handleConfirmarExclusao = async () => {
    if (chamadaParaExcluir) {
      try {
        setExcluindo(true);
        setMensagemErro(null);
        await dbOps.excluirChamada(chamadaParaExcluir.id);
        playDeleteSound();
        setMensagemSucesso('Relatório de chamada excluído com sucesso!');
        if (chamadaDetalhes?.id === chamadaParaExcluir.id) {
          setChamadaDetalhes(null);
        }
        setChamadaParaExcluir(null);
        setSelectedIds(prev => {
          const next = new Set(prev);
          next.delete(chamadaParaExcluir.id);
          return next;
        });
        setTimeout(() => setMensagemSucesso(null), 4000);
      } catch (err: any) {
        console.error('Erro ao excluir chamada:', err);
        playDenialSound();
        setMensagemErro(err.message || 'Erro ao excluir o relatório da chamada.');
      } finally {
        setExcluindo(false);
      }
    } else if (selectedIds.size > 0) {
      // Bulk Delete
      try {
        setBulkExcluindo(true);
        setMensagemErro(null);
        for (const id of selectedIds) {
          await dbOps.excluirChamada(id);
        }
        playDeleteSound();
        setMensagemSucesso(`${selectedIds.size} relatórios excluídos com sucesso!`);
        setSelectedIds(new Set());
        setTimeout(() => setMensagemSucesso(null), 4000);
      } catch (err: any) {
        console.error('Erro ao excluir chamadas:', err);
        playDenialSound();
        setMensagemErro(err.message || 'Erro ao excluir os relatórios.');
      } finally {
        setBulkExcluindo(false);
      }
    }
  };

  const truncarParaUrl = (texto: string, maxLen = 1350) => {
    if (texto.length <= maxLen) return texto;
    const corte = texto.slice(0, maxLen);
    const ultimaQuebra = corte.lastIndexOf('\n');
    const base = ultimaQuebra > 200 ? corte.slice(0, ultimaQuebra) : corte;
    return `${base}\n...\n(Lista completa no arquivo PDF anexo ou copiada na área de transferência)`;
  };

  const workbookParaBlob = (wb: XLSX.WorkBook, filename: string) => {
    const arr = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    return {
      blob: new Blob([arr], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      filename,
    };
  };

  const adicionarBlocoBiossegurancaPdf = (
    doc: jsPDF,
    startY: number,
    observacoes?: string | null,
    tipoAula?: string | null,
    laboratorio?: string | null
  ): number => {
    const pageWidth = doc.internal.pageSize.getWidth();
    const maxWidth = pageWidth - 28;
    let y = startY;

    const ensureSpace = (needed: number) => {
      if (y + needed > 278) {
        doc.addPage();
        y = 18;
      }
    };

    const obsLimpa = (observacoes || '').trim();
    if (obsLimpa) {
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      const obsLinhas = doc.splitTextToSize(obsLimpa, maxWidth - 8);
      const boxHeight = 11 + obsLinhas.length * 4.2 + 3;
      ensureSpace(boxHeight + 4);

      doc.setFillColor(240, 249, 255);
      doc.setDrawColor(14, 165, 233);
      doc.roundedRect(14, y, maxWidth, boxHeight, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(3, 105, 161);
      doc.text('Observações e Orientações da Aula', 18, y + 6.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(obsLinhas, 18, y + 12);

      y += boxHeight + 5;
    }

    // Em aula teórica de sala normal, o aviso de biossegurança de laboratório é dispensado
    const requerNormas = isBiossegurancaRequerida(tipoAula, laboratorio, observacoes);
    if (!requerNormas) {
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
      return y;
    }

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    const normaBlocos = NORMAS_BIOSSEGURANCA_GERAIS.map((n) =>
      doc.splitTextToSize(`• ${n.titulo}: ${n.texto}`, maxWidth - 8)
    );
    const totalLinhasNormas = normaBlocos.reduce((acc, linhas) => acc + linhas.length, 0);
    const boxNormasHeight = 11 + totalLinhasNormas * 4 + (normaBlocos.length - 1) * 1.2 + 3;

    ensureSpace(boxNormasHeight + 4);

    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(217, 119, 6);
    doc.roundedRect(14, y, maxWidth, boxNormasHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(146, 64, 14);
    doc.text('Normas Obrigatórias de Biossegurança (Laboratório)', 18, y + 6.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    let cursorY = y + 12;
    for (const linhas of normaBlocos) {
      doc.text(linhas, 18, cursorY);
      cursorY += linhas.length * 4 + 1.2;
    }

    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'normal');
    return y + boxNormasHeight + 4;
  };

  // Exportar Relatório de Todas as Chamadas Filtradas
  const buildChamadasListaPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Relatório Geral de Chamadas e Aulas', 14, 18);
    doc.setFontSize(10);
    doc.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`, 14, 25);
    doc.text(`Total de relatórios: ${chamadasFiltradas.length}`, 14, 31);

    const body = chamadasFiltradas.map(c => {
      const turma = turmasMap.get(c.turma_id)?.nome || 'Turma';
      const disc = discMap.get(c.disciplina_id)?.nome || 'Disciplina';
      const stats = getChamadaStats(c);
      const horario = formatarHorario(c);
      const statusStr = c.status === 'aberta' ? 'Aberta' : 'Encerrada';
      const labStr = c.laboratorio ? ` • ${formatarLaboratorioLabel(c.laboratorio)}` : '';
      const temaStr =
        c.tipo_aula === 'atividade'
          ? `Atividade: ${c.titulo}${labStr}`
          : `${c.titulo || c.categoria} (${c.tipo_aula || 'N/A'} - ${c.formato || 'N/A'})${labStr}`;

      return [
        c.data_aula ? c.data_aula.split('-').reverse().join('/') : '',
        horario,
        turma,
        disc,
        temaStr,
        c.observacoes?.trim() || 'Normas gerais obrigatórias',
        `${stats.presentesCount}/${stats.totalPeriodos} (${stats.taxaPresenca.toFixed(0)}%)`,
        statusStr,
      ];
    });

    autoTable(doc, {
      startY: 36,
      head: [['Data', 'Horário', 'Turma', 'Disciplina', 'Tema / Lab.', 'Observações / Biossegurança', 'Presenças', 'Status']],
      body,
      styles: { fontSize: 7.5 },
      headStyles: { fillColor: [14, 165, 233] },
    });

    const finalY = (doc as any).lastAutoTable?.finalY ?? 45;
    adicionarBlocoBiossegurancaPdf(doc, finalY + 8);

    return {
      doc,
      filename: `relatorio_chamadas_${new Date().toISOString().slice(0, 10)}.pdf`,
    };
  };

  const buildChamadasListaWorkbook = () => {
    const normasGeraisResumo = NORMAS_BIOSSEGURANCA_TEXTO_COMPLETO.replace(/\n/g, ' | ');
    const wsData = chamadasFiltradas.map(c => {
      const turma = turmasMap.get(c.turma_id)?.nome || '';
      const disc = discMap.get(c.disciplina_id)?.nome || '';
      const prof = c.professor_id ? profMap.get(c.professor_id)?.nome || '' : '';
      const stats = getChamadaStats(c);
      return {
        Data: c.data_aula,
        'Horário Início': c.hora_inicio || '',
        'Horário Fim': c.hora_fim || '',
        Turma: turma,
        Disciplina: disc,
        Docente: prof,
        Laboratório: formatarLaboratorioLabel(c.laboratorio) || '',
        Categoria: c.categoria,
        'Tema / Título': c.titulo || '',
        'Tipo de Aula': c.tipo_aula || '',
        'Observações da Aula': c.observacoes?.trim() || '',
        'Normas Gerais Obrigatórias': isBiossegurancaRequerida(c.tipo_aula, c.laboratorio, c.observacoes)
          ? normasGeraisResumo
          : 'Dispensado (Sala de Aula Normal)',
        'Total Alunos': stats.totalAlunos,
        Presentes: stats.presentesCount,
        Faltas: stats.faltasCount,
        Justificadas: stats.justificadasCount,
        'Frequência (%)': Number(stats.taxaPresenca.toFixed(1)),
        Status: c.status,
        Código: c.codigo || '',
      };
    });

    const ws = XLSX.utils.json_to_sheet(wsData);
    const wsNormas = XLSX.utils.json_to_sheet(
      NORMAS_BIOSSEGURANCA_GERAIS.map(n => ({ Categoria: n.titulo, 'Norma Obrigatória': n.texto }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Relatórios de Chamada');
    XLSX.utils.book_append_sheet(wb, wsNormas, 'Normas Biossegurança');
    return {
      wb,
      filename: `relatorios_chamadas_${new Date().toISOString().slice(0, 10)}.xlsx`,
    };
  };

  const exportarRelatorioChamadasPDF = () => {
    const { doc, filename } = buildChamadasListaPdf();
    doc.save(filename);
  };

  const exportarRelatorioChamadasExcel = () => {
    const { wb, filename } = buildChamadasListaWorkbook();
    XLSX.writeFile(wb, filename);
  };

  const abrirCompartilharChamadasFiltradas = () => {
    const linhas = chamadasFiltradas.map(c => {
      const turma = turmasMap.get(c.turma_id)?.nome || 'Turma';
      const disc = discMap.get(c.disciplina_id)?.nome || 'Disciplina';
      const stats = getChamadaStats(c);
      const dataBr = c.data_aula ? c.data_aula.split('-').reverse().join('/') : '';
      return `• ${dataBr} ${formatarHorario(c)} | ${turma} - ${disc} (${c.titulo || c.categoria}): ${stats.presentesCount}/${stats.totalPeriodos} presentes (${stats.taxaPresenca.toFixed(1)}%) [${c.status}]`;
    });

    const textoCompleto = [
      'Relatório Geral de Chamadas - BMF4 Neuro',
      `Total de relatórios: ${chamadasFiltradas.length}`,
      '',
      ...linhas,
    ].join('\n');

    setSharePayload({
      titulo: 'Relatório Geral de Chamadas',
      subtitulo: `${chamadasFiltradas.length} sessão(ões) filtrada(s)`,
      assuntoEmail: `Relatório Geral de Chamadas BMF4 (${new Date().toLocaleDateString('pt-BR')})`,
      textoCompleto,
      textoResumoUrl: truncarParaUrl(textoCompleto),
      gerarPdf: () => {
        const { doc, filename } = buildChamadasListaPdf();
        return { blob: doc.output('blob'), filename };
      },
      gerarExcel: () => {
        const { wb, filename } = buildChamadasListaWorkbook();
        return workbookParaBlob(wb, filename);
      },
    });
  };

  // Exportar Detalhes de Uma Chamada Individual
  const buildChamadaIndividualData = (c: Chamada) => {
    const turma = turmasMap.get(c.turma_id);
    const disc = discMap.get(c.disciplina_id);
    const prof = c.professor_id ? profMap.get(c.professor_id) : null;
    const stats = getChamadaStats(c);
    const alunoIdsInTurma = new Set(turmaAlunos.filter(ta => ta.turma_id === c.turma_id).map(ta => ta.aluno_id));
    const listaAlunos = alunos.filter(a => alunoIdsInTurma.has(a.id)).sort((a, b) => a.nome.localeCompare(b.nome));
    const chamadaPresencas = presencas.filter(p => p.chamada_id === c.id);

    const statusFmt = (p?: Presenca) => {
      if (!p) return c.status === 'encerrada' ? 'Falta' : 'Não registrado';
      if (p.status === 'presente') return 'Presente';
      if (p.status === 'justificada') return 'Justificada';
      return 'Falta';
    };

    const origemFmt = (p?: Presenca) => {
      if (!p) return '-';
      if (p.origem === 'qr_dinamico') return 'QR Dinâmico';
      if (p.origem === 'leitura_professor') return 'Leitura Prof';
      return 'Manual';
    };

    const linhas = listaAlunos.map(a => {
      const p1 = chamadaPresencas.find(p => p.aluno_id === a.id && p.periodo === '1a');
      const p2 = chamadaPresencas.find(p => p.aluno_id === a.id && p.periodo === '2a');
      const pOrigem = (p1 && p1.status !== 'falta') ? p1 : (p2 && p2.status !== 'falta') ? p2 : (p1 || p2);
      return {
        ra: a.ra,
        nome: a.nome,
        s1: statusFmt(p1),
        s2: statusFmt(p2),
        origem: origemFmt(pOrigem),
      };
    });

    return { turma, disc, prof, stats, linhas };
  };

  const buildChamadaIndividualPdf = (c: Chamada) => {
    const doc = new jsPDF();
    const { turma, disc, prof, stats, linhas } = buildChamadaIndividualData(c);
    const maxWidth = doc.internal.pageSize.getWidth() - 28;
    let y = 18;

    doc.setFontSize(16);
    doc.text(`Relatório de Chamada - ${turma?.nome || ''}`, 14, y);
    y += 7;
    doc.setFontSize(10);
    doc.text(`Data: ${formatarData(c.data_aula)} | Horário: ${formatarHorario(c)}`, 14, y);
    y += 6;
    doc.text(`Disciplina: ${disc?.nome || ''} | Docente: ${prof?.nome || 'Não informado'}`, 14, y);
    y += 6;
    if (c.laboratorio) {
      doc.text(`Ambiente: ${formatarLaboratorioLabel(c.laboratorio)}`, 14, y);
      y += 6;
    }
    if (c.titulo) {
      const temaLinhas = doc.splitTextToSize(`Tema / Atividade: ${c.titulo}`, maxWidth);
      doc.text(temaLinhas, 14, y);
      y += temaLinhas.length * 5 + 1;
    }

    const resumoLinhas = doc.splitTextToSize(
      `Presenças: ${stats.presentesCount}${stats.periodosCount === 2 ? ` (1ª: ${stats.presentes1a}, 2ª: ${stats.presentes2a})` : ''} | Faltas: ${stats.faltasCount}${stats.periodosCount === 2 ? ` (1ª: ${stats.faltas1a}, 2ª: ${stats.faltas2a})` : ''} | Alunos: ${stats.totalAlunos} (${stats.taxaPresenca.toFixed(1)}%)`,
      maxWidth
    );
    doc.text(resumoLinhas, 14, y);
    y += resumoLinhas.length * 5 + 2;

    autoTable(doc, {
      startY: y,
      head: [['RA', 'Aluno', '1ª Aula', '2ª Aula', 'Origem']],
      body: linhas.map(l => [l.ra, l.nome, l.s1, l.s2, l.origem]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [14, 165, 233] },
    });

    const finalY = (doc as any).lastAutoTable?.finalY ?? y + 20;
    adicionarBlocoBiossegurancaPdf(doc, finalY + 8, c.observacoes, c.tipo_aula, c.laboratorio);

    return {
      doc,
      filename: `chamada_${turma?.nome || 'turma'}_${c.data_aula}.pdf`,
    };
  };

  const buildChamadaIndividualWorkbook = (c: Chamada) => {
    const { turma, disc, prof, linhas } = buildChamadaIndividualData(c);
    const wsData = linhas.map(l => ({
      RA: l.ra,
      Aluno: l.nome,
      '1ª Aula': l.s1,
      '2ª Aula': l.s2,
      Origem: l.origem,
    }));
    const wsInfo = XLSX.utils.json_to_sheet([
      { Campo: 'Turma', Valor: turma?.nome || '' },
      { Campo: 'Disciplina', Valor: disc?.nome || '' },
      { Campo: 'Docente', Valor: prof?.nome || 'Não informado' },
      { Campo: 'Data', Valor: formatarData(c.data_aula) },
      { Campo: 'Horário', Valor: formatarHorario(c) },
      { Campo: 'Laboratório', Valor: formatarLaboratorioLabel(c.laboratorio) || 'Não especificado' },
      { Campo: 'Tema / Atividade', Valor: c.titulo || '' },
      { Campo: 'Observações da Aula', Valor: c.observacoes?.trim() || 'Nenhuma observação adicional' },
      ...(isBiossegurancaRequerida(c.tipo_aula, c.laboratorio, c.observacoes)
        ? NORMAS_BIOSSEGURANCA_GERAIS.map(n => ({
            Campo: `Norma Obrigatória (${n.titulo})`,
            Valor: n.texto,
          }))
        : [{ Campo: 'Normas de Biossegurança', Valor: 'Dispensado em sala de aula normal (Aula Teórica)' }]),
    ]);
    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Chamada');
    XLSX.utils.book_append_sheet(wb, wsInfo, 'Biossegurança e Info');
    return {
      wb,
      filename: `chamada_${turma?.nome || 'turma'}_${c.data_aula}.xlsx`,
    };
  };

  const exportarChamadaIndividualPDF = (c: Chamada) => {
    const { doc, filename } = buildChamadaIndividualPdf(c);
    doc.save(filename);
  };

  const abrirCompartilharChamadaIndividual = (c: Chamada) => {
    const { turma, disc, prof, stats, linhas } = buildChamadaIndividualData(c);
    const abrev = (s: string) => (s === 'Presente' ? 'P' : s === 'Justificada' ? 'J' : s === 'Falta' ? 'F' : '-');
    const faltosos = linhas.filter(l => l.s1 === 'Falta' || (stats.periodosCount === 2 && l.s2 === 'Falta'));

    const cabecalho = [
      `Relatório de Chamada - ${turma?.nome || 'Turma'}`,
      `Disciplina: ${disc?.nome || 'Disciplina'}${c.titulo ? ` | Tema: ${c.titulo}` : ''}`,
      ...(c.laboratorio ? [`Ambiente: ${formatarLaboratorioLabel(c.laboratorio)}`] : []),
      `Data: ${formatarData(c.data_aula)} | Horário: ${formatarHorario(c)}`,
      `Docente: ${prof?.nome || 'Não informado'}`,
      `Presentes: ${stats.presentesCount}${stats.periodosCount === 2 ? ` (1ª: ${stats.presentes1a}, 2ª: ${stats.presentes2a})` : ''} | Faltas: ${stats.faltasCount} | Frequência: ${stats.taxaPresenca.toFixed(1)}% (${stats.totalAlunos} alunos)`,
      ...(c.observacoes?.trim() ? ['', `Observações da Aula:\n${c.observacoes.trim()}`] : []),
    ];

    const listaTexto = linhas.map(l =>
      stats.periodosCount === 2
        ? `• ${l.nome} (${l.ra}): 1ª ${abrev(l.s1)} | 2ª ${abrev(l.s2)}`
        : `• ${l.nome} (${l.ra}): ${abrev(l.s1)}`
    );

    const requerNormas = isBiossegurancaRequerida(c.tipo_aula, c.laboratorio, c.observacoes);
    const textoCompleto = [
      ...cabecalho,
      ...(requerNormas
        ? ['', 'Normas Obrigatórias de Biossegurança (Laboratório):', NORMAS_BIOSSEGURANCA_TEXTO_COMPLETO]
        : []),
      '',
      'Lista de Alunos:',
      ...listaTexto,
    ].join('\n');

    const textoCurtoLista =
      faltosos.length > 0 && linhas.length > 20
        ? [
            ...cabecalho,
            '',
            `Faltas registradas (${faltosos.length}):`,
            ...faltosos.map(l =>
              stats.periodosCount === 2
                ? `• ${l.nome} (${l.ra}): 1ª ${abrev(l.s1)} | 2ª ${abrev(l.s2)}`
                : `• ${l.nome} (${l.ra}): ${abrev(l.s1)}`
            ),
          ].join('\n')
        : textoCompleto;

    setSharePayload({
      titulo: `Chamada ${turma?.nome || ''} - ${c.titulo || disc?.nome || ''}`.trim(),
      subtitulo: `${formatarData(c.data_aula)} · ${stats.presentesCount} presentes · ${stats.taxaPresenca.toFixed(1)}%`,
      assuntoEmail: `Relatório de Chamada - ${turma?.nome || ''} (${disc?.nome || ''}) - ${formatarData(c.data_aula)}`,
      textoCompleto,
      textoResumoUrl: truncarParaUrl(textoCurtoLista),
      gerarPdf: () => {
        const { doc, filename } = buildChamadaIndividualPdf(c);
        return { blob: doc.output('blob'), filename };
      },
      gerarExcel: () => {
        const { wb, filename } = buildChamadaIndividualWorkbook(c);
        return workbookParaBlob(wb, filename);
      },
    });
  };

  // ==========================================
  // SEÇÃO DE FREQUÊNCIA POR ALUNO (MANTIDA & AMPLIADA)
  // ==========================================
  const isTodasTurmas = selectedFreqTurmaId === 'todas';
  const turmaObjFreq = turmas.find(t => t.id === selectedFreqTurmaId);
  const turmaNomeFreq = isTodasTurmas ? 'Todas as Turmas' : (turmaObjFreq?.nome || 'Turma');

  const alunoIdsInTurmaFreq = isTodasTurmas
    ? new Set(turmaAlunos.map(ta => ta.aluno_id))
    : new Set(turmaAlunos.filter(ta => ta.turma_id === selectedFreqTurmaId).map(ta => ta.aluno_id));

  const turmaAlunosListFreq = alunos
    .filter(a => isTodasTurmas ? (alunoIdsInTurmaFreq.has(a.id) || turmaAlunos.length === 0) : alunoIdsInTurmaFreq.has(a.id))
    .sort((a, b) => a.nome.localeCompare(b.nome));

  let turmaChamadasFreq = chamadas.filter(c =>
    (isTodasTurmas || c.turma_id === selectedFreqTurmaId) && c.status === 'encerrada'
  );
  if (selectedDiscId !== 'todos') {
    turmaChamadasFreq = turmaChamadasFreq.filter(c => c.disciplina_id === selectedDiscId);
  }
  const totalChamadasFreq = turmaChamadasFreq.length;
  const chamadasFreqIds = new Set(turmaChamadasFreq.map(c => c.id));
  const presencasTurmaFreq = presencas.filter(p => chamadasFreqIds.has(p.chamada_id));

  const studentStats = turmaAlunosListFreq.map(aluno => {
    let presentes = 0;
    let faltas = 0;
    let totalPeriodosAluno = 0;

    const alunoTurmaIds = new Set(turmaAlunos.filter(ta => ta.aluno_id === aluno.id).map(ta => ta.turma_id));
    const turmasNomes = Array.from(alunoTurmaIds)
      .map(tId => turmasMap.get(tId)?.nome)
      .filter(Boolean)
      .join(', ');

    const chamadasDoAluno = isTodasTurmas
      ? turmaChamadasFreq.filter(c => alunoTurmaIds.has(c.turma_id))
      : turmaChamadasFreq;

    for (const c of chamadasDoAluno) {
      const presChamada = presencasTurmaFreq.filter(p => p.chamada_id === c.id);
      const isIntegral = c.formato === 'integral' || c.tipo_aula === 'atividade';
      const tem2a = presChamada.some(p => p.periodo === '2a');
      const periodosChamada: ('1a' | '2a')[] =
        selectedPeriodo !== 'todos'
          ? [selectedPeriodo]
          : tem2a || isIntegral || Boolean(c.p2_aberta_em) || presChamada.length === 0
          ? ['1a', '2a']
          : ['1a'];

      for (const per of periodosChamada) {
        totalPeriodosAluno++;
        const reg = presChamada.find(p => p.aluno_id === aluno.id && p.periodo === per);
        if (reg && (reg.status === 'presente' || reg.status === 'justificada')) {
          presentes++;
        } else {
          faltas++;
        }
      }
    }

    const frequencia = totalPeriodosAluno > 0 ? (presentes / totalPeriodosAluno) * 100 : 100;

    return {
      aluno,
      turmasNomes,
      presentes,
      faltas,
      frequencia: Math.min(frequencia, 100),
    };
  });

  const filteredStats = filtroAlerta ? studentStats.filter(s => s.frequencia < 75) : studentStats;

  const buildFrequenciaPdf = () => {
    const doc = new jsPDF();
    doc.text(`Relatório de Frequência - ${turmaNomeFreq}`, 14, 20);
    const head = isTodasTurmas
      ? [['RA', 'Nome do Aluno', 'Turma', 'Presenças / Justificadas', 'Faltas', 'Frequência (%)']]
      : [['RA', 'Nome do Aluno', 'Presenças / Justificadas', 'Faltas', 'Frequência (%)']];
    const body = filteredStats.map(s =>
      isTodasTurmas
        ? [s.aluno.ra, s.aluno.nome, s.turmasNomes || '-', s.presentes, s.faltas, `${s.frequencia.toFixed(1)}%`]
        : [s.aluno.ra, s.aluno.nome, s.presentes, s.faltas, `${s.frequencia.toFixed(1)}%`]
    );
    autoTable(doc, {
      startY: 25,
      head,
      body,
    });
    const finalY = (doc as any).lastAutoTable?.finalY ?? 40;
    adicionarBlocoBiossegurancaPdf(doc, finalY + 8);
    return {
      doc,
      filename: `relatorio_frequencia_${isTodasTurmas ? 'todas_as_turmas' : turmaObjFreq?.nome || 'turma'}.pdf`,
    };
  };

  const buildFrequenciaWorkbook = () => {
    const wsData = filteredStats.map(s => ({
      RA: s.aluno.ra,
      Nome: s.aluno.nome,
      ...(isTodasTurmas ? { Turma: s.turmasNomes || '-' } : {}),
      'Presenças/Justificadas': s.presentes,
      Faltas: s.faltas,
      'Frequência (%)': Number(s.frequencia.toFixed(1)),
    }));
    const ws = XLSX.utils.json_to_sheet(wsData);
    const wsNormas = XLSX.utils.json_to_sheet(
      NORMAS_BIOSSEGURANCA_GERAIS.map(n => ({ Categoria: n.titulo, 'Norma Obrigatória': n.texto }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Frequência');
    XLSX.utils.book_append_sheet(wb, wsNormas, 'Normas Biossegurança');
    return {
      wb,
      filename: `relatorio_frequencia_${isTodasTurmas ? 'todas_as_turmas' : turmaObjFreq?.nome || 'turma'}.xlsx`,
    };
  };

  const exportPDFOriginal = () => {
    const { doc, filename } = buildFrequenciaPdf();
    doc.save(filename);
  };

  const exportExcelOriginal = () => {
    const { wb, filename } = buildFrequenciaWorkbook();
    XLSX.writeFile(wb, filename);
  };

  const exportCSVOriginal = () => {
    const wsData = filteredStats.map(s => ({
      RA: s.aluno.ra,
      Nome: s.aluno.nome,
      ...(isTodasTurmas ? { Turma: s.turmasNomes || '-' } : {}),
      'Presencas/Justificadas': s.presentes,
      Faltas: s.faltas,
      'Frequencia (%)': Number(s.frequencia.toFixed(1)),
    }));
    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Frequencia');
    XLSX.writeFile(wb, `relatorio_frequencia_${isTodasTurmas ? 'todas_as_turmas' : turmaObjFreq?.nome || 'turma'}.csv`, { bookType: 'csv' });
  };

  const abrirCompartilharFrequencia = () => {
    const discLabel =
      selectedDiscId === 'todos' ? 'Todas as Disciplinas' : discMap.get(selectedDiscId)?.nome || 'Disciplina';
    const perLabel =
      selectedPeriodo === 'todos' ? '1ª & 2ª Aula' : selectedPeriodo === '1a' ? '1ª Aula' : '2ª Aula';

    const linhas = filteredStats.map(
      s => `• ${s.aluno.nome} (${s.aluno.ra})${isTodasTurmas ? ` [${s.turmasNomes || '-'}]` : ''}: ${s.frequencia.toFixed(1)}% (${s.presentes}P / ${s.faltas}F)`
    );

    const textoCompleto = [
      `Relatório de Frequência - ${turmaNomeFreq}`,
      `Disciplina: ${discLabel} | Período: ${perLabel}`,
      `Aulas encerradas contabilizadas: ${totalChamadasFreq} | Alunos exibidos: ${filteredStats.length}${filtroAlerta ? ' (Somente <75%)' : ''}`,
      '',
      ...linhas,
    ].join('\n');

    setSharePayload({
      titulo: `Frequência - ${turmaNomeFreq}`,
      subtitulo: `${discLabel} · ${filteredStats.length} aluno(s)`,
      assuntoEmail: `Relatório de Frequência - ${turmaNomeFreq} (${discLabel})`,
      textoCompleto,
      textoResumoUrl: truncarParaUrl(textoCompleto),
      gerarPdf: () => {
        const { doc, filename } = buildFrequenciaPdf();
        return { blob: doc.output('blob'), filename };
      },
      gerarExcel: () => {
        const { wb, filename } = buildFrequenciaWorkbook();
        return workbookParaBlob(wb, filename);
      },
    });
  };

  const limparFiltrosChamadas = () => {
    setFiltroDia('');
    setFiltroTurmaId('todas');
    setFiltroHorarioTipo('todos');
    setFiltroHoraEspecifica('');
    setFiltroStatus('todos');
    setBuscaChamada('');
  };

  const temFiltroAtivo = Boolean(
    filtroDia ||
    filtroTurmaId !== 'todas' ||
    filtroHorarioTipo !== 'todos' ||
    filtroHoraEspecifica ||
    filtroStatus !== 'todos' ||
    buscaChamada
  );

  return (
    <div className="space-y-6 pb-20">
      {/* Alertas de Notificação */}
      {mensagemSucesso && (
        <div className="bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs px-4 py-3 rounded-2xl flex items-center justify-between shadow-lg animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{mensagemSucesso}</span>
          </div>
          <button onClick={() => setMensagemSucesso(null)} className="text-emerald-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {mensagemErro && (
        <div className="bg-red-500/20 border border-red-500/40 text-red-300 text-xs px-4 py-3 rounded-2xl flex items-center justify-between shadow-lg animate-in fade-in">
          <div className="flex items-center gap-2">
            <XCircle className="w-4 h-4 text-red-400" />
            <span>{mensagemErro}</span>
          </div>
          <button onClick={() => setMensagemErro(null)} className="text-red-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Principal com Abas de Navegação */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center">
              <BarChart2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Relatórios Acadêmicos</h1>
              <p className="text-xs text-[#8CA0BD]">
                Relatórios detalhados de chamadas e histórico de frequência dos alunos
              </p>
            </div>
          </div>
        </div>

        {/* Abas Alternadoras */}
        <div className="flex items-center p-1 bg-[var(--color-bg-header)] border border-white/10 rounded-2xl self-start md:self-auto">
          <button
            onClick={() => setActiveTab('relatorios_chamadas')}
            className={`flex items-center gap-2 py-2 px-4 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'relatorios_chamadas'
                ? 'bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] shadow-md'
                : 'text-[#8CA0BD] hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Relatórios de Chamadas</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/20 text-current">
              {chamadasFiltradas.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('frequencia_alunos')}
            className={`flex items-center gap-2 py-2 px-4 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'frequencia_alunos'
                ? 'bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] shadow-md'
                : 'text-[#8CA0BD] hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Frequência por Aluno</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* ABA 1: RELATÓRIOS DE CHAMADAS (FILTRO POR DIA, TURMA E HORÁRIO + EXCLUSÃO) */}
      {/* ========================================================================= */}
      {activeTab === 'relatorios_chamadas' && (
        <div className="space-y-6">
          {/* Barra de Filtros: Dia, Turma, Horário e Ações */}
          <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                <Filter className="w-4 h-4 text-[var(--color-primary)]" />
                <span>Filtros de Apresentação</span>
              </div>
              <div className="flex items-center gap-2">
                {temFiltroAtivo && (
                  <button
                    onClick={limparFiltrosChamadas}
                    className="text-xs text-amber-400 hover:text-amber-300 font-medium px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 transition-all flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Limpar Filtros</span>
                  </button>
                )}
                <button
                  onClick={exportarRelatorioChamadasPDF}
                  disabled={chamadasFiltradas.length === 0}
                  className="py-1.5 px-3 rounded-xl bg-white/5 border border-white/10 text-white font-medium text-xs hover:bg-white/10 transition-colors flex items-center gap-1.5 disabled:opacity-40"
                  title="Exportar Lista Filtrada em PDF"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                  <span className="hidden sm:inline">Exportar PDF</span>
                </button>
                <button
                  onClick={exportarRelatorioChamadasExcel}
                  disabled={chamadasFiltradas.length === 0}
                  className="py-1.5 px-3 rounded-xl bg-white/5 border border-white/10 text-white font-medium text-xs hover:bg-white/10 transition-colors flex items-center gap-1.5 disabled:opacity-40"
                  title="Exportar Lista Filtrada em Excel"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">Exportar Excel</span>
                </button>
                <button
                  onClick={abrirCompartilharChamadasFiltradas}
                  disabled={chamadasFiltradas.length === 0}
                  className="py-1.5 px-3 rounded-xl bg-[var(--color-primary)]/15 border border-[var(--color-primary)]/30 text-[var(--color-primary)] font-bold text-xs hover:bg-[var(--color-primary)]/25 transition-colors flex items-center gap-1.5 disabled:opacity-40"
                  title="Compartilhar relatórios por WhatsApp ou E-mail"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Compartilhar</span>
                </button>
              </div>
            </div>

            {/* Grid de Controles de Filtro: Dia, Turma, Horário */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* 1. FILTRANDO POR DIA */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-[#8CA0BD] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                  <span>Filtrar por Dia</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={filtroDia}
                    onChange={(e) => setFiltroDia(e.target.value)}
                    className="w-full bg-[var(--color-bg-header)] border border-white/10 text-white text-xs font-medium rounded-xl px-3 py-2.5 focus:outline-none focus:border-[var(--color-primary)] transition-colors"
                  />
                  {filtroDia && (
                    <button
                      onClick={() => setFiltroDia('')}
                      className="p-2 text-[#8CA0BD] hover:text-white rounded-xl bg-white/5 border border-white/10"
                      title="Ver todos os dias"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* 2. FILTRANDO POR TURMA */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-[#8CA0BD] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                  <span>Filtrar por Turma</span>
                </label>
                <select
                  value={filtroTurmaId}
                  onChange={(e) => setFiltroTurmaId(e.target.value)}
                  className="w-full bg-[var(--color-bg-header)] border border-white/10 text-white text-xs font-medium rounded-xl px-3 py-2.5 focus:outline-none focus:border-[var(--color-primary)] transition-colors"
                >
                  <option value="todas">Todas as Turmas ({turmas.length})</option>
                  {turmas.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.nome} ({t.semestre})
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. FILTRANDO POR HORÁRIO */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-[#8CA0BD] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                  <span>Filtrar por Horário</span>
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={filtroHorarioTipo}
                    onChange={(e) => setFiltroHorarioTipo(e.target.value as any)}
                    className="w-full bg-[var(--color-bg-header)] border border-white/10 text-white text-xs font-medium rounded-xl px-3 py-2.5 focus:outline-none focus:border-[var(--color-primary)] transition-colors"
                  >
                    <option value="todos">Todos os Horários</option>
                    <option value="manha">Manhã (06h - 12h)</option>
                    <option value="tarde">Tarde (12h - 18h)</option>
                    <option value="noite">Noite (18h - 23h)</option>
                    <option value="especifico">Hora Específica...</option>
                  </select>
                  {filtroHorarioTipo === 'especifico' && (
                    <input
                      type="time"
                      value={filtroHoraEspecifica}
                      onChange={(e) => setFiltroHoraEspecifica(e.target.value)}
                      placeholder="08:00"
                      className="w-28 bg-[var(--color-bg-header)] border border-white/10 text-white text-xs font-medium rounded-xl px-2 py-2.5 focus:outline-none focus:border-[var(--color-primary)]"
                    />
                  )}
                </div>
              </div>

              {/* 4. BUSCA E STATUS */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-[#8CA0BD] flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                  <span>Buscar Disciplina / Tema</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={buscaChamada}
                    onChange={(e) => setBuscaChamada(e.target.value)}
                    placeholder="Ex: Anatomia, Prof, BMF4..."
                    className="w-full bg-[var(--color-bg-header)] border border-white/10 text-white text-xs font-medium rounded-xl pl-8 pr-3 py-2.5 focus:outline-none focus:border-[var(--color-primary)] transition-colors"
                  />
                  <Search className="w-3.5 h-3.5 text-[#8CA0BD] absolute left-2.5 top-3" />
                  {buscaChamada && (
                    <button
                      onClick={() => setBuscaChamada('')}
                      className="absolute right-2 top-2.5 text-[#8CA0BD] hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Atalhos Rápidos de Filtro de Dia */}
            <div className="flex items-center gap-2 pt-1 flex-wrap text-xs">
              <span className="text-[11px] text-[#8CA0BD]">Atalhos rápidos de dia:</span>
              <button
                onClick={() => {
                  const hoje = new Date().toISOString().slice(0, 10);
                  setFiltroDia(hoje);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all ${
                  filtroDia === new Date().toISOString().slice(0, 10)
                    ? 'bg-[var(--color-primary)]/20 text-[var(--color-primary)] border-[var(--color-primary)]/40'
                    : 'bg-white/5 border-white/10 text-[#8CA0BD] hover:text-white'
                }`}
              >
                Hoje
              </button>
              <button
                onClick={() => {
                  const d = new Date();
                  d.setDate(d.getDate() - 1);
                  setFiltroDia(d.toISOString().slice(0, 10));
                }}
                className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white/5 border border-white/10 text-[#8CA0BD] hover:text-white transition-all"
              >
                Ontem
              </button>
              <button
                onClick={() => setFiltroDia('')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all ${
                  !filtroDia
                    ? 'bg-white/15 text-white border-white/20'
                    : 'bg-white/5 border-white/10 text-[#8CA0BD] hover:text-white'
                }`}
              >
                Todos os Dias
              </button>

              <div className="ml-auto flex items-center gap-2">
                <span className="text-[11px] text-[#8CA0BD]">Status:</span>
                <button
                  onClick={() => setFiltroStatus('todos')}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                    filtroStatus === 'todos' ? 'bg-white/20 text-white' : 'text-[#8CA0BD] hover:text-white'
                  }`}
                >
                  Todos
                </button>
                <button
                  onClick={() => setFiltroStatus('encerrada')}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                    filtroStatus === 'encerrada' ? 'bg-sky-500/20 text-sky-300 font-bold' : 'text-[#8CA0BD] hover:text-white'
                  }`}
                >
                  Encerradas
                </button>
                <button
                  onClick={() => setFiltroStatus('aberta')}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                    filtroStatus === 'aberta' ? 'bg-emerald-500/20 text-emerald-300 font-bold' : 'text-[#8CA0BD] hover:text-white'
                  }`}
                >
                  Abertas
                </button>
              </div>
            </div>
          </div>

          {/* LISTAGEM DOS RELATÓRIOS DE CHAMADAS */}
          {chamadasFiltradas.length === 0 ? (
            <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-12 text-center space-y-3 shadow-xl">
              <div className="w-14 h-14 rounded-2xl bg-white/5 text-[#8CA0BD] flex items-center justify-center mx-auto">
                <FileText className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-white">Nenhum relatório de chamada encontrado</h3>
              <p className="text-xs text-[#8CA0BD] max-w-md mx-auto">
                Não há sessões de chamadas que correspondam aos filtros de dia, turma ou horário selecionados.
              </p>
              {temFiltroAtivo && (
                <button
                  onClick={limparFiltrosChamadas}
                  className="py-2 px-4 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs inline-flex items-center gap-2 hover:opacity-95"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Limpar Filtros e Ver Todos</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-[var(--color-surface)] border border-white/10 rounded-2xl px-4 py-3 flex items-center justify-between text-xs text-[#8CA0BD] shadow-md">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.size > 0 && selectedIds.size === chamadasFiltradas.length}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds(new Set(chamadasFiltradas.map(c => c.id)));
                      } else {
                        setSelectedIds(new Set());
                      }
                    }}
                    className="w-4 h-4 rounded border-white/20 bg-white/5 checked:bg-[var(--color-primary)] focus:ring-0"
                  />
                  <span>
                    Apresentando <strong className="text-white">{chamadasFiltradas.length}</strong> {chamadasFiltradas.length === 1 ? 'relatório de chamada' : 'relatórios de chamadas'}
                  </span>
                </div>
                {selectedIds.size > 0 && (
                  <button
                    onClick={() => handleConfirmarExclusao()}
                    disabled={bulkExcluindo}
                    className="flex items-center gap-1.5 text-red-400 hover:text-red-300 font-bold"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{bulkExcluindo ? 'Excluindo...' : `Excluir Selecionados (${selectedIds.size})`}</span>
                  </button>
                )}
                <span className="hidden sm:inline">Mais recentes primeiro</span>
              </div>

              {/* Grid de Cards de Relatórios */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {chamadasFiltradas.map((c) => {
                  const turma = turmasMap.get(c.turma_id);
                  const disc = discMap.get(c.disciplina_id);
                  const prof = c.professor_id ? profMap.get(c.professor_id) : null;
                  const stats = getChamadaStats(c);
                  const isAberta = c.status === 'aberta';
                  const horarioFormatado = formatarHorario(c);
                  const dataFormatada = formatarData(c.data_aula);
                  const turno = classificarTurno(c.hora_inicio || (c.created_at ? new Date(c.created_at).toTimeString().slice(0, 5) : null));

                  return (
                    <div
                      key={c.id}
                      className={`relative bg-[var(--color-surface)] border rounded-3xl p-5 shadow-xl transition-all flex flex-col justify-between gap-4 hover:border-white/20 ${
                        isAberta ? 'border-emerald-500/30 ring-1 ring-emerald-500/20' : 'border-white/10'
                      }`}
                    >
                      <div className="absolute top-5 right-5 z-10">
                         <input
                           type="checkbox"
                           checked={selectedIds.has(c.id)}
                           onChange={(e) => {
                             setSelectedIds(prev => {
                               const next = new Set(prev);
                               if (e.target.checked) next.add(c.id);
                               else next.delete(c.id);
                               return next;
                             });
                           }}
                           className="w-5 h-5 rounded border-white/20 bg-white/5 checked:bg-[var(--color-primary)] focus:ring-0"
                         />
                      </div>
                      {/* Topo do Card: Data, Horário e Badges */}
                      <div className="space-y-3 pr-8">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            {/* Dia e Horário em Destaque */}
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/5 border border-white/10 text-white font-bold text-xs">
                                <Calendar className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                                {dataFormatada}
                              </span>
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/5 border border-white/10 text-[#E6EDF7] font-semibold text-xs">
                                <Clock className="w-3.5 h-3.5 text-amber-400" />
                                {horarioFormatado}
                              </span>
                              {turno !== 'desconhecido' && (
                                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-lg ${
                                  turno === 'manha'
                                    ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                                    : turno === 'tarde'
                                    ? 'bg-sky-500/10 text-sky-300 border border-sky-500/20'
                                    : 'bg-purple-500/10 text-purple-300 border border-purple-500/20'
                                }`}>
                                  {turno === 'manha' ? 'Manhã' : turno === 'tarde' ? 'Tarde' : 'Noite'}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Status Badge */}
                          <div className="shrink-0">
                            {isAberta ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold animate-pulse">
                                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                                Aberta
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-medium">
                                Encerrada
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Turma, Disciplina e Tema */}
                        <div className="pt-1">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="text-xs font-bold text-[var(--color-primary)] bg-[var(--color-primary)]/10 px-2.5 py-0.5 rounded-lg border border-[var(--color-primary)]/20">
                              {turma?.nome || 'Turma não identificada'}
                            </span>
                            <span className="text-xs font-semibold text-white">
                              {disc?.nome || 'Disciplina'}
                            </span>
                            {c.tipo_aula && (
                              <span className="text-[10px] font-semibold text-[#8CA0BD] uppercase px-2 py-0.5 rounded bg-white/5 border border-white/5">
                                {c.tipo_aula === 'atividade' ? 'Atividade' : (c.tipo_aula === 'pratica' ? (c.laboratorio ? `Prática (${c.laboratorio})` : 'Prática') : 'Teórica')}
                              </span>
                            )}
                          </div>

                          <h3 className="text-sm font-bold text-white line-clamp-1">
                            {c.titulo || (c.subtipo === 'atividade_pratica' ? 'Atividade Prática' : 'Aula Regular')}
                          </h3>

                          {prof && (
                            <p className="text-xs text-[#8CA0BD] mt-0.5">
                              Docente: <span className="text-slate-300 font-medium">{prof.nome}</span>
                            </p>
                          )}
                          {c.codigo && (
                            <p className="text-[11px] font-mono text-[#8CA0BD] mt-0.5">
                              Código da Aula: <strong className="text-amber-300">{c.codigo}</strong>
                            </p>
                          )}
                          {c.observacoes?.trim() && (
                            <div className="mt-2 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2 text-[11px] text-[#E6EDF7] flex items-start gap-2">
                              <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                              <span className="line-clamp-2 whitespace-pre-line">{c.observacoes.trim()}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Métricas de Frequência da Aula */}
                      <div className="bg-[var(--color-bg-header)] border border-white/5 rounded-2xl p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#8CA0BD] font-medium">Frequência da Sessão</span>
                          <span className="text-white font-bold text-sm">
                            {stats.taxaPresenca.toFixed(1)}%
                          </span>
                        </div>

                        {/* Barra de Progresso */}
                        <div className="w-full bg-white/10 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              stats.taxaPresenca >= 75
                                ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                                : 'bg-gradient-to-r from-red-500 to-amber-500'
                            }`}
                            style={{ width: `${Math.min(stats.taxaPresenca, 100)}%` }}
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
                          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl py-1.5 px-2">
                            <span className="block text-emerald-400 font-bold text-sm">{stats.presentesCount}</span>
                            <span className="text-[10px] text-emerald-300/80 uppercase">Presentes</span>
                            {stats.periodosCount === 2 && (
                              <span className="block text-[9px] text-emerald-300/60 mt-0.5">1ª: {stats.presentes1a} · 2ª: {stats.presentes2a}</span>
                            )}
                          </div>
                          <div className="bg-red-500/10 border border-red-500/20 rounded-xl py-1.5 px-2">
                            <span className="block text-red-400 font-bold text-sm">{stats.faltasCount}</span>
                            <span className="text-[10px] text-red-300/80 uppercase">Faltas</span>
                            {stats.periodosCount === 2 && (
                              <span className="block text-[9px] text-red-300/60 mt-0.5">1ª: {stats.faltas1a} · 2ª: {stats.faltas2a}</span>
                            )}
                          </div>
                          <div className="bg-white/5 border border-white/10 rounded-xl py-1.5 px-2">
                            <span className="block text-white font-bold text-sm">{stats.totalAlunos}</span>
                            <span className="text-[10px] text-[#8CA0BD] uppercase">Alunos Total</span>
                            {stats.periodosCount === 2 && (
                              <span className="block text-[9px] text-[#8CA0BD]/70 mt-0.5">{stats.totalPeriodos} registros</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Botões de Ação do Card: Detalhes, Compartilhar & Exclusão */}
                      <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-2">
                        <button
                          onClick={() => {
                            setEditandoPresencas(false);
                            setEditandoObs(false);
                            setChamadaDetalhes(c);
                          }}
                          className="flex-1 py-2 px-3 rounded-xl bg-white/5 border border-white/10 text-white font-medium text-xs hover:bg-white/10 transition-colors flex items-center justify-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                          <span>Ver Lista Completa</span>
                        </button>

                        <button
                          onClick={() => abrirCompartilharChamadaIndividual(c)}
                          className="py-2 px-3 rounded-xl bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/25 text-[var(--color-primary)] font-bold text-xs hover:bg-[var(--color-primary)]/20 transition-colors flex items-center gap-1.5"
                          title="Compartilhar por WhatsApp ou E-mail"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Compartilhar</span>
                        </button>

                        {/* FUNCIONALIDADE DE EXCLUSÃO PARA CADA RELATÓRIO */}
                        <button
                          onClick={() => setChamadaParaExcluir(c)}
                          className="py-2 px-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 font-medium text-xs hover:bg-red-500/20 hover:text-red-300 transition-colors flex items-center gap-1.5"
                          title="Excluir este relatório de chamada"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Excluir</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* ABA 2: FREQUÊNCIA POR ALUNO (MANTIDA 100% COM TODAS AS FUNCIONALIDADES) */}
      {/* ========================================================================= */}
      {activeTab === 'frequencia_alunos' && (
        <div className="space-y-6">
          <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-white">Frequência Consolidada dos Alunos</h2>
              <p className="text-xs text-[#8CA0BD]">
                Acompanhamento individual acumulado por disciplina e período para a turma selecionada
              </p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {/* Seletor de Turma da Frequência */}
              <select
                value={selectedFreqTurmaId}
                onChange={(e) => setSelectedFreqTurmaId(e.target.value)}
                className="bg-[var(--color-bg-header)] border border-white/10 text-white text-xs font-medium rounded-xl px-3 py-2 focus:outline-none focus:border-[var(--color-primary)]"
              >
                <option value="todas">Todas as Turmas ({turmas.length})</option>
                {turmas.map(t => (
                  <option key={t.id} value={t.id}>{t.nome}</option>
                ))}
              </select>

              <select
                value={selectedDiscId}
                onChange={(e) => setSelectedDiscId(e.target.value)}
                className="bg-[var(--color-bg-header)] border border-white/10 text-white text-xs font-medium rounded-xl px-3 py-2 focus:outline-none focus:border-[var(--color-primary)]"
              >
                <option value="todos">Todas as Disciplinas</option>
                {disciplinas.map(d => (
                  <option key={d.id} value={d.id}>{d.nome}</option>
                ))}
              </select>

              <select
                value={selectedPeriodo}
                onChange={(e) => setSelectedPeriodo(e.target.value as any)}
                className="bg-[var(--color-bg-header)] border border-white/10 text-white text-xs font-medium rounded-xl px-3 py-2 focus:outline-none focus:border-[var(--color-primary)]"
              >
                <option value="todos">1ª & 2ª Aula</option>
                <option value="1a">Apenas 1ª Aula</option>
                <option value="2a">Apenas 2ª Aula</option>
              </select>

              <button
                onClick={() => setFiltroAlerta(!filtroAlerta)}
                className={`py-2 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-all ${
                  filtroAlerta ? 'bg-amber-500/20 text-amber-400 border-amber-500/40' : 'bg-[var(--color-bg-header)] border-white/10 text-[#8CA0BD]'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
                <span>Alerta &lt;75%</span>
              </button>

              <button
                onClick={exportPDFOriginal}
                className="py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 text-white font-medium text-xs hover:bg-white/10 transition-colors flex items-center gap-2"
              >
                <Download className="w-4 h-4 text-[var(--color-primary)]" />
                <span>Exportar PDF</span>
              </button>

              <button
                onClick={exportExcelOriginal}
                className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold text-xs shadow-lg hover:opacity-95 transition-all flex items-center gap-2"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Exportar Excel</span>
              </button>

              <button
                onClick={exportCSVOriginal}
                className="py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 text-emerald-400 font-bold text-xs hover:bg-white/10 transition-colors flex items-center gap-2"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Exportar CSV</span>
              </button>

              <button
                onClick={abrirCompartilharFrequencia}
                disabled={filteredStats.length === 0}
                className="py-2.5 px-4 rounded-xl bg-[var(--color-primary)]/15 border border-[var(--color-primary)]/30 text-[var(--color-primary)] font-bold text-xs hover:bg-[var(--color-primary)]/25 transition-colors flex items-center gap-2 disabled:opacity-40"
              >
                <Share2 className="w-4 h-4" />
                <span>Compartilhar</span>
              </button>
            </div>
          </div>

          <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl overflow-x-auto">
            <div className="mb-4 flex items-center justify-between text-xs text-[#8CA0BD]">
              <span>Turma: <strong className="text-white">{turmaNomeFreq}</strong> ({turmaAlunosListFreq.length} alunos)</span>
              <span>Aulas encerradas contabilizadas: <strong className="text-white">{totalChamadasFreq}</strong></span>
            </div>

            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs font-semibold text-[#8CA0BD] uppercase tracking-wider">
                  <th className="py-3 px-4">RA</th>
                  <th className="py-3 px-4">Aluno</th>
                  {isTodasTurmas && <th className="py-3 px-4">Turma</th>}
                  <th className="py-3 px-4 text-center">Presenças / Justificadas</th>
                  <th className="py-3 px-4 text-center">Faltas</th>
                  <th className="py-3 px-4 text-center">Frequência</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredStats.length === 0 ? (
                  <tr>
                    <td colSpan={isTodasTurmas ? 6 : 5} className="py-8 text-center text-xs text-[#8CA0BD]">
                      Nenhum aluno encontrado para os critérios selecionados.
                    </td>
                  </tr>
                ) : (
                  filteredStats.map(({ aluno, turmasNomes, presentes, faltas, frequencia }) => {
                    const isAlerta = frequencia < 75;
                    return (
                      <tr key={aluno.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4 font-mono text-xs text-[#8CA0BD]">{aluno.ra}</td>
                        <td className="py-3 px-4 font-medium text-white flex items-center gap-2">
                          {aluno.nome}
                          {isAlerta && (
                            <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-400 text-[10px] font-bold">
                              Abaixo de 75%
                            </span>
                          )}
                        </td>
                        {isTodasTurmas && (
                          <td className="py-3 px-4 text-xs text-[#8CA0BD]">
                            {turmasNomes || '-'}
                          </td>
                        )}
                        <td className="py-3 px-4 text-center text-emerald-400 font-semibold">{presentes}</td>
                        <td className="py-3 px-4 text-center text-red-400 font-semibold">{faltas}</td>
                        <td className={`py-3 px-4 text-center font-bold ${isAlerta ? 'text-red-400' : 'text-[var(--color-primary)]'}`}>
                          {frequencia.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO DE RELATÓRIO */}
      {/* ========================================================================= */}
      {chamadaParaExcluir && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[var(--color-surface)] border border-red-500/30 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Excluir Relatório de Chamada?</h3>
                <p className="text-xs text-[#8CA0BD]">Esta operação não poderá ser revertida</p>
              </div>
            </div>

            <div className="bg-[var(--color-bg-header)] border border-white/5 rounded-2xl p-4 text-xs space-y-2 text-[#E6EDF7]">
              <div className="flex justify-between">
                <span className="text-[#8CA0BD]">Data da Aula:</span>
                <strong className="text-white">{formatarData(chamadaParaExcluir.data_aula)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8CA0BD]">Horário:</span>
                <strong className="text-white">{formatarHorario(chamadaParaExcluir)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8CA0BD]">Turma:</span>
                <strong className="text-white">{turmasMap.get(chamadaParaExcluir.turma_id)?.nome || 'Turma'}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8CA0BD]">Disciplina:</span>
                <strong className="text-white">{discMap.get(chamadaParaExcluir.disciplina_id)?.nome || 'Disciplina'}</strong>
              </div>
              {chamadaParaExcluir.titulo && (
                <div className="flex justify-between">
                  <span className="text-[#8CA0BD]">Tema:</span>
                  <strong className="text-white truncate max-w-[200px]">{chamadaParaExcluir.titulo}</strong>
                </div>
              )}
            </div>

            <p className="text-xs text-red-300/90 bg-red-500/10 border border-red-500/20 rounded-xl p-3">
              A exclusão deste relatório removerá permanentemente a sessão de chamada e todas as presenças ou faltas associadas a esta aula.
            </p>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setChamadaParaExcluir(null)}
                disabled={excluindo}
                className="flex-1 py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 text-white font-medium text-xs hover:bg-white/10 transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarExclusao}
                disabled={excluindo}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-500 hover:bg-red-600 text-white font-bold text-xs shadow-lg shadow-red-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {excluindo ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Excluindo...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Confirmar Exclusão</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE DETALHES COMPLETOS DA CHAMADA (LISTA DE ALUNOS) */}
      {/* ========================================================================= */}
      {chamadaDetalhes && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-[var(--color-surface)] border border-white/15 rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl animate-in fade-in zoom-in-95">
            {/* Header do Modal */}
            <div className="p-5 border-b border-white/10 flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)] font-bold text-xs border border-[var(--color-primary)]/20">
                    {turmasMap.get(chamadaDetalhes.turma_id)?.nome}
                  </span>
                  <span className="text-xs text-[#8CA0BD]">
                    {discMap.get(chamadaDetalhes.disciplina_id)?.nome}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    chamadaDetalhes.status === 'aberta' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-sky-500/20 text-sky-300'
                  }`}>
                    {chamadaDetalhes.status === 'aberta' ? 'Aberta' : 'Encerrada'}
                  </span>
                  {chamadaDetalhes.laboratorio && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25">
                      <FlaskConical className="w-3 h-3" />
                      {formatarLaboratorioLabel(chamadaDetalhes.laboratorio)}
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-white">
                  {chamadaDetalhes.titulo || 'Relatório Detalhado da Chamada'}
                </h2>
                <p className="text-xs text-[#8CA0BD]">
                  Data: <strong className="text-white">{formatarData(chamadaDetalhes.data_aula)}</strong> · Horário: <strong className="text-white">{formatarHorario(chamadaDetalhes)}</strong>
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                <button
                  type="button"
                  onClick={() => setEditandoPresencas(v => !v)}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 ${
                    editandoPresencas
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-[var(--color-primary)]/15 border-[var(--color-primary)]/30 text-[var(--color-primary)] hover:bg-[var(--color-primary)]/25'
                  }`}
                  title="Corrigir presenças ou faltas neste relatório"
                >
                  {editandoPresencas ? <Check className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                  <span>{editandoPresencas ? 'Concluir Edição' : 'Corrigir Presenças'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => abrirCompartilharChamadaIndividual(chamadaDetalhes)}
                  className="py-2 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold hover:bg-emerald-500/25 transition-colors flex items-center gap-1.5"
                  title="Compartilhar por WhatsApp ou E-mail"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Compartilhar</span>
                </button>
                <button
                  onClick={() => exportarChamadaIndividualPDF(chamadaDetalhes)}
                  className="p-2 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-colors"
                  title="Exportar esta chamada em PDF"
                >
                  <Download className="w-4 h-4 text-[var(--color-primary)]" />
                </button>
                <button
                  onClick={() => {
                    setEditandoPresencas(false);
                    setEditandoObs(false);
                    setChamadaDetalhes(null);
                  }}
                  className="p-2 rounded-xl bg-white/5 border border-white/10 text-[#8CA0BD] hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Conteúdo do Modal: Tabela de Alunos */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {(() => {
                const stats = getChamadaStats(chamadaDetalhes);
                const alunoIdsInTurma = new Set(turmaAlunos.filter(ta => ta.turma_id === chamadaDetalhes.turma_id).map(ta => ta.aluno_id));
                const alunosChamada = alunos.filter(a => alunoIdsInTurma.has(a.id)).sort((a, b) => a.nome.localeCompare(b.nome));
                const chamadaPresencas = presencas.filter(p => p.chamada_id === chamadaDetalhes.id);

                return (
                  <>
                    {/* Resumo Rápido */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-[var(--color-bg-header)] border border-white/5 rounded-2xl p-3 text-center">
                        <span className="text-xs text-[#8CA0BD] block">Total de Alunos</span>
                        <strong className="text-lg text-white font-bold">{stats.totalAlunos}</strong>
                        {stats.periodosCount === 2 && (
                          <span className="text-[10px] text-[#8CA0BD]/75 block mt-0.5">
                            {stats.totalPeriodos} aulas (1ª e 2ª)
                          </span>
                        )}
                      </div>
                      <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-3 text-center">
                        <span className="text-xs text-emerald-300/80 block">Presentes</span>
                        <strong className="text-lg text-emerald-400 font-bold">{stats.presentesCount}</strong>
                        {stats.periodosCount === 2 && (
                          <span className="text-[10px] text-emerald-300/70 block mt-0.5">
                            1ª: {stats.presentes1a} · 2ª: {stats.presentes2a}
                          </span>
                        )}
                      </div>
                      <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-3 text-center">
                        <span className="text-xs text-red-300/80 block">Faltas</span>
                        <strong className="text-lg text-red-400 font-bold">{stats.faltasCount}</strong>
                        {stats.periodosCount === 2 && (
                          <span className="text-[10px] text-red-300/70 block mt-0.5">
                            1ª: {stats.faltas1a} · 2ª: {stats.faltas2a}
                          </span>
                        )}
                      </div>
                      <div className="bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/20 rounded-2xl p-3 text-center">
                        <span className="text-xs text-[var(--color-primary)]/80 block">Frequência</span>
                        <strong className="text-lg text-[var(--color-primary)] font-bold">{stats.taxaPresenca.toFixed(1)}%</strong>
                        {stats.periodosCount === 2 && (
                          <span className="text-[10px] text-[var(--color-primary)]/70 block mt-0.5">
                            {stats.presentesCount}/{stats.totalPeriodos} presenças
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Observações e Normas de Biossegurança da Chamada */}
                    <div className="bg-[var(--color-bg-header)] border border-amber-500/25 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
                          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                          <span>Observações e Normas de Biossegurança</span>
                        </div>
                        {!editandoObs && (
                          <button
                            type="button"
                            onClick={() => {
                              setObsDraft(chamadaDetalhes.observacoes || '');
                              setEditandoObs(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                            <span>Editar Observações</span>
                          </button>
                        )}
                      </div>

                      {editandoObs ? (
                        <div className="space-y-3">
                          <ObservacoesBiossegurancaField
                            value={obsDraft}
                            onChange={setObsDraft}
                            laboratorioSugestao={chamadaDetalhes.laboratorio}
                            tipoAula={chamadaDetalhes.tipo_aula}
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={salvandoObs}
                              onClick={() => setEditandoObs(false)}
                              className="py-2 px-4 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-white hover:bg-white/10"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              disabled={salvandoObs}
                              onClick={async () => {
                                try {
                                  setSalvandoObs(true);
                                  setMensagemErro(null);
                                  const novoValor = obsDraft.trim() || null;
                                  await dbOps.atualizarChamada(chamadaDetalhes.id, { observacoes: novoValor });
                                  setChamadaDetalhes(prev => prev ? { ...prev, observacoes: novoValor } : prev);
                                  setEditandoObs(false);
                                  playPositiveSound();
                                  setMensagemSucesso('Observações e normas de biossegurança atualizadas!');
                                  setTimeout(() => setMensagemSucesso(null), 3500);
                                  await onPresencasChange?.();
                                } catch (err: any) {
                                  playDenialSound();
                                  setMensagemErro(err.message || 'Erro ao atualizar observações da chamada.');
                                } finally {
                                  setSalvandoObs(false);
                                }
                              }}
                              className="py-2 px-4 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] text-xs font-bold shadow hover:opacity-95 disabled:opacity-50"
                            >
                              {salvandoObs ? 'Salvando...' : 'Salvar Observações'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {isBiossegurancaRequerida(chamadaDetalhes.tipo_aula, chamadaDetalhes.laboratorio, chamadaDetalhes.observacoes) ? (
                            <ul className="space-y-1 text-xs text-[#CBD5E1] bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                              <li className="font-bold text-amber-300 text-[11px] uppercase tracking-wider mb-1">
                                Normas Gerais Obrigatórias (Laboratório)
                              </li>
                              {NORMAS_BIOSSEGURANCA_GERAIS.map(norma => (
                                <li key={norma.titulo}>
                                  <strong className="text-amber-200">{norma.titulo}:</strong> {norma.texto}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <div className="text-xs text-[#CBD5E1] bg-sky-500/10 border border-sky-500/20 rounded-xl p-3 space-y-1">
                              <span className="font-bold text-sky-300 text-[11px] uppercase tracking-wider block">
                                Sala de Aula Normal (Aula Teórica)
                              </span>
                              <p>
                                O aviso de biossegurança de laboratório (jaleco obrigatório, formol e peças anatômicas) é <strong>dispensado</strong> para os alunos nesta aula teórica.
                              </p>
                            </div>
                          )}
                          {chamadaDetalhes.observacoes?.trim() ? (
                            <div className="text-xs text-white bg-cyan-500/10 border border-cyan-500/20 rounded-xl p-3 space-y-1">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                                Observações Adicionais da Aula
                              </div>
                              <p className="whitespace-pre-line leading-relaxed text-[#E6EDF7]">
                                {chamadaDetalhes.observacoes.trim()}
                              </p>
                            </div>
                          ) : (
                            <p className="text-[11px] text-[#8CA0BD] italic">
                              Nenhuma observação adicional registrada para esta aula. Clique em &quot;Editar Observações&quot; para adicionar orientações personalizadas.
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {editandoPresencas && (
                      <div className="bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/30 rounded-2xl px-4 py-2.5 text-xs text-[#E6EDF7] flex items-center justify-between gap-2 flex-wrap">
                        <span>
                          Modo de correção ativo: toque em <b className="text-emerald-300">P</b> (Presente), <b className="text-red-300">F</b> (Falta) ou <b className="text-amber-300">J</b> (Justificada) em cada aula. Os totais atualizam na hora.
                        </span>
                      </div>
                    )}

                    {/* Tabela de Presenças da Sessão */}
                    <div className="border border-white/10 rounded-2xl overflow-x-auto bg-[var(--color-bg-header)]">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-white/5 border-b border-white/10 text-[#8CA0BD] font-semibold uppercase tracking-wider">
                          <tr>
                            <th className="py-2.5 px-3">RA</th>
                            <th className="py-2.5 px-3">Aluno</th>
                            <th className="py-2.5 px-3 text-center">1ª Aula</th>
                            <th className="py-2.5 px-3 text-center">2ª Aula</th>
                            <th className="py-2.5 px-3 text-center">Origem</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {alunosChamada.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-6 text-center text-[#8CA0BD]">
                                Nenhum aluno vinculado a esta turma.
                              </td>
                            </tr>
                          ) : (
                            alunosChamada.map(aluno => {
                              const p1 = chamadaPresencas.find(p => p.aluno_id === aluno.id && p.periodo === '1a');
                              const p2 = chamadaPresencas.find(p => p.aluno_id === aluno.id && p.periodo === '2a');

                              const renderTag = (p: Presenca | undefined, periodo: '1a' | '2a') => {
                                const statusEfetivo: 'presente' | 'falta' | 'justificada' | null = p
                                  ? p.status
                                  : chamadaDetalhes.status === 'encerrada' && (periodo === '1a' || stats.periodosCount === 2)
                                  ? 'falta'
                                  : null;
                                const isSaving = salvandoCelula === `${aluno.id}:${periodo}`;

                                if (editandoPresencas) {
                                  return (
                                    <div className="inline-flex items-center gap-1">
                                      {isSaving ? (
                                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--color-primary)] mx-3" />
                                      ) : (
                                        <>
                                          <button
                                            type="button"
                                            disabled={Boolean(salvandoCelula)}
                                            onClick={() => handleCorrigirPresenca(chamadaDetalhes.id, aluno.id, periodo, 'presente', p?.origem)}
                                            className={`min-w-[26px] h-7 px-1.5 rounded-md text-[10px] font-bold border transition-all disabled:opacity-50 ${
                                              statusEfetivo === 'presente'
                                                ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow'
                                                : 'bg-white/5 text-[#8CA0BD] border-white/10 hover:text-emerald-300 hover:border-emerald-500/40'
                                            }`}
                                            title="Marcar Presente"
                                          >
                                            P
                                          </button>
                                          <button
                                            type="button"
                                            disabled={Boolean(salvandoCelula)}
                                            onClick={() => handleCorrigirPresenca(chamadaDetalhes.id, aluno.id, periodo, 'falta', p?.origem)}
                                            className={`min-w-[26px] h-7 px-1.5 rounded-md text-[10px] font-bold border transition-all disabled:opacity-50 ${
                                              statusEfetivo === 'falta'
                                                ? 'bg-red-500 text-white border-red-400 shadow'
                                                : 'bg-white/5 text-[#8CA0BD] border-white/10 hover:text-red-300 hover:border-red-500/40'
                                            }`}
                                            title="Marcar Falta"
                                          >
                                            F
                                          </button>
                                          <button
                                            type="button"
                                            disabled={Boolean(salvandoCelula)}
                                            onClick={() => handleCorrigirPresenca(chamadaDetalhes.id, aluno.id, periodo, 'justificada', p?.origem)}
                                            className={`min-w-[26px] h-7 px-1.5 rounded-md text-[10px] font-bold border transition-all disabled:opacity-50 ${
                                              statusEfetivo === 'justificada'
                                                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow'
                                                : 'bg-white/5 text-[#8CA0BD] border-white/10 hover:text-amber-300 hover:border-amber-500/40'
                                            }`}
                                            title="Marcar Falta Justificada"
                                          >
                                            J
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  );
                                }

                                if (!statusEfetivo) {
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => setEditandoPresencas(true)}
                                      className="text-slate-500 font-mono text-[10px] hover:text-white px-2 py-0.5 rounded hover:bg-white/5"
                                      title="Clique para corrigir presença/falta"
                                    >
                                      --
                                    </button>
                                  );
                                }
                                if (statusEfetivo === 'presente') {
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => setEditandoPresencas(true)}
                                      className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 transition-colors"
                                      title="Clique para corrigir presença/falta"
                                    >
                                      <Check className="w-3 h-3" /> P
                                    </button>
                                  );
                                }
                                if (statusEfetivo === 'justificada') {
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => setEditandoPresencas(true)}
                                      className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 transition-colors"
                                      title="Clique para corrigir presença/falta"
                                    >
                                      J
                                    </button>
                                  );
                                }
                                return (
                                  <button
                                    type="button"
                                    onClick={() => setEditandoPresencas(true)}
                                    className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-red-500/20 text-red-300 hover:bg-red-500/30 transition-colors"
                                    title="Clique para corrigir presença/falta"
                                  >
                                    <X className="w-3 h-3" /> F
                                  </button>
                                );
                              };

                              const origemText = (p?: Presenca) => {
                                if (!p) return '-';
                                if (p.origem === 'qr_dinamico') return 'QR Dinâmico';
                                if (p.origem === 'leitura_professor') return 'Leitura Prof';
                                return 'Manual';
                              };

                              const pOrigem = (p1 && p1.status !== 'falta') ? p1 : (p2 && p2.status !== 'falta') ? p2 : (p1 || p2);

                              return (
                                <tr key={aluno.id} className="hover:bg-white/[0.02]">
                                  <td className="py-2 px-3 font-mono text-[#8CA0BD]">{aluno.ra}</td>
                                  <td className="py-2 px-3 font-medium text-white">{aluno.nome}</td>
                                  <td className="py-2 px-3 text-center">{renderTag(p1, '1a')}</td>
                                  <td className="py-2 px-3 text-center">{renderTag(p2, '2a')}</td>
                                  <td className="py-2 px-3 text-center text-[#8CA0BD] text-[11px]">
                                    {origemText(pOrigem)}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Rodapé do Modal com Ações */}
            <div className="p-4 border-t border-white/10 flex items-center justify-between gap-3 bg-[var(--color-bg-header)]/50 rounded-b-3xl flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setChamadaParaExcluir(chamadaDetalhes);
                }}
                className="py-2 px-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 font-bold text-xs hover:bg-red-500/20 transition-all flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Excluir este Relatório</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditandoPresencas(false);
                  setEditandoObs(false);
                  setChamadaDetalhes(null);
                }}
                className="py-2 px-5 rounded-xl bg-white/10 text-white font-semibold text-xs hover:bg-white/15 transition-colors ml-auto"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      <RelatorioShareModal
        isOpen={Boolean(sharePayload)}
        onClose={() => setSharePayload(null)}
        payload={sharePayload}
        currentEmail={currentProfessor?.email}
      />
    </div>
  );
};

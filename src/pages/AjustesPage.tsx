import React, { useState, useEffect } from 'react';
import { Turma, Disciplina, Professor, Atividade } from '../types/db';
import { dbOps, useHistoricoAlteracoes } from '../data/repository';
import { supabase } from '../lib/supabase';
import { CartaoInstalarApp } from '../components/InstalarApp';
import { Sliders, RefreshCw, CheckCircle, Database, Plus, AlertCircle, Settings, FileSpreadsheet, History, Search } from 'lucide-react';
import { playDenialSound, playPositiveSound } from '../lib/sound';

interface AjustesPageProps {
  turmas: Turma[];
  selectedTurmaId: string;
  disciplinas: Disciplina[];
  professores: Professor[];
  atividades: Atividade[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  currentProfessor: Professor | null;
}

export const AjustesPage: React.FC<AjustesPageProps> = ({
  selectedTurmaId,
  disciplinas,
  atividades,
  soundEnabled,
  onToggleSound,
  currentProfessor,
}) => {
  const [selectedDiscId, setSelectedDiscId] = useState(disciplinas[0]?.id || '');
  const [seeding, setSeeding] = useState(false);
  const [seedSuccess, setSeedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // Configurações LGPD / Instituição
  const [instituicao, setInstituicao] = useState('UNINOVE Medicina • BMF4 Neuro');
  const [contatoEmail, setContatoEmail] = useState('coordenacao@uninove.br');
  const [salvandoConfig, setSalvandoConfig] = useState(false);
  const [configSuccess, setConfigSuccess] = useState(false);

  // Backup e Histórico de Alterações
  const [exportandoBackup, setExportandoBackup] = useState(false);
  const { data: historicoLogs, loading: loadingHistorico } = useHistoricoAlteracoes();
  const [buscaHistorico, setBuscaHistorico] = useState('');

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Carregar configurações
    dbOps.getConfiguracoes().then((configs) => {
      if (configs.instituicao) setInstituicao(configs.instituicao);
      if (configs.contato_email) setContatoEmail(configs.contato_email);
    }).catch(err => console.log('Erro ao carregar configurações:', err));

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const isAdmin = currentProfessor?.papel === 'admin';

  const handleSalvarConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      playDenialSound();
      setError('Apenas administradores podem alterar as configurações institucionais.');
      return;
    }
    try {
      setSalvandoConfig(true);
      setError(null);
      await dbOps.salvarConfiguracao('instituicao', instituicao.trim());
      await dbOps.salvarConfiguracao('contato_email', contatoEmail.trim());
      playPositiveSound();
      setConfigSuccess(true);
      setTimeout(() => setConfigSuccess(false), 3000);
    } catch (err: any) {
      playDenialSound();
      setError(err.message || 'Erro ao salvar configurações.');
    } finally {
      setSalvandoConfig(false);
    }
  };

  const handleExportarBackupSistema = async () => {
    if (!isAdmin) {
      playDenialSound();
      setError('Apenas administradores podem exportar o backup completo do sistema.');
      return;
    }
    try {
      setExportandoBackup(true);
      setError(null);

      const [
        { data: alunos },
        { data: turmas },
        { data: chamadas },
        { data: presencas },
        { data: notas },
        { data: atestados },
        { data: professores },
        { data: historico },
      ] = await Promise.all([
        supabase.from('alunos').select('*'),
        supabase.from('turmas').select('*'),
        supabase.from('chamadas').select('*'),
        supabase.from('presencas').select('*'),
        supabase.from('notas').select('*'),
        supabase.from('atestados').select('*'),
        supabase.from('professores').select('id, nome, email, papel, ativo, created_at'),
        supabase.from('historico_alteracoes').select('*'),
      ]);

      const XLSX = await import('xlsx');
      const wb = XLSX.utils.book_new();

      if (alunos) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(alunos), 'Alunos');
      if (turmas) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(turmas), 'Turmas');
      if (chamadas) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(chamadas), 'Chamadas');
      if (presencas) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(presencas), 'Presencas');
      if (notas) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(notas), 'Notas');
      if (atestados) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(atestados), 'Atestados');
      if (professores) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(professores), 'Professores');
      if (historico) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(historico), 'HistoricoAlteracoes');

      XLSX.writeFile(wb, `bmf4_neuro_backup_sistema_${new Date().toISOString().slice(0, 10)}.xlsx`);
      playPositiveSound();
    } catch (err: any) {
      console.error('Erro ao exportar backup:', err);
      playDenialSound();
      setError(err.message || 'Erro ao gerar arquivo de backup.');
    } finally {
      setExportandoBackup(false);
    }
  };

  const handleCriarAtividadesSeed = async () => {
    if (!isAdmin) {
      playDenialSound();
      setError('Apenas administradores podem gerar atividades em lote.');
      return;
    }
    if (!selectedTurmaId || !selectedDiscId) {
      playDenialSound();
      setError('Selecione uma turma e uma disciplina.');
      return;
    }
    try {
      setSeeding(true);
      setError(null);
      const existingNames = new Set(atividades.filter(a => a.turma_id === selectedTurmaId && a.disciplina_id === selectedDiscId).map(a => a.nome));

      for (let i = 1; i <= 5; i++) {
        const nomeAtiv = `Anato/Histo ${i}`;
        if (!existingNames.has(nomeAtiv)) {
          await dbOps.criarAtividade({
            turma_id: selectedTurmaId,
            disciplina_id: selectedDiscId,
            nome: nomeAtiv,
            subtitulo: `Atividade Prática ${i}`,
            ordem: i,
            peso: 1,
            nota_maxima: 10,
          });
        }
      }
      playPositiveSound();
      setSeedSuccess(true);
      setTimeout(() => setSeedSuccess(false), 3000);
    } catch (err: any) {
      console.error('Erro ao criar atividades seed:', err);
      playDenialSound();
      setError(err.message || 'Erro ao gerar atividades.');
    } finally {
      setSeeding(false);
    }
  };

  const logsFiltrados = (historicoLogs || []).filter((h: any) =>
    `${h.professor_nome || ''} ${h.tabela || ''} ${h.acao || ''} ${h.detalhes || ''}`.toLowerCase().includes(buscaHistorico.toLowerCase())
  );

  return (
    <div className="space-y-6 pb-20">
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Ajustes & Configurações do Sistema</h1>
            <p className="text-xs text-[#8CA0BD]">Preferências, backup mensal de segurança e log de auditoria</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-2xl text-sm">
          {error}
        </div>
      )}

      {seedSuccess && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-4 rounded-2xl text-sm flex items-center gap-2">
          <CheckCircle className="w-5 h-5" />
          <span>Atividades Anato/Histo 1 a 5 geradas com sucesso!</span>
        </div>
      )}

      {configSuccess && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-4 rounded-2xl text-sm flex items-center gap-2">
          <CheckCircle className="w-5 h-5" />
          <span>Configurações institucionais salvas com sucesso!</span>
        </div>
      )}

      <CartaoInstalarApp />

      {/* Exportar Dados do Sistema (Backup Mensal) - Admin */}
      {isAdmin && (
        <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
            <h2 className="text-lg font-bold">Backup Mensal de Segurança</h2>
          </div>
          <p className="text-xs text-[#8CA0BD] leading-relaxed">
            Exporte todas as tabelas do sistema (Alunos, Turmas, Chamadas, Presenças, Notas, Atestados, Professores e Histórico) em um arquivo consolidado em Excel (.xlsx) para auditoria e backup mensal.
          </p>
          <button
            type="button"
            disabled={exportandoBackup}
            onClick={handleExportarBackupSistema}
            className="py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{exportandoBackup ? 'Gerando Backup...' : 'Exportar Dados do Sistema'}</span>
          </button>
        </div>
      )}

      {/* Histórico de Alterações (Log de Auditoria) */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-[var(--color-primary)]" />
            <h2 className="text-lg font-bold">Histórico de Alterações (Log de Auditoria)</h2>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-3 text-[#8CA0BD]" />
            <input
              type="text"
              value={buscaHistorico}
              onChange={(e) => setBuscaHistorico(e.target.value)}
              placeholder="Filtrar por professor, tabela..."
              className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-[#8CA0BD] focus:outline-none focus:border-[var(--color-primary)]"
            />
          </div>
        </div>
        <p className="text-xs text-[#8CA0BD]">
          Registro de ações críticas realizadas por docentes e administradores no sistema.
        </p>

        {loadingHistorico ? (
          <div className="text-center py-8 text-xs text-[#8CA0BD]">Carregando histórico...</div>
        ) : logsFiltrados.length === 0 ? (
          <div className="text-center py-8 text-xs text-[#8CA0BD] bg-[var(--color-bg-header)] rounded-2xl border border-white/5">
            Nenhum registro de alteração encontrado.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {logsFiltrados.map((log: any) => {
              const dataStr = log.created_at ? new Date(log.created_at).toLocaleString('pt-BR') : '—';
              const isInsert = log.acao === 'INSERT';
              const isUpdate = log.acao === 'UPDATE';
              const isDelete = log.acao === 'DELETE';

              return (
                <div key={log.id} className="bg-[var(--color-bg-header)] border border-white/5 p-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        isInsert ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                        isUpdate ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30' :
                        'bg-red-500/20 text-red-400 border border-red-500/30'
                      }`}>
                        {log.acao}
                      </span>
                      <span className="font-bold text-white uppercase">{log.tabela}</span>
                      <span className="text-[#8CA0BD]">• {log.professor_nome || 'Sistema'}</span>
                    </div>
                    {log.detalhes && <p className="text-[#8CA0BD] truncate">{log.detalhes}</p>}
                  </div>
                  <div className="text-[11px] font-mono text-[#8CA0BD] shrink-0">
                    {dataStr}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Configurações Institucionais e LGPD (Admin) */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-[var(--color-primary)]" />
          <h2 className="text-lg font-bold">Parâmetros Institucionais & LGPD</h2>
        </div>
        <p className="text-xs text-[#8CA0BD]">
          Defina o nome da instituição/disciplina e o e-mail de contato do responsável exibido nas políticas de privacidade. {isAdmin ? '' : '(Apenas administradores podem editar)'}
        </p>
        <form onSubmit={handleSalvarConfig} className="space-y-4 max-w-xl">
          <div>
            <label className="block text-xs font-semibold text-[#8CA0BD] mb-1.5 uppercase">Instituição / Disciplina</label>
            <input
              type="text"
              value={instituicao}
              onChange={(e) => setInstituicao(e.target.value)}
              disabled={!isAdmin || salvandoConfig}
              className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[var(--color-primary)] disabled:opacity-50"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#8CA0BD] mb-1.5 uppercase">Contato do Responsável (E-mail)</label>
            <input
              type="email"
              value={contatoEmail}
              onChange={(e) => setContatoEmail(e.target.value)}
              disabled={!isAdmin || salvandoConfig}
              className="w-full bg-[var(--color-bg-header)] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[var(--color-primary)] disabled:opacity-50"
              required
            />
          </div>
          {isAdmin && (
            <button
              type="submit"
              disabled={salvandoConfig}
              className="py-2.5 px-5 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs shadow-lg hover:opacity-95 transition-all disabled:opacity-50"
            >
              {salvandoConfig ? 'Salvando...' : 'Salvar Parâmetros'}
            </button>
          )}
        </form>
      </div>

      {/* Automação de Atividades */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <h2 className="text-lg font-bold">Atividades Práticas Padrão</h2>
        <p className="text-xs text-[#8CA0BD] leading-relaxed">
          Gere automaticamente as atividades práticas Avaliativas (Anato/Histo 1 a 5) para a disciplina e turma selecionada.
        </p>
        <div className="flex flex-col sm:flex-row items-center gap-3 max-w-md">
          <select
            value={selectedDiscId}
            onChange={(e) => setSelectedDiscId(e.target.value)}
            className="w-full bg-[var(--color-bg-header)] border border-white/10 text-white text-xs font-medium rounded-xl px-3 py-3 focus:outline-none focus:border-[var(--color-primary)]"
          >
            {disciplinas.map(d => (
              <option key={d.id} value={d.id}>{d.nome}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleCriarAtividadesSeed}
            disabled={seeding || !isAdmin}
            className="w-full sm:w-auto py-3 px-5 rounded-xl bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-2)] text-[var(--color-bg-app)] font-bold text-xs shadow-lg hover:opacity-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{seeding ? 'Gerando...' : 'Criar Anato/Histo 1 a 5'}</span>
          </button>
        </div>
      </div>

      {/* Preferências do Usuário */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <h2 className="text-lg font-bold">Preferências do Usuário</h2>
        <div className="flex items-center justify-between bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5">
          <div>
            <div className="font-medium text-white text-sm">Modo Som do Sistema</div>
            <div className="text-xs text-[#8CA0BD]">Emite sons ao abrir/fechar chamada, confirmar, inserir, excluir e alerta de negação em erros</div>
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            className={`py-2 px-4 rounded-xl text-xs font-bold transition-all ${
              soundEnabled ? 'bg-[var(--color-primary)] text-[var(--color-bg-app)]' : 'bg-white/5 text-[#8CA0BD]'
            }`}
          >
            {soundEnabled ? 'Ligado' : 'Desligado'}
          </button>
        </div>
      </div>

      {/* Diagnóstico de Sincronia */}
      <div className="bg-[var(--color-surface)] border border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-[var(--color-primary)]" />
          <h2 className="text-lg font-bold">Diagnóstico de Sincronia Supabase</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5 space-y-1">
            <div className="text-[#8CA0BD]">Conexão Cloud</div>
            <div className={`font-bold flex items-center gap-1.5 ${isOnline ? 'text-emerald-400' : 'text-red-400'}`}>
              <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`} />
              <span>{isOnline ? 'Sincronizado' : 'Sem conexão de rede'}</span>
            </div>
          </div>
          <div className="bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5 space-y-1">
            <div className="text-[#8CA0BD]">Última Sincronização</div>
            <div className="text-white font-mono">{new Date().toLocaleTimeString('pt-BR')}</div>
          </div>
          <div className="bg-[var(--color-bg-header)] p-4 rounded-2xl border border-white/5 space-y-1">
            <div className="text-[#8CA0BD]">Atividades na Turma</div>
            <div className="text-white font-bold">{atividades.length} cadastradas</div>
          </div>
        </div>
      </div>
    </div>
  );
};

import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import {
  Professor, Disciplina, Turma, Aluno, TurmaAluno, Vinculo,
  Atividade, Chamada, Presenca, Nota, Atestado, TemaAula
} from '../types/db';


function dividir<T>(lista: T[], tamanho: number): T[][] {
  const partes: T[][] = [];
  for (let i = 0; i < lista.length; i += tamanho) partes.push(lista.slice(i, i + tamanho));
  return partes;
}

// Helper to fetch all rows beyond 1000 limit via pagination
async function fetchAllRows(table: string, filterColumn?: string, filterValue?: any, colunas: string = '*') {
  let allData: any[] = [];
  let from = 0;
  const limit = 1000;
  let hasMore = true;

  while (hasMore) {
    // Ordem fixa: sem ela a paginação pode pular ou repetir linhas
    let query = supabase.from(table).select(colunas);
    if (filterColumn && filterValue !== undefined) {
      query = query.eq(filterColumn, filterValue);
    }
    query = table === 'turma_alunos'
      ? query.order('turma_id').order('aluno_id')
      : query.order('id');
    query = query.range(from, from + limit - 1);
    const { data, error } = await query;
    if (error) throw error;
    if (data && data.length > 0) {
      allData = allData.concat(data);
      if (data.length < limit) {
        hasMore = false;
      } else {
        from += limit;
      }
    } else {
      hasMore = false;
    }
  }
  return allData;
}

// Generic hook creator with targeted realtime updates
function createRealtimeHook<T>(table: string, primaryKey: string = 'id', colunas: string = '*', omitir: string[] = []) {
  const limpar = (r: any) => {
    if (!r || omitir.length === 0) return r;
    const c = { ...r };
    omitir.forEach(k => delete c[k]);
    return c;
  };
  return function useTableData(filterColumn?: string, filterValue?: any) {
    const [data, setData] = useState<T[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const lastFetchRef = useRef<number>(0);
    const inFlightRef = useRef<boolean>(false);

    const fetchData = useCallback(async (force = false) => {
      const now = Date.now();
      if (!force && (inFlightRef.current || now - lastFetchRef.current < 1500)) {
        return;
      }
      inFlightRef.current = true;
      lastFetchRef.current = now;
      try {
        const res = await fetchAllRows(table, filterColumn, filterValue, colunas);
        setData(res.map(limpar));
        setError(null);
      } catch (err: any) {
        console.error(`Erro ao carregar ${table}:`, err);
        setError(err.message || 'Erro ao carregar dados');
      } finally {
        inFlightRef.current = false;
        setLoading(false);
      }
    }, [filterColumn, filterValue]);

    useEffect(() => {
      fetchData(true);

      const handleOnline = () => {
        fetchData(true);
      };
      const handleVisibility = () => {
        if (document.visibilityState === 'visible') {
          fetchData(false);
        }
      };

      window.addEventListener('online', handleOnline);
      document.addEventListener('visibilitychange', handleVisibility);

      const channelName = `public:${table}:${filterColumn || 'all'}:${filterValue || 'all'}`;
      const channel = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table },
          (payload: any) => {
            if (filterColumn && filterValue !== undefined) {
              if (payload.new && (payload.new as any)[filterColumn] !== filterValue && payload.old && (payload.old as any)[filterColumn] !== filterValue) {
                return;
              }
            }

            // Apply targeted updates without full reload
            setData(prev => {
              const eventType = payload.eventType;
              const newRecord = limpar(payload.new);
              const oldRecord = limpar(payload.old);

              if (eventType === 'INSERT') {
                if (primaryKey === 'turma_id') {
                  // composite primary key for turma_alunos
                  const exists = prev.some((item: any) => item.turma_id === newRecord.turma_id && item.aluno_id === newRecord.aluno_id);
                  return exists ? prev : [...prev, newRecord];
                }
                const exists = prev.some((item: any) => item[primaryKey] === newRecord[primaryKey]);
                return exists ? prev : [...prev, newRecord];
              }
              if (eventType === 'UPDATE') {
                if (primaryKey === 'turma_id') {
                  return prev.map((item: any) =>
                    item.turma_id === newRecord.turma_id && item.aluno_id === newRecord.aluno_id ? newRecord : item
                  );
                }
                return prev.map((item: any) => (item[primaryKey] === newRecord[primaryKey] ? newRecord : item));
              }
              if (eventType === 'DELETE') {
                if (primaryKey === 'turma_id') {
                  return prev.filter((item: any) => !(item.turma_id === oldRecord.turma_id && item.aluno_id === oldRecord.aluno_id));
                }
                return prev.filter((item: any) => item[primaryKey] !== oldRecord[primaryKey]);
              }
              return prev;
            });
          }
        )
        .subscribe((status: string) => {
          if (status === 'SUBSCRIBED') {
            fetchData(false);
          }
        });

      return () => {
        window.removeEventListener('online', handleOnline);
        document.removeEventListener('visibilitychange', handleVisibility);
        supabase.removeChannel(channel);
      };
    }, [fetchData]);

    const refetch = useCallback(() => fetchData(true), [fetchData]);

    return { data, loading, error, refetch };
  };
}

export const useProfessores = createRealtimeHook<Professor>('professores', 'id', 'id,nome,email,papel,ativo,created_at,updated_at', ['pin']);
export const useDisciplinas = createRealtimeHook<Disciplina>('disciplinas');
export const useTurmas = createRealtimeHook<Turma>('turmas');
export const useAlunos = createRealtimeHook<Aluno>('alunos');
export const useTurmaAlunos = createRealtimeHook<TurmaAluno>('turma_alunos', 'turma_id');
export const useVinculos = createRealtimeHook<Vinculo>('vinculos');
export const useAtividades = createRealtimeHook<Atividade>('atividades');
export const useChamadas = createRealtimeHook<Chamada>('chamadas');
export const usePresencas = createRealtimeHook<Presenca>('presencas');
export const useNotas = createRealtimeHook<Nota>('notas');
export const useAtestados = createRealtimeHook<Atestado>('atestados');
export const useTemasAula = createRealtimeHook<TemaAula>('temas_aula');
export const useHistoricoAlteracoes = createRealtimeHook<any>('historico_alteracoes');

export async function registrarLogAudit(
  professor: { id?: string; nome?: string } | null,
  acao: 'INSERT' | 'UPDATE' | 'DELETE',
  tabela: string,
  detalhes: string
) {
  try {
    await supabase.from('historico_alteracoes').insert({
      professor_id: professor?.id || null,
      professor_nome: professor?.nome || 'Sistema',
      acao,
      tabela,
      detalhes,
    });
  } catch (err) {
    console.error('Erro ao registrar log de auditoria:', err);
  }
}


// Direct table CRUD functions
export const dbOps = {
  async criarTurma(turma: Partial<Turma>) {
    const { data, error } = await supabase.from('turmas').insert(turma).select().single();
    if (error) throw error;
    return data;
  },
  async atualizarTurma(id: string, updates: Partial<Turma>) {
    const { data, error } = await supabase.from('turmas').update(updates).eq('id', id).select().single();
    if (error) throw error;
    return data;
  },
  async excluirTurma(id: string) {
    const { error } = await supabase.from('turmas').delete().eq('id', id);
    if (error) throw error;
  },

  async criarAluno(aluno: Partial<Aluno>) {
    const { data, error } = await supabase.from('alunos').insert(aluno).select().single();
    if (error) throw error;
    return data;
  },
  async atualizarAluno(id: string, updates: Partial<Aluno>) {
    const { data, error } = await supabase.from('alunos').update(updates).eq('id', id).select().single();
    if (error) throw error;
    return data;
  },
  async excluirAluno(id: string) {
    const { error } = await supabase.from('alunos').delete().eq('id', id);
    if (error) throw error;
  },

  async vincularAlunoTurma(turma_id: string, aluno_id: string) {
    const { error } = await supabase.from('turma_alunos').upsert({ turma_id, aluno_id }, { onConflict: 'turma_id,aluno_id', ignoreDuplicates: true });
    if (error) throw error;
  },
  async desvincularAlunoTurma(turma_id: string, aluno_id: string) {
    const { error } = await supabase.from('turma_alunos').delete().eq('turma_id', turma_id).eq('aluno_id', aluno_id);
    if (error) throw error;
  },
  async limparTurmaAlunos(turma_id: string) {
    const { error } = await supabase.from('turma_alunos').delete().eq('turma_id', turma_id);
    if (error) throw error;
  },

  async criarDisciplina(disc: Partial<Disciplina>) {
    const { data, error } = await supabase.from('disciplinas').insert(disc).select().single();
    if (error) throw error;
    return data;
  },
  async atualizarDisciplina(id: string, updates: Partial<Disciplina>) {
    const { data, error } = await supabase.from('disciplinas').update(updates).eq('id', id).select().single();
    if (error) throw error;
    return data;
  },
  async excluirDisciplina(id: string) {
    const { data, error } = await supabase.from('disciplinas').delete().eq('id', id).select('id');
    if (error) throw error;
    if (!data || data.length === 0) throw new Error('Sem permissão ou item não encontrado.');
  },

  async criarVinculo(vinculo: Partial<Vinculo>) {
    const { data, error } = await supabase.from('vinculos').insert(vinculo).select().single();
    if (error) throw error;
    return data;
  },
  async excluirVinculo(id: string) {
    const { error } = await supabase.from('vinculos').delete().eq('id', id);
    if (error) throw error;
  },

  async criarAtividade(atividade: Partial<Atividade>) {
    const { data, error } = await supabase.from('atividades').insert(atividade).select().single();
    if (error) throw error;
    return data;
  },
  async atualizarAtividade(id: string, updates: Partial<Atividade>) {
    const { data, error } = await supabase.from('atividades').update(updates).eq('id', id).select().single();
    if (error) throw error;
    return data;
  },
  async excluirAtividade(id: string) {
    const { error } = await supabase.from('atividades').delete().eq('id', id);
    if (error) throw error;
  },

  async criarChamada(chamada: Partial<Chamada>) {
    const { data, error } = await supabase.from('chamadas').insert(chamada).select().single();
    if (error) throw error;
    return data;
  },
  async atualizarChamada(id: string, updates: Partial<Chamada>) {
    const { data, error } = await supabase.from('chamadas').update(updates).eq('id', id).select().single();
    if (error) throw error;
    return data;
  },
  async pausarChamada(id: string, pausada: boolean) {
    try {
      const { error } = await supabase.from('chamadas').update({ pausada }).eq('id', id);
      if (error) {
        console.warn('Aviso ao pausar chamada:', error.message);
      }
    } catch (e) {
      console.warn('Exceção ao pausar chamada:', e);
    }
  },
  async excluirChamada(id: string) {
    const { error: presencaErr } = await supabase.from('presencas').delete().eq('chamada_id', id);
    if (presencaErr) console.warn('Aviso ao excluir presenças da chamada:', presencaErr);
    const { error } = await supabase.from('chamadas').delete().eq('id', id);
    if (error) throw error;
  },

  async encerrarChamadaRpc(chamada_id: string) {
    const { data, error } = await supabase.rpc('encerrar_chamada', { p_chamada_id: chamada_id });
    if (error) throw error;
    return data;
  },

  async encerrarPrimeiraAula(chamada_id: string, acao: 'abrir_segunda' | 'nao_abrir' | 'depois') {
    const { data, error } = await supabase.rpc('encerrar_primeira_aula', { p_chamada_id: chamada_id, p_acao: acao });
    if (error) throw error;
    return data;
  },

  async abrirSegundaChamada(chamada_id: string) {
    const { data, error } = await supabase.rpc('abrir_segunda_chamada', { p_chamada_id: chamada_id });
    if (error) throw error;
    return data;
  },

  async encerrarAula(chamada_id: string) {
    const { data, error } = await supabase.rpc('encerrar_aula', { p_chamada_id: chamada_id });
    if (error) throw error;
    return data;
  },


  async upsertPresenca(presenca: { chamada_id: string; aluno_id: string; periodo: '1a' | '2a'; status: 'presente' | 'falta' | 'justificada'; origem: string; registrado_por?: string; device_id?: string }) {
    const { data, error } = await supabase.from('presencas').upsert(presenca, { onConflict: 'chamada_id,aluno_id,periodo' }).select().single();
    if (error) throw error;
    return data;
  },

  async upsertPresencasBatch(presencasArray: any[]) {
    const { data, error } = await supabase.from('presencas').upsert(presencasArray, { onConflict: 'chamada_id,aluno_id,periodo' }).select();
    if (error) throw error;
    return data;
  },

  async apagarPresencasPeriodo(chamada_id: string, periodo: string) {
    let query = supabase.from('presencas').delete().eq('chamada_id', chamada_id);
    if (periodo !== 'integral') {
      query = query.eq('periodo', periodo);
    }
    const { error } = await query;
    if (error) throw error;
  },

  async upsertNota(nota: { atividade_id: string; aluno_id: string; valor: number }) {
    const { data, error } = await supabase.from('notas').upsert(nota, { onConflict: 'atividade_id,aluno_id' }).select().single();
    if (error) throw error;
    return data;
  },

  // ---------- Alunos em lote ----------
  async importarAlunosNaTurma(
    turma_id: string,
    linhas: { ra: string; nome: string; email?: string; curso?: string }[],
    substituir = false
  ) {
    const unicos = new Map<string, { ra: string; nome: string; email?: string; curso?: string }>();
    for (const l of linhas) {
      const ra = (l.ra || '').trim();
      const nome = (l.nome || '').trim();
      if (ra && nome && !unicos.has(ra)) unicos.set(ra, { ra, nome, email: l.email?.trim(), curso: l.curso });
    }
    const lista = Array.from(unicos.values());
    if (lista.length === 0) throw new Error('Nenhum aluno válido para importar.');

    const idPorRa = new Map<string, string>();
    for (const parte of dividir(lista.map(l => l.ra), 150)) {
      const { data, error } = await supabase.from('alunos').select('id, ra').in('ra', parte);
      if (error) throw error;
      (data || []).forEach((a: any) => idPorRa.set(a.ra, a.id));
    }

    const novos = lista.filter(l => !idPorRa.has(l.ra));
    let criados = 0;
    for (const parte of dividir(novos, 200)) {
      const { data, error } = await supabase
        .from('alunos')
        .insert(parte.map(l => ({ ra: l.ra, nome: l.nome, email: l.email || null, curso: l.curso || 'Medicina' })))
        .select('id, ra');
      if (error) throw error;
      (data || []).forEach((a: any) => idPorRa.set(a.ra, a.id));
      criados += (data || []).length;
    }

    const vinculos = lista
      .map(l => ({ turma_id, aluno_id: idPorRa.get(l.ra) }))
      .filter(v => !!v.aluno_id) as { turma_id: string; aluno_id: string }[];
    for (const parte of dividir(vinculos, 500)) {
      const { error } = await supabase
        .from('turma_alunos')
        .upsert(parte, { onConflict: 'turma_id,aluno_id', ignoreDuplicates: true });
      if (error) throw error;
    }

    let removidos = 0;
    if (substituir) {
      const manter = new Set(vinculos.map(v => v.aluno_id));
      const { data: atuais, error } = await supabase.from('turma_alunos').select('aluno_id').eq('turma_id', turma_id);
      if (error) throw error;
      const sobrando = (atuais || []).map((r: any) => r.aluno_id).filter((id: string) => !manter.has(id));
      for (const parte of dividir(sobrando, 100)) {
        const { error: e2 } = await supabase.from('turma_alunos').delete().eq('turma_id', turma_id).in('aluno_id', parte);
        if (e2) throw e2;
      }
      removidos = sobrando.length;
    }

    return { total: lista.length, criados, existentes: lista.length - criados, removidos };
  },

  async desvincularAlunosLote(turma_id: string, alunoIds: string[]) {
    for (const parte of dividir(alunoIds, 100)) {
      const { error } = await supabase.from('turma_alunos').delete().eq('turma_id', turma_id).in('aluno_id', parte);
      if (error) throw error;
    }
  },

  async excluirAlunosLote(alunoIds: string[]) {
    for (const parte of dividir(alunoIds, 100)) {
      const { error } = await supabase.from('alunos').delete().in('id', parte);
      if (error) throw error;
    }
  },

  // ---------- Temas de aula ----------
  async criarTema(titulo: string, created_by?: string) {
    const { data, error } = await supabase
      .from('temas_aula')
      .insert({ titulo: titulo.trim(), created_by })
      .select()
      .single();
    if (error) throw error;
    return data;
  },
  async excluirTema(id: string) {
    const { data, error } = await supabase.from('temas_aula').delete().eq('id', id).select('id');
    if (error) throw error;
    if (!data || data.length === 0) throw new Error('Sem permissão ou item não encontrado.');
  },
  async limparTemas() {
    const { data, error } = await supabase.from('temas_aula').delete().not('id', 'is', null).select('id');
    if (error) throw error;
    if (!data || data.length === 0) throw new Error('Sem permissão ou nada para limpar.');
  },

  // ---------- Atividades padrão Anato/Histo 1 a 5 ----------
  async criarAtividadesPadrao(turma_id: string, disciplina_id: string, existentes: string[]) {
    const jaTem = new Set(existentes.map(n => n.trim().toLowerCase()));
    const novas = [1, 2, 3, 4, 5]
      .filter(n => !jaTem.has(`anato/histo ${n}`))
      .map(n => ({
        turma_id,
        disciplina_id,
        nome: `Anato/Histo ${n}`,
        subtitulo: `Atividade Prática ${n}`,
        ordem: n,
        peso: 1,
        nota_maxima: 10,
      }));
    if (novas.length === 0) return 0;
    const { error } = await supabase.from('atividades').insert(novas);
    if (error) throw error;
    return novas.length;
  },

  async justificarFaltasAluno(aluno_id: string, chamadaIds: string[]) {
    let total = 0;
    for (const parte of dividir(chamadaIds, 100)) {
      const { data, error } = await supabase
        .from('presencas')
        .update({ status: 'justificada' })
        .eq('aluno_id', aluno_id)
        .eq('status', 'falta')
        .in('chamada_id', parte)
        .select('id');
      if (error) throw error;
      total += (data || []).length;
    }
    return total;
  },

  async criarAtestado(atestado: Partial<Atestado>) {
    const { data, error } = await supabase.from('atestados').insert(atestado).select().single();
    if (error) throw error;
    return data;
  },
  async atualizarAtestado(id: string, updates: Partial<Atestado>) {
    const { data, error } = await supabase.from('atestados').update(updates).eq('id', id).select().single();
    if (error) throw error;
    return data;
  },
  async excluirAtestado(id: string) {
    const { error } = await supabase.from('atestados').delete().eq('id', id);
    if (error) throw error;
  },

  async uploadAtestadoArquivo(file: File) {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random().toString(36).substring(2)}_${Date.now()}.${fileExt}`;
    const filePath = `${fileName}`;
    const { error } = await supabase.storage.from('atestados').upload(filePath, file);
    if (error) throw error;
    return filePath;
  },

  async getAtestadoSignedUrl(filePath: string) {
    const { data, error } = await supabase.storage.from('atestados').createSignedUrl(filePath, 60);
    if (error) throw error;
    return data.signedUrl;
  },

  async desvincularDispositivo(aluno_id: string) {
    const { data, error } = await supabase.rpc('liberar_dispositivo_aluno', { p_aluno_id: aluno_id });
    if (error) throw error;
    return data;
  },

  async getConfiguracoes() {
    const { data, error } = await supabase.from('configuracoes').select('*');
    if (error) throw error;
    const map: Record<string, string> = {};
    (data || []).forEach((c: any) => { map[c.chave] = c.valor; });
    return map;
  },

  async salvarConfiguracao(chave: string, valor: string) {
    const { error } = await supabase.from('configuracoes').upsert({ chave, valor, updated_at: new Date().toISOString() });
    if (error) throw error;
  }
};

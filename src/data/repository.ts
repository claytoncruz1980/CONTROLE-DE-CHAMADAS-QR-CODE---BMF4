import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import {
  Professor, Disciplina, Turma, Aluno, TurmaAluno, Vinculo,
  Atividade, Chamada, Presenca, Nota, Atestado
} from '../types/db';

// Helper to fetch all rows beyond 1000 limit via pagination with fixed ORDER BY
async function fetchAllRows(table: string, primaryKey: string = 'id', filterColumn?: string, filterValue?: any) {
  let allData: any[] = [];
  let from = 0;
  const limit = 1000;
  let hasMore = true;

  while (hasMore) {
    let query = supabase.from(table).select('*');
    
    if (primaryKey === 'turma_id') {
      query = query.order('turma_id', { ascending: true }).order('aluno_id', { ascending: true });
    } else {
      query = query.order(primaryKey, { ascending: true });
    }

    query = query.range(from, from + limit - 1);

    if (filterColumn && filterValue !== undefined) {
      query = query.eq(filterColumn, filterValue);
    }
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

// Generic hook creator with targeted realtime updates and robust reconnection/polling
function createRealtimeHook<T>(table: string, primaryKey: string = 'id') {
  return function useTableData(filterColumn?: string, filterValue?: any) {
    const [data, setData] = useState<T[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const hasLoadedRef = useRef(false);

    const fetchData = useCallback(async (isInitial = false) => {
      try {
        if (isInitial && !hasLoadedRef.current) {
          setLoading(true);
        }
        const res = await fetchAllRows(table, primaryKey, filterColumn, filterValue);
        setData(res);
        setError(null);
        hasLoadedRef.current = true;
      } catch (err: any) {
        console.error(`Erro ao carregar ${table}:`, err);
        setError(err.message || 'Erro ao carregar dados');
      } finally {
        if (isInitial && !hasLoadedRef.current) {
          setLoading(false);
        }
        setLoading(false);
      }
    }, [filterColumn, filterValue]);

    useEffect(() => {
      fetchData(true);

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

            setData(prev => {
              const eventType = payload.eventType;
              const newRecord = payload.new;
              const oldRecord = payload.old;

              if (eventType === 'INSERT') {
                if (primaryKey === 'turma_id') {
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

      // Window online event
      const handleOnline = () => {
        fetchData(false);
      };
      window.addEventListener('online', handleOnline);

      // Periodic safety refresh every 60s
      const interval = setInterval(() => {
        fetchData(false);
      }, 60000);

      return () => {
        window.removeEventListener('online', handleOnline);
        clearInterval(interval);
        supabase.removeChannel(channel);
      };
    }, [fetchData]);

    return { data, loading, error, refetch: () => fetchData(false) };
  };
}

export const useProfessores = createRealtimeHook<Professor>('professores');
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
    await supabase.from('turma_alunos').delete().eq('turma_id', id);
    await supabase.from('vinculos').delete().eq('turma_id', id);
    await supabase.from('atividades').delete().eq('turma_id', id);
    await supabase.from('chamadas').delete().eq('turma_id', id);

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
    const { error } = await supabase.from('disciplinas').delete().eq('id', id);
    if (error) throw error;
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
  async excluirChamada(id: string) {
    const { error } = await supabase.from('chamadas').delete().eq('id', id);
    if (error) throw error;
  },

  async encerrarChamadaRpc(chamada_id: string) {
    const { data, error } = await supabase.rpc('encerrar_chamada', { p_chamada_id: chamada_id });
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
  async excluirNota(atividade_id: string, aluno_id: string) {
    const { error } = await supabase.from('notas').delete().eq('atividade_id', atividade_id).eq('aluno_id', aluno_id);
    if (error) throw error;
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
    const { data, error } = await supabase.storage.from('atestados').createSignedUrl(filePath, 300);
    if (error) throw error;
    return data.signedUrl;
  }
};

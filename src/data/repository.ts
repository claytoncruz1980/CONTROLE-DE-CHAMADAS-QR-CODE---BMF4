import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import {
  Professor, Disciplina, Turma, Aluno, TurmaAluno, Vinculo,
  Atividade, Chamada, Presenca, Nota, Atestado
} from '../types/db';

// Generic hook creator for Realtime tables
function createRealtimeHook<T>(table: string, _primaryKey: string = 'id') {
  return function useTableData(filterColumn?: string, filterValue?: any) {
    const [data, setData] = useState<T[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
      try {
        setLoading(true);
        let query = supabase.from(table).select('*');
        if (filterColumn && filterValue !== undefined) {
          query = query.eq(filterColumn, filterValue);
        }
        const { data: res, error: err } = await query;
        if (err) throw err;
        setData(res || []);
        setError(null);
      } catch (err: any) {
        console.error(`Erro ao carregar ${table}:`, err);
        setError(err.message || 'Erro ao carregar dados');
      } finally {
        setLoading(false);
      }
    }, [filterColumn, filterValue]);

    useEffect(() => {
      fetchData();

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
            fetchData();
          }
        )
        .subscribe((status: string) => {
          if (status === 'SUBSCRIBED') {
            fetchData();
          }
        });

      return () => {
        supabase.removeChannel(channel);
      };
    }, [fetchData]);

    return { data, loading, error, refetch: fetchData };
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
    const { error } = await supabase.from('turma_alunos').insert({ turma_id, aluno_id });
    if (error && !error.message.includes('duplicate')) throw error;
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

  async upsertPresenca(presenca: { chamada_id: string; aluno_id: string; periodo: '1a' | '2a'; status: 'presente' | 'falta' | 'justificada'; origem: string; registrado_por?: string }) {
    const { data, error } = await supabase.from('presencas').upsert(presenca, { onConflict: 'chamada_id,aluno_id,periodo' }).select().single();
    if (error) throw error;
    return data;
  },

  async upsertNota(nota: { atividade_id: string; aluno_id: string; valor: number }) {
    const { data, error } = await supabase.from('notas').upsert(nota, { onConflict: 'atividade_id,aluno_id' }).select().single();
    if (error) throw error;
    return data;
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

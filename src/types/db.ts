export type PapelProfessor = 'admin' | 'professor';
export type CategoriaChamada = 'teorica' | 'pratica';
export type SubtipoChamada = 'regular' | 'atividade_pratica';
export type LaboratorioChamada = 'anatomia' | 'histologia' | 'integrado';
export type StatusChamada = 'aberta' | 'encerrada';
export type PeriodoPresenca = '1a' | '2a';
export type StatusPresenca = 'presente' | 'falta' | 'justificada';
export type OrigemPresenca = 'qr_dinamico' | 'leitura_professor' | 'manual';
export type StatusAtestado = 'pendente' | 'aprovado' | 'recusado';

export interface Professor {
  id: string;
  nome: string;
  email: string;
  papel: PapelProfessor;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Disciplina {
  id: string;
  nome: string;
  codigo?: string;
  created_at: string;
  updated_at: string;
}

export interface Turma {
  id: string;
  nome: string;
  semestre: string;
  ativa: boolean;
  created_at: string;
  updated_at: string;
}

export interface Aluno {
  id: string;
  ra: string;
  nome: string;
  email?: string;
  curso?: string;
  observacoes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TurmaAluno {
  turma_id: string;
  aluno_id: string;
  created_at: string;
}

export interface Vinculo {
  id: string;
  turma_id: string;
  disciplina_id: string;
  professor_id: string;
  created_at: string;
}

export type TipoAtividade = 'teorica' | 'pratica' | 'prova';
export type FormatoChamada = '1a_2a' | 'integral';
export type TipoAulaChamada = 'teorica' | 'pratica' | 'atividade';
export type PeriodoChamada = '1a' | '2a' | 'integral';
export type EtapaChamada = 'p1_aberta' | 'intervalo' | 'p2_aberta' | 'encerrada';

export interface Atividade {
  id: string;
  turma_id: string;
  disciplina_id: string;
  nome: string;
  subtitulo?: string;
  ordem: number;
  peso: number;
  nota_maxima: number;
  tipo?: TipoAtividade;
  created_at: string;
  updated_at: string;
}

export interface Chamada {
  id: string;
  turma_id: string;
  disciplina_id: string;
  professor_id: string | null;
  categoria: CategoriaChamada;
  subtipo?: SubtipoChamada;
  atividade_id?: string;
  laboratorio?: LaboratorioChamada;
  titulo?: string;
  data_aula: string;
  hora_inicio?: string | null;
  hora_fim?: string | null;
  observacoes?: string | null;
  status: StatusChamada;
  qr_intervalo_seg: number;
  qr_secret: string;
  telao_key: string;
  codigo?: string | null;
  encerrada_em?: string;
  pausada?: boolean;
  // Novos campos
  formato?: FormatoChamada;
  tipo_aula?: TipoAulaChamada;
  periodo_atual?: PeriodoChamada;
  etapa?: EtapaChamada;
  p1_encerrada_em?: string;
  p2_aberta_em?: string;
  p1_encerrada_por?: string;
  p2_aberta_por?: string;
  created_at: string;
  updated_at: string;
}

export interface Presenca {
  id: string;
  chamada_id: string;
  aluno_id: string;
  periodo: PeriodoPresenca;
  status: StatusPresenca;
  origem: OrigemPresenca;
  device_id?: string;
  registrado_por?: string;
  created_at: string;
  updated_at: string;
}

export interface Nota {
  id: string;
  atividade_id: string;
  aluno_id: string;
  valor: number;
  created_at: string;
  updated_at: string;
}

export interface Atestado {
  id: string;
  aluno_id: string;
  chamada_id?: string;
  data_inicio?: string;
  data_fim?: string;
  motivo?: string;
  arquivo_path?: string;
  status: StatusAtestado;
  analisado_por?: string;
  created_at: string;
  updated_at: string;
}

export interface TemaAula {
  id: string;
  titulo: string;
  created_by?: string | null;
  created_at: string;
}

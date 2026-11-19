export interface NormaBiosseguranca {
  titulo: string;
  texto: string;
}

export const NORMAS_BIOSSEGURANCA_GERAIS: NormaBiosseguranca[] = [
  {
    titulo: 'Vestimenta',
    texto: 'Uso obrigatório de jaleco branco de mangas longas abotoado, calça comprida e calçado totalmente fechado.',
  },
  {
    titulo: 'Conduta e Higiene',
    texto: 'Cabelos longos totalmente presos. Proibido comer, beber ou usar cosméticos no interior dos laboratórios. Higienizar as mãos ao sair.',
  },
  {
    titulo: 'Ética e Privacidade',
    texto: 'Terminantemente proibido fotografar ou filmar peças anatômicas e cadáveres.',
  },
];

export const NORMAS_BIOSSEGURANCA_TEXTO_COMPLETO = NORMAS_BIOSSEGURANCA_GERAIS
  .map(n => `• ${n.titulo}: ${n.texto}`)
  .join('\n');

export const OPCOES_BIOSSEGURANCA_ANATOMIA: string[] = [
  'Uso obrigatório de luvas descartáveis (látex ou nitrílica)',
  'Peças formolizadas — uso recomendado de máscara',
  'Manuseio exclusivo de modelos anatômicos sintéticos',
  'Avaliação prática em bancada — celulares desligados',
];

export const OPCOES_BIOSSEGURANCA_HISTOLOGIA: string[] = [
  'Manuseio de microscópio óptico — zerar luz e abaixar platina ao finalizar',
  'Cuidado com lâminas histológicas (material de vidro frágil e cortante)',
  'Uso de óleo de imersão — limpar objetiva apenas com papel específico',
  'Manter bancada livre — não apoiar objetos sobre os microscópios',
];

function normalizarLinha(linha: string): string {
  return linha
    .replace(/^[•\-*]\s*/, '')
    .trim();
}

export function isBiossegurancaChipSelected(observacoes: string, chipTexto: string): boolean {
  if (!observacoes) return false;
  const linhas = observacoes
    .split('\n')
    .map(normalizarLinha)
    .filter(Boolean);
  return linhas.includes(chipTexto.trim());
}

export function toggleBiossegurancaChip(observacoes: string, chipTexto: string): string {
  const alvo = chipTexto.trim();
  const linhasOriginais = (observacoes || '').split('\n');
  const selecionada = isBiossegurancaChipSelected(observacoes, alvo);

  if (selecionada) {
    const filtradas = linhasOriginais.filter(linha => normalizarLinha(linha) !== alvo);
    return filtradas.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  const base = (observacoes || '').trim();
  const novaLinha = `• ${alvo}`;
  return base ? `${base}\n${novaLinha}` : novaLinha;
}

export function formatarLaboratorioLabel(lab?: string | null): string {
  if (!lab) return '';
  if (lab === 'anatomia') return 'Laboratório de Anatomia';
  if (lab === 'histologia') return 'Laboratório de Histologia';
  if (lab === 'integrado') return 'Laboratório Integrado';
  return lab;
}

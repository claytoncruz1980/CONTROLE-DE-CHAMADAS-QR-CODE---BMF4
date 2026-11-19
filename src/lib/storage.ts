export const STORAGE_KEYS = {
  SELECTED_TURMA: 'bmf4_selected_turma_id',
  OFFLINE_QUEUE: 'bmf4_offline_queue',
};

/**
 * Limpa automaticamente os dados da turma selecionada e estados temporários
 * do localStorage ao realizar o logout, garantindo que o próximo usuário
 * comece com um estado limpo.
 */
export function limparDadosTurmaLogout(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.removeItem(STORAGE_KEYS.SELECTED_TURMA);
      localStorage.removeItem('bmf4_active_tab');
    }
  } catch (err) {
    console.error('Erro ao limpar dados da turma no logout:', err);
  }
}

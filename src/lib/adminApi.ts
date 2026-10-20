import { supabase } from './supabase';

export async function chamarApiAdmin(rota: string, corpo: any) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Sessão expirada ou não encontrada.');
  }

  const res = await fetch(rota, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session.access_token}`
    },
    body: JSON.stringify(corpo)
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || `Erro na requisição (${res.status})`);
  }

  return json;
}

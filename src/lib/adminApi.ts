import { supabase } from './supabase';

// Chama as APIs de administrador (/api/professores/*) com o token do usuário logado.
export async function chamarApiAdmin(rota: string, corpo: any) {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData?.session?.access_token;
  if (!token) throw new Error('Sessão expirada. Entre novamente.');

  let res: Response;
  try {
    res = await fetch(`/api/professores/${rota}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(corpo),
    });
  } catch {
    throw new Error('Não foi possível falar com o servidor. Verifique a conexão.');
  }

  let json: any = null;
  try {
    json = await res.json();
  } catch {
    /* resposta sem corpo */
  }
  if (!res.ok) {
    let errorMessage = `Erro ${res.status} ao falar com o servidor.`;
    if (json) {
      if (typeof json === 'string') errorMessage = json;
      else if (json.error) errorMessage = json.error;
      else if (json.message) errorMessage = json.message;
    }
    throw new Error(errorMessage);
  }
  return json;
}

export function gerarPin(): string {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return String(100000 + (n[0] % 900000));
}

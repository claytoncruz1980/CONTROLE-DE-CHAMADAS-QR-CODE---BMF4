import { createClient } from '@supabase/supabase-js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'PUT' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token de autorização ausente' });
  }

  const token = authHeader.split(' ')[1];
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return res.status(500).json({ error: 'Configuração do Supabase incompleta no servidor' });
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false } });
  const { data: { user }, error: userError } = await userClient.auth.getUser(token);

  if (userError || !user) {
    return res.status(401).json({ error: 'Sessão inválida ou expirada' });
  }

  const { nome, email, pin } = req.body;
  const updatesAuth: any = {};
  const updatesDb: any = {};

  if (nome) updatesDb.nome = nome;

  if (pin) {
    if (!/^\d{6}$/.test(pin)) {
      return res.status(400).json({ error: 'O PIN deve conter exatamente 6 dígitos numéricos.' });
    }
    updatesAuth.password = pin;   // o PIN vive só no Auth (criptografado); nunca na tabela
  }

  if (email) {
    const emailClean = email.trim().toLowerCase();
    updatesAuth.email = emailClean;
    updatesDb.email = emailClean;
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

  if (Object.keys(updatesAuth).length > 0) {
    const { error: authError } = await adminClient.auth.admin.updateUserById(user.id, updatesAuth);
    if (authError) {
      return res.status(400).json({ error: 'Erro ao atualizar dados no Auth: ' + authError.message });
    }
  }

  if (Object.keys(updatesDb).length > 0) {
    const { error: dbError } = await adminClient
      .from('professores')
      .update(updatesDb)
      .eq('id', user.id);

    if (dbError) {
      return res.status(400).json({ error: 'Erro ao atualizar tabela de professores: ' + dbError.message });
    }
  }

  return res.status(200).json({ success: true, message: 'Perfil atualizado com sucesso!' });
}

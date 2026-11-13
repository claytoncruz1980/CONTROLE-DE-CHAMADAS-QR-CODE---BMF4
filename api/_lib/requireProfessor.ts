import { createClient } from '@supabase/supabase-js';

export async function requireProfessor(req: any, res: any) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token de autorização ausente' });
    return null;
  }

  const token = authHeader.split(' ')[1];
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    res.status(500).json({ error: 'Configuração do Supabase incompleta no servidor' });
    return null;
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false } });
  const { data: { user }, error: userError } = await userClient.auth.getUser(token);
  if (userError || !user) {
    res.status(401).json({ error: 'Sessão inválida ou expirada' });
    return null;
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

  const { data: profRecord, error: profError } = await adminClient
    .from('professores')
    .select('id, nome, email, papel, ativo')
    .eq('id', user.id)
    .maybeSingle();

  if (profError) {
    res.status(500).json({ error: profError.message });
    return null;
  }

  if (!profRecord || !profRecord.ativo) {
    res.status(403).json({ error: 'Acesso negado. Apenas docentes ativos podem realizar esta operação.' });
    return null;
  }

  return { adminClient, user, professor: profRecord };
}

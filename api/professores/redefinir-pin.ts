import { createClient } from '@supabase/supabase-js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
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

  const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

  const { data: profRecord } = await adminClient
    .from('professores')
    .select('papel, ativo')
    .eq('id', user.id)
    .single();

  if (!profRecord || profRecord.papel !== 'admin' || !profRecord.ativo) {
    return res.status(403).json({ error: 'Acesso negado. Apenas administradores ativos podem redefinir o PIN.' });
  }

  const { id: targetId, pin } = req.body;
  if (!targetId || !pin || pin.length < 4) {
    return res.status(400).json({ error: 'ID e novo PIN (mínimo 4 dígitos) são obrigatórios.' });
  }

  const { error: updateError } = await adminClient.auth.admin.updateUserById(targetId, {
    password: pin,
  });

  if (updateError) {
    return res.status(400).json({ error: updateError.message });
  }

  return res.status(200).json({ success: true });
}

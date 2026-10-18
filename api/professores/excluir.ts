import { createClient } from '@supabase/supabase-js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST' && req.method !== 'DELETE') {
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
    return res.status(403).json({ error: 'Acesso negado. Apenas administradores ativos podem excluir professores.' });
  }

  const { id: targetId } = req.body || req.query;
  if (!targetId) {
    return res.status(400).json({ error: 'ID do professor não informado.' });
  }

  // Prevent deleting last admin
  const { data: admins } = await adminClient
    .from('professores')
    .select('id')
    .eq('papel', 'admin')
    .eq('ativo', true);

  if (admins && admins.length <= 1 && admins.some(a => a.id === targetId)) {
    return res.status(400).json({ error: 'Não é possível excluir o único administrador ativo do sistema.' });
  }

  // Delete from Auth (cascades to professores)
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(targetId);
  if (deleteError) {
    return res.status(400).json({ error: deleteError.message });
  }

  return res.status(200).json({ success: true });
}

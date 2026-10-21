import { requireAdmin } from '../_lib/requireAdmin';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = await requireAdmin(req, res);
  if (!auth) return;

  const { adminClient } = auth;
  const { id: targetId } = req.body || req.query;

  if (!targetId) {
    return res.status(400).json({ error: 'ID do professor não informado.' });
  }

  const { data: admins } = await adminClient
    .from('professores')
    .select('id')
    .eq('papel', 'admin')
    .eq('ativo', true);

  if (admins && admins.length <= 1 && admins.some(a => a.id === targetId)) {
    return res.status(400).json({ error: 'Não é possível excluir o único administrador ativo do sistema.' });
  }

  // 1) Delete from professores table first
  const { error: dbDeleteError } = await adminClient
    .from('professores')
    .delete()
    .eq('id', targetId);

  if (dbDeleteError) {
    return res.status(500).json({ error: dbDeleteError.message });
  }

  // 2) Delete from Auth (if exists)
  try {
    await adminClient.auth.admin.deleteUser(targetId);
  } catch (e) {
    // ignore if not in auth
  }

  return res.status(200).json({ success: true });
}

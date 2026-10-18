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

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(targetId);
  if (deleteError) {
    return res.status(400).json({ error: deleteError.message });
  }

  return res.status(200).json({ success: true });
}

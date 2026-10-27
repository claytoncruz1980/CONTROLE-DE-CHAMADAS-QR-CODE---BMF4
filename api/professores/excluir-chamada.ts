import { requireAdmin } from '../_lib/requireAdmin';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = await requireAdmin(req, res);
  if (!auth) return;

  const { adminClient } = auth;
  const { id: chamadaId } = req.body;

  if (!chamadaId) {
    return res.status(400).json({ error: 'ID da chamada não informado.' });
  }

  // Deleta presenças relacionadas primeiro se não houver cascade
  await adminClient.from('presencas').delete().eq('chamada_id', chamadaId);

  const { error: deleteError } = await adminClient.from('chamadas').delete().eq('id', chamadaId);
  if (deleteError) {
    return res.status(400).json({ error: deleteError.message });
  }

  return res.status(200).json({ success: true });
}

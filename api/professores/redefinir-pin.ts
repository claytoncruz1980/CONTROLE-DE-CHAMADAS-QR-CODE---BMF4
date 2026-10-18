import { requireAdmin } from '../_lib/requireAdmin';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = await requireAdmin(req, res);
  if (!auth) return;

  const { adminClient } = auth;
  const { id: targetId, pin } = req.body;

  if (!targetId || !pin || !/^\d{6}$/.test(pin)) {
    return res.status(400).json({ error: 'ID e novo PIN de exatamente 6 dígitos numéricos são obrigatórios.' });
  }

  const { error: updateError } = await adminClient.auth.admin.updateUserById(targetId, {
    password: pin,
  });

  if (updateError) {
    return res.status(400).json({ error: updateError.message });
  }

  return res.status(200).json({ success: true });
}

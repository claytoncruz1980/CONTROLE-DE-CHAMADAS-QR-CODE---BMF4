import { requireAdmin } from '../_lib/requireAdmin';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = await requireAdmin(req, res);
  if (!auth) return;

  const { adminClient, user: adminUser } = auth;
  const { id, nome, email, pin, papel, ativo } = req.body;

  if (!id) {
    return res.status(400).json({ error: 'ID do professor é obrigatório.' });
  }

  // Check if target professor exists
  const { data: targetProf, error: fetchError } = await adminClient
    .from('professores')
    .select('*')
    .eq('id', id)
    .single();

  if (fetchError || !targetProf) {
    return res.status(404).json({ error: 'Professor não encontrado.' });
  }

  // Prevent self-demotion or self-deactivation if target is the user themselves and they are the only admin
  if (id === adminUser.id) {
    if (papel && papel !== 'admin') {
      return res.status(400).json({ error: 'Você não pode rebaixar seu próprio papel de administrador.' });
    }
    if (ativo === false) {
      return res.status(400).json({ error: 'Você não pode desativar seu próprio acesso.' });
    }
  }

  // If deactivating or demoting, ensure at least one active admin remains
  if ((ativo === false && targetProf.ativo) || (papel && papel !== 'admin' && targetProf.papel === 'admin')) {
    const { data: admins } = await adminClient
      .from('professores')
      .select('id')
      .eq('papel', 'admin')
      .eq('ativo', true);

    if (admins && admins.length === 1 && admins[0].id === id) {
      return res.status(400).json({ error: 'Não é possível desativar ou rebaixar o único administrador ativo do sistema.' });
    }
  }

  const updateData: any = {};
  if (nome !== undefined) updateData.nome = nome;
  if (email !== undefined) updateData.email = email.trim().toLowerCase();
  if (papel !== undefined) updateData.papel = papel;
  if (ativo !== undefined) updateData.ativo = ativo;

  // Update Auth user if email or pin changed
  const authUpdates: any = {};
  if (email !== undefined) {
    authUpdates.email = email.trim().toLowerCase();
    authUpdates.email_confirm = true;
  }
  if (pin !== undefined) {
    if (!/^\d{6}$/.test(pin)) {
      return res.status(400).json({ error: 'O PIN deve ter exatamente 6 dígitos numéricos.' });
    }
    authUpdates.password = pin;
  }

  if (Object.keys(authUpdates).length > 0) {
    const { error: authError } = await adminClient.auth.admin.updateUserById(id, authUpdates);
    if (authError) {
      return res.status(400).json({ error: authError.message || 'Erro ao atualizar dados de autenticação' });
    }
  }

  if (Object.keys(updateData).length > 0) {
    const { error: updateError } = await adminClient
      .from('professores')
      .update(updateData)
      .eq('id', id);

    if (updateError) {
      return res.status(400).json({ error: updateError.message || 'Erro ao atualizar tabela professores' });
    }
  }

  return res.status(200).json({ success: true });
}

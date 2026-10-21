import { requireAdmin } from '../_lib/requireAdmin';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = await requireAdmin(req, res);
  if (!auth) return;

  const { adminClient } = auth;
  const { nome, email, pin, papel = 'professor' } = req.body;

  if (!nome || !email || !pin || !/^\d{6}$/.test(pin)) {
    return res.status(400).json({ error: 'Nome, e-mail e PIN de exatamente 6 dígitos numéricos são obrigatórios.' });
  }

  const emailClean = email.trim().toLowerCase();

  const { data: authData, error: authCreateError } = await adminClient.auth.admin.createUser({
    email: emailClean,
    password: pin,
    email_confirm: true,
  });

  if (authCreateError || !authData.user) {
    return res.status(400).json({ error: authCreateError?.message || 'Erro ao criar usuário no Auth' });
  }

  const newUserId = authData.user.id;

  const { error: insertError } = await adminClient.from('professores').insert({
    id: newUserId,
    nome,
    email: emailClean,
    pin,
    papel,
    ativo: true,
  });

  if (insertError) {
    await adminClient.auth.admin.deleteUser(newUserId);
    return res.status(400).json({ error: insertError.message || 'Erro ao inserir professor na tabela' });
  }

  return res.status(200).json({ success: true, id: newUserId });
}
